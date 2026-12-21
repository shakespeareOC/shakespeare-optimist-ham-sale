"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { ErrorState, LoadingState } from "@/components/loading-state"
import { api } from "@/lib/client"

type Row = { id: string; toAddress: string; subject: string; createdAt: string }

export default function MessagesPage() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [mode, setMode] = useState("")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<{ emailMode: string; messages: Row[] }>("/api/messages")
      .then((result) => {
        setRows(result.messages)
        setMode(result.emailMode)
      })
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Could not load emails."))
  }, [])

  if (error) return <ErrorState message={error} />
  if (!rows) return <LoadingState label="Loading emails" />

  return (
    <div className="space-y-4">
      <h1 className="font-display text-5xl text-navy">EMAILS</h1>
      {mode === "outbox" ? (
        <p className="text-lg">These messages are saved here because email is not connected yet. Open one to use the Approve and Decline buttons.</p>
      ) : (
        <p className="text-lg">Email is connected. New messages go to people&apos;s inboxes.</p>
      )}
      {rows.length === 0 ? <p className="rounded-2xl bg-white p-5 text-xl">No saved emails.</p> : null}
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id}>
            <Link href={`/admin/messages/${row.id}`} className="block rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-xl font-extrabold text-navy">{row.subject}</p>
              <p>To {row.toAddress}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
