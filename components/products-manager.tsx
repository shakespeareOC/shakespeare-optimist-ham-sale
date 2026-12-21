"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { ErrorState, LoadingState } from "@/components/loading-state"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/client"
import { formatCad } from "@/lib/format"
import { dollarsToCents } from "@/lib/validate"
import type { Product } from "@/lib/types"

export function ProductsManager() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Product | "new" | null>(null)
  const [removing, setRemoving] = useState<Product | null>(null)

  const load = useCallback(() => {
    api<{ products: Product[] }>("/api/products")
      .then((result) => {
        setProducts(result.products)
        setError(null)
      })
      .catch((caught: unknown) =>
        setError(caught instanceof Error ? caught.message : "Could not load products."),
      )
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function move(product: Product, direction: -1 | 1) {
    if (!products) return
    const index = products.findIndex((item) => item.id === product.id)
    const target = index + direction
    if (target < 0 || target >= products.length) return
    const next = [...products]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    try {
      await Promise.all(
        next.map((entry, sortOrder) =>
          api(`/api/products/${entry.id}`, {
            method: "PATCH",
            body: JSON.stringify({ sortOrder }),
          }),
        ),
      )
      load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not reorder.")
    }
  }

  if (error && !products) return <ErrorState message={error} onRetry={load} />
  if (!products) return <LoadingState label="Loading products" />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-5xl tracking-wide text-navy">PRODUCTS</h1>
          <p className="text-sm text-muted-foreground">
            These are the items on the order form. A new price applies to new orders. Orders
            already placed keep the old price.
          </p>
        </div>
        <Button type="button" variant="gold" onClick={() => setEditing("new")}>
          Add product
        </Button>
      </div>
      <ul className="space-y-2">
        {products.map((product, index) => (
          <li key={product.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-extrabold text-navy">{product.name}</p>
                <p className="text-sm text-muted-foreground">{product.description || "No description"}</p>
                <p className="mt-1 font-extrabold">{formatCad(product.priceCents)}</p>
                <p className="text-sm text-muted-foreground">
                  {product.active ? "On the order form" : "Hidden from the order form"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" disabled={index === 0} onClick={() => move(product, -1)}>
                  Up
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={index === products.length - 1}
                  onClick={() => move(product, 1)}
                >
                  Down
                </Button>
                <Button type="button" onClick={() => setEditing(product)}>
                  Edit
                </Button>
                <Button type="button" variant="destructive" onClick={() => setRemoving(product)}>
                  Delete
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {editing ? (
        <ProductDialog
          key={editing === "new" ? "new" : editing.id}
          product={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            load()
          }}
        />
      ) : null}
      <Dialog open={Boolean(removing)} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {removing?.name}?</DialogTitle>
            <DialogDescription>
              Past orders still show this item. It disappears from the order form.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRemoving(null)}>
              Keep
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                if (!removing) return
                try {
                  await api(`/api/products/${removing.id}`, { method: "DELETE" })
                  toast.success("Product deleted")
                  setRemoving(null)
                  load()
                } catch (caught) {
                  toast.error(caught instanceof Error ? caught.message : "Could not delete the product.")
                }
              }}
            >
              Delete product
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ProductDialog({
  product,
  onClose,
  onSaved,
}: {
  product: Product | "new"
  onClose: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState(product === "new" ? "" : product.name)
  const [description, setDescription] = useState(product === "new" ? "" : product.description)
  const [price, setPrice] = useState(product === "new" ? "" : (product.priceCents / 100).toFixed(2))
  const [active, setActive] = useState(product === "new" ? true : product.active)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{product === "new" ? "Add a product" : "Edit product"}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault()
            setPending(true)
            setError(null)
            try {
              const priceCents = dollarsToCents(price)
              const body = { name, description, priceCents, active }
              if (product === "new") {
                await api("/api/products", { method: "POST", body: JSON.stringify(body) })
                toast.success("Product added")
              } else if (product) {
                await api(`/api/products/${product.id}`, { method: "PATCH", body: JSON.stringify(body) })
                toast.success("Product saved")
              }
              onSaved()
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : "Could not save the product.")
            } finally {
              setPending(false)
            }
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="product-name">Name</Label>
            <Input id="product-name" value={name} onChange={(event) => setName(event.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="product-description">Description</Label>
            <Textarea
              id="product-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="product-price">Price in Canadian dollars</Label>
            <Input
              id="product-price"
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="20.00"
              required
            />
          </div>
          <label className="flex items-center gap-3 text-sm font-bold">
            <Checkbox checked={active} onCheckedChange={(checked) => setActive(checked === true)} />
            Show on the order form
          </label>
          {error ? <p className="text-sm font-bold text-sale-red">{error}</p> : null}
          <Button type="submit" variant="gold" disabled={pending}>
            {pending ? "Saving…" : "Save product"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
