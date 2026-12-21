"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"

import { ErrorState, LoadingState } from "@/components/loading-state"
import { OrderForm, type FormLine, type OrderFormValues } from "@/components/order-form"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/client"
import { formatCad, formatPickupDate, telHref } from "@/lib/format"
import type { Catalog, Order } from "@/lib/types"

export function NewSale() {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<Order | null>(null)

  const load = useCallback(() => {
    api<Catalog>("/api/catalog")
      .then((next) => {
        setCatalog(next)
        setError(null)
      })
      .catch((caught: unknown) =>
        setError(caught instanceof Error ? caught.message : "Could not load the sale."),
      )
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!catalog) return <LoadingState label="Getting the sale list" />

  if (saved) {
    return (
      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <p className="font-script text-2xl text-navy">Saved</p>
        <h1 className="font-display text-5xl tracking-wide text-navy">Order {saved.orderNumber}</h1>
        <p className="mt-2 font-extrabold">{saved.customerName}</p>
        <p>
          {formatPickupDate(saved.pickupDate)} · {formatCad(saved.totalCents)}
          {saved.paid ? " · paid" : " · not paid yet"}
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="gold" onClick={() => setSaved(null)}>
            Record another
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/orders">Back to orders</Link>
          </Button>
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-5xl tracking-wide text-navy">RECORD A SALE</h1>
        <p className="text-sm text-muted-foreground">
          For an order you took in person or by phone. This still works after the public form closes.
        </p>
      </div>
      <section className="rounded-3xl bg-white p-4 shadow-sm sm:p-6">
        <OrderForm
          key={saved ? "saved" : "new"}
          lines={linesFromCatalog(catalog)}
          members={catalog.members}
          pickupDates={catalog.settings.pickupDates}
          location={catalog.settings.location}
          showPayment
          submitLabel="Save sale"
          onSubmit={async (values) => {
            const result = await api<{ order: Order }>("/api/orders", {
              method: "POST",
              body: JSON.stringify(deskPayload(values)),
            })
            setSaved(result.order)
            window.scrollTo({ top: 0, behavior: "smooth" })
          }}
        />
      </section>
    </div>
  )
}

export function EditSale() {
  const router = useRouter()
  const [order, setOrder] = useState<Order | null>(null)
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [error, setError] = useState<string | null>(null)
  const params = useParams<{ id: string }>()
  const id = typeof params.id === "string" ? params.id : ""

  const load = useCallback(() => {
    if (!id) return
    Promise.all([api<{ order: Order }>(`/api/orders/${id}`), api<Catalog>("/api/catalog")])
      .then(([orderResult, nextCatalog]) => {
        setOrder(orderResult.order)
        setCatalog(nextCatalog)
        setError(null)
      })
      .catch((caught: unknown) =>
        setError(caught instanceof Error ? caught.message : "Could not load that order."),
      )
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!order || !catalog) return <LoadingState label="Loading order" />

  const lines = mergeLines(catalog, order)
  const dates = [...new Set([order.pickupDate, ...catalog.settings.pickupDates])].sort()
  const members = [...catalog.members]
  if (order.memberId && !members.some((member) => member.id === order.memberId)) {
    members.push({ id: order.memberId, name: order.memberName ?? "Former member", email: null, active: false })
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-5xl tracking-wide text-navy">ORDER {order.orderNumber}</h1>
        <p className="text-sm text-muted-foreground">
          Changing the items keeps the price from when the order was placed.
          {order.paid ? " This order is marked paid." : ""}
        </p>
      </div>
      <section className="rounded-3xl bg-white p-4 shadow-sm sm:p-6">
        <OrderForm
          lines={lines}
          members={members}
          pickupDates={dates}
          location={catalog.settings.location}
          showPayment
          submitLabel="Save changes"
          initial={{
            customerName: order.customerName,
            phone: order.phone,
            email: order.email ?? "",
            pickupDate: order.pickupDate,
            memberId: order.memberId ?? "none",
            notes: order.notes,
            paid: order.paid,
            paymentMethod: order.paymentMethod ?? "",
            quantities: Object.fromEntries(
              order.items.flatMap((item) => (item.productId ? [[item.productId, item.quantity] as const] : [])),
            ),
          }}
          onSubmit={async (values) => {
            await api(`/api/orders/${order.id}`, {
              method: "PATCH",
              body: JSON.stringify(deskPayload(values)),
            })
            router.push("/admin/orders")
          }}
        />
      </section>
      <p className="text-sm text-muted-foreground">
        Questions for the customer can go through {catalog.settings.contactName} at{" "}
        <a className="font-extrabold text-navy" href={telHref(catalog.settings.contactPhone)}>
          {catalog.settings.contactPhone}
        </a>
        .
      </p>
    </div>
  )
}

function linesFromCatalog(catalog: Catalog): FormLine[] {
  return catalog.products.map((product) => ({
    productId: product.id,
    name: product.name,
    description: product.description,
    unitPriceCents: product.priceCents,
  }))
}

function mergeLines(catalog: Catalog, order: Order): FormLine[] {
  const lines = linesFromCatalog(catalog).map((line) => {
    const existing = order.items.find((item) => item.productId === line.productId)
    return existing ? { ...line, unitPriceCents: existing.unitPriceCents } : line
  })
  for (const item of order.items) {
    if (!item.productId || lines.some((line) => line.productId === item.productId)) continue
    lines.push({
      productId: item.productId,
      name: item.productName,
      description: "No longer on the sale list. The old price stays on this order.",
      unitPriceCents: item.unitPriceCents,
    })
  }
  return lines
}

function deskPayload(values: OrderFormValues) {
  return {
    customerName: values.customerName,
    phone: values.phone,
    email: values.email,
    pickupDate: values.pickupDate,
    memberId: values.memberId,
    notes: values.notes,
    items: values.items,
    paid: values.paid,
    paymentMethod: values.paid ? values.paymentMethod : null,
  }
}
