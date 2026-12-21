"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"

import { ClubLockup } from "@/components/brand"

type Result = {
  approvalStatus?: "pending" | "approved" | "declined"
  customerName?: string
  pickupDate?: string
  summary?: string
  total?: string
  error?: string
}

export function DecideClient() {
  const params = useParams<{ token: string }>()
  const token = typeof params.token === "string" ? params.token : ""
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    if (!token) return
    let cancel = false
    fetch("/api/decide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const data = (await response.json()) as Result
        if (cancel) return
        if (!response.ok) setResult({ error: data.error || "This link is not valid." })
        else setResult(data)
      })
      .catch(() => {
        if (!cancel) setResult({ error: "Could not save that answer. Call Gary W at 519-272-9140." })
      })
    return () => {
      cancel = true
    }
  }, [token])

  return (
    <div className="min-h-full bg-cream">
      <header className="bg-navy px-4 py-4 text-white">
        <ClubLockup light href="/" />
      </header>
      <main className="mx-auto max-w-xl px-4 py-10">
        {!result ? <p className="text-3xl font-extrabold text-navy">Saving your answer…</p> : null}
        {result?.error ? <p className="text-3xl font-extrabold text-sale-red">{result.error}</p> : null}
        {result?.approvalStatus === "approved" ? (
          <>
            <h1 className="font-display text-6xl text-navy">APPROVED</h1>
            <p className="mt-4 text-2xl">
              {result.customerName}&apos;s ham order is approved. Pickup {result.pickupDate}. {result.summary}. {result.total}.
            </p>
          </>
        ) : null}
        {result?.approvalStatus === "declined" ? (
          <>
            <h1 className="font-display text-6xl text-navy">DECLINED</h1>
            <p className="mt-4 text-2xl">{result.customerName}&apos;s ham order was declined.</p>
          </>
        ) : null}
      </main>
    </div>
  )
}
