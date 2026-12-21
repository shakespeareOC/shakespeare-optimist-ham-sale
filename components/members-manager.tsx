"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { ErrorState, LoadingState } from "@/components/loading-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api } from "@/lib/client"
import type { Member } from "@/lib/types"

export function MembersManager() {
  const [members, setMembers] = useState<Member[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")

  const load = useCallback(() => {
    api<{ members: Member[] }>("/api/members")
      .then((result) => {
        setMembers(result.members)
        setError(null)
      })
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Could not load members."))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error && !members) return <ErrorState message={error} onRetry={load} />
  if (!members) return <LoadingState label="Loading members" />

  return (
    <div className="space-y-4">
      <h1 className="font-display text-5xl text-navy">MEMBERS</h1>
      <p className="text-lg">Add each seller&apos;s name and email. They get a tap-to-approve message when someone names them.</p>
      <form
        className="grid gap-2 rounded-2xl bg-white p-4 shadow-sm"
        onSubmit={async (event) => {
          event.preventDefault()
          try {
            await api("/api/members", { method: "POST", body: JSON.stringify({ name, email, active: true }) })
            setName("")
            setEmail("")
            toast.success("Member added")
            load()
          } catch (caught) {
            toast.error(caught instanceof Error ? caught.message : "Could not add the member.")
          }
        }}
      >
        <Input className="h-14 text-xl" placeholder="Name" value={name} onChange={(event) => setName(event.target.value)} required />
        <Input className="h-14 text-xl" placeholder="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <Button type="submit" variant="gold" className="h-14 text-xl">
          Add member
        </Button>
      </form>
      <ul className="space-y-3">
        {members.map((member) => (
          <MemberRow key={member.id} member={member} onChanged={load} />
        ))}
      </ul>
    </div>
  )
}

function MemberRow({ member, onChanged }: { member: Member; onChanged: () => void }) {
  const [email, setEmail] = useState(member.email ?? "")
  return (
    <li className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="text-2xl font-extrabold text-navy">{member.name}</p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <Input className="h-14 text-lg" type="email" value={email} placeholder="Email" onChange={(event) => setEmail(event.target.value)} />
        <Button
          type="button"
          onClick={() =>
            api(`/api/members/${member.id}`, { method: "PATCH", body: JSON.stringify({ email }) })
              .then(() => {
                toast.success("Saved")
                onChanged()
              })
              .catch((caught: unknown) => toast.error(caught instanceof Error ? caught.message : "Could not save."))
          }
        >
          Save email
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={() =>
            api(`/api/members/${member.id}`, { method: "DELETE" })
              .then(onChanged)
              .catch((caught: unknown) => toast.error(caught instanceof Error ? caught.message : "Could not remove."))
          }
        >
          Remove
        </Button>
      </div>
    </li>
  )
}
