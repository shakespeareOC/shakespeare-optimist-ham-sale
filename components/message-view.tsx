"use client"

import { useParams } from "next/navigation"
import { useEffect, useState } from "react"

import { ErrorState, LoadingState } from "@/components/loading-state"
import { api } from "@/lib/client"

export function MessageView() {
  const params = useParams<{ id: string }>()
  const id = typeof params.id === "string" ? params.id : ""
  const [html, setHtml] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancel = false
    api<{ message: { html: string } }>(`/api/messages/${id}`)
      .then((result) => {
        if (!cancel) setHtml(result.message.html)
      })
      .catch((caught: unknown) => {
        if (!cancel) setError(caught instanceof Error ? caught.message : "Could not open that email.")
      })
    return () => {
      cancel = true
    }
  }, [id])

  if (error) return <ErrorState message={error} />
  if (!html) return <LoadingState label="Opening the email" />
  return <iframe title="Approval email" className="min-h-[80vh] w-full rounded-2xl bg-white" srcDoc={html} />
}
