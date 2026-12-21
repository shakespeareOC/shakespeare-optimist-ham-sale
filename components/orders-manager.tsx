"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { ErrorState, LoadingState } from "@/components/loading-state"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { api } from "@/lib/client"
import { downloadCsv, ordersToCsv } from "@/lib/csv"
import { formatCad, formatPickupShort, itemsSummary, telHref } from "@/lib/format"
import type { IncomingPayment, Order, OrderList } from "@/lib/types"

const words = { pending: "Waiting", approved: "Approved", declined: "Declined" }

export function OrdersManager() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [payments, setPayments] = useState<IncomingPayment[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    Promise.all([api<OrderList>("/api/orders"), api<{ payments: IncomingPayment[] }>("/api/payments")])
      .then(([list, paymentList]) => {
        setOrders(list.orders)
        setPayments(paymentList.payments)
        setError(null)
      })
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Could not load orders."))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error && !orders) return <ErrorState message={error} onRetry={load} />
  if (!orders) return <LoadingState label="Loading orders" />

  const unpaid = orders.filter((order) => order.approvalStatus !== "declined" && !order.paid)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-5xl text-navy">ORDERS</h1>
        <Button type="button" variant="outline" onClick={() => downloadCsv("ham-sale-orders.csv", ordersToCsv(orders))}>
          Download CSV
        </Button>
      </div>

      {payments.length > 0 ? (
        <section className="space-y-3 rounded-2xl bg-gold p-4 text-navy">
          <h2 className="text-2xl font-extrabold">E-transfers that did not match</h2>
          {payments.map((payment) => (
            <Unmatched key={payment.id} payment={payment} orders={unpaid} onMatched={load} />
          ))}
        </section>
      ) : null}

      {orders.length === 0 ? <p className="rounded-2xl bg-white p-5 text-xl">No orders yet.</p> : null}
      <ul className="space-y-3">
        {orders.map((order) => (
          <li key={order.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-2xl font-extrabold text-navy">{order.customerName}</p>
                <a className="text-lg font-bold" href={telHref(order.phone)}>
                  {order.phone}
                </a>
              </div>
              <p className="text-2xl font-extrabold">{formatCad(order.totalCents)}</p>
            </div>
            <p className="mt-2 text-lg">{itemsSummary(order.items)}</p>
            <p className="text-lg">
              {formatPickupShort(order.pickupDate)} · {order.memberName ?? "No member"} ·{" "}
              {order.paymentChoice === "etransfer" ? "E-transfer" : "Cash at pickup"}
            </p>
            <p className="mt-1 text-lg font-extrabold">
              {words[order.approvalStatus]} · {order.paid ? "Paid" : "Not paid"}
              {order.pickedUp ? " · Picked up" : ""}
            </p>
            <p className="text-lg">
              {order.notifyEvents
                ? "Wants notices about future fundraising events"
                : "No notices about future fundraising events"}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {order.approvalStatus !== "declined" && !order.paid ? (
                <Button
                  type="button"
                  onClick={() =>
                    api(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ paid: true }) })
                      .then(load)
                      .catch((caught: unknown) => toast.error(caught instanceof Error ? caught.message : "Could not update."))
                  }
                >
                  Mark paid
                </Button>
              ) : (
                <span />
              )}
              {order.approvalStatus === "approved" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    api(`/api/orders/${order.id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ pickedUp: !order.pickedUp }),
                    })
                      .then(load)
                      .catch((caught: unknown) => toast.error(caught instanceof Error ? caught.message : "Could not update."))
                  }
                >
                  {order.pickedUp ? "Undo pickup" : "Picked up"}
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Unmatched({
  payment,
  orders,
  onMatched,
}: {
  payment: IncomingPayment
  orders: Order[]
  onMatched: () => void
}) {
  const [orderId, setOrderId] = useState(orders[0]?.id ?? "")
  return (
    <div className="rounded-xl bg-white p-3">
      <p className="text-xl font-extrabold">
        {payment.senderName} · {formatCad(payment.amountCents)}
      </p>
      <p>{payment.memo || "No message"} · {payment.paidOn}</p>
      <p className="text-sm">{payment.matchNote}</p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <Select value={orderId} onValueChange={setOrderId}>
          <SelectTrigger aria-label="Order to match">
            <SelectValue placeholder="Choose an order" />
          </SelectTrigger>
          <SelectContent>
            {orders.map((order) => (
              <SelectItem key={order.id} value={order.id}>
                {order.customerName} · {formatCad(order.totalCents)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          disabled={!orderId}
          onClick={() =>
            api(`/api/payments/${payment.id}`, { method: "POST", body: JSON.stringify({ orderId }) })
              .then(() => {
                toast.success("Matched")
                onMatched()
              })
              .catch((caught: unknown) => toast.error(caught instanceof Error ? caught.message : "Could not match."))
          }
        >
          Match
        </Button>
      </div>
    </div>
  )
}
