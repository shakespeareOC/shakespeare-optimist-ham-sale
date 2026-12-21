"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { ErrorState, LoadingState } from "@/components/loading-state"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/client"
import { formatCad, formatPickupDate, itemsSummary, telHref } from "@/lib/format"
import type { Order, OrderList, Settings } from "@/lib/types"

export function PickupIndex() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [dates, setDates] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    Promise.all([api<Settings>("/api/settings"), api<OrderList>("/api/orders")])
      .then(([nextSettings, list]) => {
        setSettings(nextSettings)
        setDates([...new Set([...nextSettings.pickupDates, ...list.pickupDates])].sort())
        setError(null)
      })
      .catch((caught: unknown) =>
        setError(caught instanceof Error ? caught.message : "Could not load pickup days."),
      )
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error && !settings) return <ErrorState message={error} onRetry={load} />
  if (!settings) return <LoadingState label="Loading pickup days" />

  return (
    <div className="space-y-4">
      <h1 className="font-display text-5xl tracking-wide text-navy">PICKUP</h1>
      <p className="text-sm text-muted-foreground">
        Print a sheet for the hall, or tick orders off on your phone. {settings.location}.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {dates.map((date) => (
          <Link key={date} href={`/admin/pickup/${date}`} className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold text-muted-foreground">Pickup sheet</p>
            <p className="text-lg font-extrabold text-navy">{formatPickupDate(date)}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function PickupSheet() {
  const params = useParams<{ date: string }>()
  const date = typeof params.date === "string" ? params.date : ""
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [error, setError] = useState<string | null>(null)

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
  const load = useCallback(() => {
    if (!validDate) return
    Promise.all([
      api<OrderList>(`/api/orders?pickupDate=${date}&approval=approved&sort=name`),
      api<Settings>("/api/settings"),
    ])
      .then(([list, nextSettings]) => {
        setOrders(list.orders)
        setSettings(nextSettings)
        setError(null)
      })
      .catch((caught: unknown) =>
        setError(caught instanceof Error ? caught.message : "Could not load the pickup sheet."),
      )
  }, [date, validDate])

  useEffect(() => {
    load()
  }, [load])

  if (!validDate) return <ErrorState message="That pickup day is not a real date." />
  if (error && !orders) return <ErrorState message={error} onRetry={load} />
  if (!orders || !settings) return <LoadingState label="Building the pickup sheet" />

  const totals = new Map<string, number>()
  let owing = 0
  for (const order of orders) {
    if (!order.paid) owing += order.totalCents
    for (const item of order.items) {
      totals.set(item.productName, (totals.get(item.productName) ?? 0) + item.quantity)
    }
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline">
          <Link href="/admin/pickup">All pickup days</Link>
        </Button>
        <Button type="button" variant="gold" onClick={() => window.print()}>
          Print this sheet
        </Button>
      </div>
      <header>
        <p className="text-sm font-extrabold uppercase tracking-wider text-navy">{settings.clubName}</p>
        <h1 className="font-display text-4xl tracking-wide text-navy sm:text-5xl">
          PICKUP {formatPickupDate(date).toUpperCase()}
        </h1>
        <p>
          {settings.location}. {orders.length} {orders.length === 1 ? "order" : "orders"}. Still to
          collect {formatCad(owing)}.
        </p>
        <p className="text-sm">
          Pack:{" "}
          {totals.size === 0
            ? "nothing yet"
            : [...totals.entries()].map(([name, quantity]) => `${quantity} ${name}`).join(" · ")}
        </p>
      </header>
      {orders.length === 0 ? (
        <p className="rounded-2xl bg-white p-5">Nobody is picking up on this day yet.</p>
      ) : (
        <>
          <ul className="sheet-cards space-y-3">
            {orders.map((order) => (
              <li key={order.id} className="rounded-2xl bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-extrabold text-navy">
                      {order.customerName} <span className="text-muted-foreground">#{order.orderNumber}</span>
                    </p>
                    <a href={telHref(order.phone)} className="font-bold">
                      {order.phone}
                    </a>
                  </div>
                  <p className="font-extrabold">{order.paid ? "Paid" : `Owes ${formatCad(order.totalCents)}`}</p>
                </div>
                <p className="mt-1 text-sm">{itemsSummary(order.items)}</p>
                {order.notes ? <p className="text-sm italic">{order.notes}</p> : null}
                <Button
                  type="button"
                  className="mt-3"
                  variant={order.pickedUp ? "outline" : "default"}
                  onClick={() =>
                    api<{ order: Order }>(`/api/orders/${order.id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ pickedUp: !order.pickedUp }),
                    })
                      .then((result) => {
                        setOrders((current) =>
                          current?.map((item) => (item.id === result.order.id ? result.order : item)) ?? null,
                        )
                        toast.success(result.order.pickedUp ? "Marked picked up" : "Pickup undone")
                      })
                      .catch((caught: unknown) =>
                        toast.error(caught instanceof Error ? caught.message : "Could not update the order."),
                      )
                  }
                >
                  {order.pickedUp ? "Undo pickup" : "Picked up"}
                </Button>
              </li>
            ))}
          </ul>
          <div className="sheet-table overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-black">
                  <th className="py-2 pr-2">Here</th>
                  <th className="py-2 pr-2">Order</th>
                  <th className="py-2 pr-2">Customer</th>
                  <th className="py-2 pr-2">Phone</th>
                  <th className="py-2 pr-2">Items</th>
                  <th className="py-2 pr-2">Owes</th>
                  <th className="py-2">Paid</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-b border-black/30 align-top">
                    <td className="py-2 pr-2">
                      <Box />
                    </td>
                    <td className="py-2 pr-2">{order.orderNumber}</td>
                    <td className="py-2 pr-2">
                      {order.customerName}
                      {order.notes ? <div className="text-xs italic">{order.notes}</div> : null}
                    </td>
                    <td className="py-2 pr-2 whitespace-nowrap">{order.phone}</td>
                    <td className="py-2 pr-2">{itemsSummary(order.items)}</td>
                    <td className="py-2 pr-2 whitespace-nowrap">
                      {order.paid ? "—" : formatCad(order.totalCents)}
                    </td>
                    <td className="py-2 whitespace-nowrap">
                      {order.paid ? `Paid · ${order.paymentMethod === "etransfer" ? "e-transfer" : "cash"}` : <Box />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

function Box() {
  return <span className="inline-block h-4 w-4 border-2 border-black align-middle" />
}
