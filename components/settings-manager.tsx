"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { ErrorState, LoadingState } from "@/components/loading-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/client"
import { isoToTorontoLocal, torontoLocalToIso } from "@/lib/format"
import type { Product, Settings } from "@/lib/types"
import { dollarsToCents } from "@/lib/validate"

export function SettingsManager() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [error, setError] = useState<string | null>(null)
  const [adminEmail, setAdminEmail] = useState("")
  const [etransferEmail, setEtransferEmail] = useState("")
  const [notifyCustomer, setNotifyCustomer] = useState(true)
  const [deadline, setDeadline] = useState("")
  const [prices, setPrices] = useState<Record<string, string>>({})

  const load = useCallback(() => {
    Promise.all([api<Settings>("/api/settings"), api<{ products: Product[] }>("/api/products")])
      .then(([next, productList]) => {
        setSettings(next)
        setProducts(productList.products)
        setAdminEmail(next.adminEmail)
        setEtransferEmail(next.etransferEmail)
        setNotifyCustomer(next.notifyCustomer)
        setDeadline(isoToTorontoLocal(next.orderDeadline))
        setPrices(Object.fromEntries(productList.products.map((product) => [product.id, (product.priceCents / 100).toFixed(2)])))
        setError(null)
      })
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Could not load settings."))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error && !settings) return <ErrorState message={error} onRetry={load} />
  if (!settings) return <LoadingState label="Loading settings" />

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault()
        const orderDeadline = torontoLocalToIso(deadline)
        if (!orderDeadline) {
          toast.error("Enter when ordering should close.")
          return
        }
        try {
          await api("/api/settings", {
            method: "PUT",
            body: JSON.stringify({
              clubName: settings.clubName,
              contactName: settings.contactName,
              contactPhone: settings.contactPhone,
              location: settings.location,
              pickupDates: settings.pickupDates,
              orderDeadline,
              adminEmail,
              etransferEmail,
              notifyCustomer,
            }),
          })
          await Promise.all(
            products.map((product) =>
              api(`/api/products/${product.id}`, {
                method: "PATCH",
                body: JSON.stringify({ priceCents: dollarsToCents(prices[product.id] ?? "") }),
              }),
            ),
          )
          toast.success("Saved")
          load()
        } catch (caught) {
          toast.error(caught instanceof Error ? caught.message : "Could not save.")
        }
      }}
    >
      <h1 className="font-display text-5xl text-navy">SETTINGS</h1>
      <label className="block space-y-2 text-xl font-extrabold text-navy">
        E-transfer address
        <Input className="h-14 text-xl font-normal" value={etransferEmail} onChange={(event) => setEtransferEmail(event.target.value)} required />
        <span className="block text-base font-normal text-muted-foreground">
          Shown after someone chooses e-transfer. Replace the placeholder with the club account.
        </span>
      </label>
      <label className="block space-y-2 text-xl font-extrabold text-navy">
        Club email for orders with no member
        <Input className="h-14 text-xl font-normal" type="email" value={adminEmail} onChange={(event) => setAdminEmail(event.target.value)} required />
      </label>
      <label className="flex items-center gap-3 text-xl font-extrabold text-navy">
        <input type="checkbox" className="h-6 w-6" checked={notifyCustomer} onChange={(event) => setNotifyCustomer(event.target.checked)} />
        Email the customer when approved or declined
      </label>
      <div className="space-y-2">
        <Label className="text-xl font-extrabold text-navy">Prices</Label>
        {products.map((product) => (
          <label key={product.id} className="block text-lg">
            {product.name}
            <Input className="mt-1 h-14 text-xl" inputMode="decimal" value={prices[product.id] ?? ""} onChange={(event) => setPrices((current) => ({ ...current, [product.id]: event.target.value }))} />
          </label>
        ))}
      </div>
      <label className="block space-y-2 text-xl font-extrabold text-navy">
        Public orders close (Eastern time)
        <Input className="h-14 text-xl font-normal" type="datetime-local" value={deadline} onChange={(event) => setDeadline(event.target.value)} required />
      </label>
      <Button type="submit" variant="gold" className="h-14 text-xl">
        Save
      </Button>
    </form>
  )
}
