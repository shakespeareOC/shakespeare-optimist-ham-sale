"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

import { ErrorState, LoadingState } from "@/components/loading-state"
import { api } from "@/lib/client"
import { formatCad, formatPickupDate } from "@/lib/format"
import type { Stats } from "@/lib/types"

export function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    api<Stats>("/api/stats")
      .then((next) => {
        setStats(next)
        setError(null)
      })
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Could not load the desk."))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error && !stats) return <ErrorState message={error} onRetry={load} />
  if (!stats) return <LoadingState label="Loading the desk" />

  return (
    <div className="space-y-4">
      <h1 className="font-display text-5xl tracking-wide text-navy">HAM SALE</h1>
      {stats.emailMode === "outbox" ? (
        <p className="rounded-2xl bg-gold p-4 text-lg text-navy">
          Email is not connected yet. Approval messages are saved on this desk.{" "}
          <Link className="font-extrabold underline" href="/admin/messages">
            Open saved emails
          </Link>
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Tile label="Waiting for approval" value={String(stats.pendingCount)} />
        <Tile label="Approved orders" value={String(stats.orderCount)} />
        <Tile label="Still to collect" value={formatCad(stats.unpaidCents)} />
      </div>
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-2xl font-extrabold text-navy">Money</h2>
        <p className="mt-2 text-4xl font-extrabold">{formatCad(stats.totalCents)}</p>
        <p className="text-lg">Paid {formatCad(stats.paidCents)}</p>
      </section>
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-2xl font-extrabold text-navy">Hams and sauerkraut</h2>
        <ul className="mt-3 space-y-3 text-xl">
          {stats.products.map((product) => (
            <li key={product.productId ?? product.name} className="flex justify-between gap-3">
              <span>
                {product.name}
                <span className="block text-base text-muted-foreground">{product.quantity} sold</span>
              </span>
              <span className="font-extrabold">{formatCad(product.totalCents)}</span>
            </li>
          ))}
        </ul>
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        {stats.pickups.map((pickup) => (
          <Link key={pickup.date} href={`/admin/pickup/${pickup.date}`} className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold text-muted-foreground">Pickup sheet</p>
            <p className="text-xl font-extrabold text-navy">{formatPickupDate(pickup.date)}</p>
            <p>
              {pickup.orderCount === 1 ? "1 order" : `${pickup.orderCount} orders`} · {formatCad(pickup.unpaidCents)} still owing
            </p>
          </Link>
        ))}
      </div>
    </div>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl bg-navy p-4 text-white">
      <p className="text-sm font-bold text-gold">{label}</p>
      <p className="text-4xl font-extrabold">{value}</p>
    </article>
  )
}
