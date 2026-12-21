"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { ClubLockup } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/client"

export function LoginForm() {
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [configured, setConfigured] = useState(true)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (response) => {
        const data = (await response.json()) as { ok?: boolean; configured?: boolean }
        setConfigured(data.configured !== false)
        if (data.ok) router.replace("/admin")
      })
      .catch(() => setConfigured(true))
  }, [router])

  return (
    <div className="min-h-full bg-navy">
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-4 py-10">
        <ClubLockup href="/" light />
        <div className="mt-6 rounded-3xl bg-cream p-6">
          <p className="font-script text-2xl text-navy">Member desk</p>
          <h1 className="font-display text-5xl tracking-wide text-navy">HAM SALE</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Shared password for sellers. Record phone orders, mark paid, and print the pickup sheet.
          </p>
          {!configured ? (
            <p className="mt-4 rounded-xl bg-white p-3 text-sm font-bold text-sale-red" role="alert">
              The server has no member password yet. Set ADMIN_PASSWORD and restart.
            </p>
          ) : null}
          <form
            className="mt-5 space-y-3"
            onSubmit={async (event) => {
              event.preventDefault()
              setPending(true)
              setError(null)
              try {
                await api("/api/auth/login", {
                  method: "POST",
                  body: JSON.stringify({ password }),
                })
                router.replace("/admin")
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : "Could not unlock the desk.")
              } finally {
                setPending(false)
              }
            }}
          >
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="desk-username">Username</label>
              <input id="desk-username" name="username" autoComplete="username" defaultValue="member" tabIndex={-1} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            {error ? (
              <p role="alert" className="text-sm font-bold text-sale-red">
                {error}
              </p>
            ) : null}
            <Button type="submit" variant="gold" size="lg" className="w-full font-extrabold" disabled={pending}>
              {pending ? "Checking…" : "Unlock"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
