"use client"

import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { formatCad, formatPickupDate, sumCents } from "@/lib/format"
import type { PaymentMethod } from "@/lib/types"

export type FormLine = {
  productId: string
  name: string
  description: string
  unitPriceCents: number
}

export type OrderFormValues = {
  customerName: string
  phone: string
  email: string
  pickupDate: string
  memberId: string
  notes: string
  items: { productId: string; quantity: number }[]
  paid: boolean
  paymentMethod: PaymentMethod | ""
  company: string
}

export function OrderForm({
  lines,
  members,
  pickupDates,
  location,
  initial,
  showPayment = false,
  honeypot = false,
  nameLabel = "Customer name",
  submitLabel,
  onSubmit,
}: {
  lines: FormLine[]
  members: { id: string; name: string }[]
  pickupDates: string[]
  location: string
  initial?: Partial<OrderFormValues> & { quantities?: Record<string, number> }
  showPayment?: boolean
  honeypot?: boolean
  nameLabel?: string
  submitLabel: string
  onSubmit: (values: OrderFormValues) => Promise<void>
}) {
  const [customerName, setCustomerName] = useState(initial?.customerName ?? "")
  const [phone, setPhone] = useState(initial?.phone ?? "")
  const [email, setEmail] = useState(initial?.email ?? "")
  const [pickupDate, setPickupDate] = useState(initial?.pickupDate ?? pickupDates[0] ?? "")
  const [memberId, setMemberId] = useState(initial?.memberId ?? "none")
  const [notes, setNotes] = useState(initial?.notes ?? "")
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const start: Record<string, number> = {}
    for (const line of lines) start[line.productId] = initial?.quantities?.[line.productId] ?? 0
    return start
  })
  const [paidChoice, setPaidChoice] = useState<"unpaid" | PaymentMethod>(
    initial?.paid && initial.paymentMethod ? initial.paymentMethod : "unpaid",
  )
  const [company, setCompany] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const priced = useMemo(
    () =>
      lines.map((line) => ({
        ...line,
        quantity: quantities[line.productId] ?? 0,
      })),
    [lines, quantities],
  )
  const total = sumCents(priced)
  const chosen = priced.filter((line) => line.quantity > 0)

  function changeQuantity(productId: string, next: number) {
    setQuantities((current) => ({
      ...current,
      [productId]: Math.max(0, Math.min(99, next)),
    }))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    if (!customerName.trim()) {
      setError("Enter the customer's name.")
      return
    }
    if (chosen.length === 0) {
      setError("Add at least one ham or a jar of sauerkraut.")
      return
    }
    if (!pickupDate) {
      setError("Choose a pickup day.")
      return
    }
    setPending(true)
    try {
      await onSubmit({
        customerName,
        phone,
        email,
        pickupDate,
        memberId,
        notes,
        items: chosen.map((line) => ({ productId: line.productId, quantity: line.quantity })),
        paid: showPayment && paidChoice !== "unpaid",
        paymentMethod: showPayment && paidChoice !== "unpaid" ? paidChoice : "",
        company,
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save that order.")
    } finally {
      setPending(false)
    }
  }

  if (lines.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <p className="font-extrabold text-navy">Nothing is on the sale list yet.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          A member can add hams and sauerkraut from the member desk.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="customer-name" className="text-base font-extrabold text-navy">
          {nameLabel}
        </Label>
        <Input
          id="customer-name"
          autoComplete="name"
          autoCapitalize="words"
          value={customerName}
          onChange={(event) => setCustomerName(event.target.value)}
          placeholder="Name for the pickup list"
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="phone" className="text-base font-extrabold text-navy">
          Phone
        </Label>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="519-555-0148"
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-base font-extrabold text-navy">
          Email <span className="font-semibold text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Only if you want it on the order"
        />
        <p className="text-sm text-muted-foreground">
          The club keeps this with the order. There is no email receipt.
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-base font-extrabold text-navy">Pickup day</legend>
        <p className="text-sm text-muted-foreground">{location}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {pickupDates.map((date) => {
            const selected = pickupDate === date
            return (
              <label
                key={date}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white p-4 ${
                  selected ? "border-navy bg-secondary" : "border-border"
                }`}
              >
                <input
                  type="radio"
                  name="pickup-date"
                  className="h-5 w-5 accent-navy"
                  checked={selected}
                  onChange={() => setPickupDate(date)}
                />
                <span className="font-extrabold text-navy">{formatPickupDate(date)}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label className="text-base font-extrabold text-navy">Sold by</Label>
        <Select value={memberId} onValueChange={setMemberId}>
          <SelectTrigger aria-label="Club member">
            <SelectValue placeholder="No member" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No member</SelectItem>
            {members.map((member) => (
              <SelectItem key={member.id} value={member.id}>
                {member.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          Pick the member who asked you to order, if someone did.
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-base font-extrabold text-navy">What would you like?</legend>
        <ul className="space-y-2">
          {priced.map((line) => (
            <li key={line.productId} className="flex items-center gap-3 rounded-2xl border bg-white p-3">
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-navy">{line.name}</p>
                {line.description ? (
                  <p className="text-sm text-muted-foreground">{line.description}</p>
                ) : null}
                <p className="mt-1 font-extrabold">{formatCad(line.unitPriceCents)} each</p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Remove one ${line.name}`}
                  disabled={line.quantity === 0}
                  onClick={() => changeQuantity(line.productId, line.quantity - 1)}
                >
                  −
                </Button>
                <span className="w-8 text-center text-xl font-extrabold tabular-nums" aria-live="polite">
                  {line.quantity}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Add one ${line.name}`}
                  onClick={() => changeQuantity(line.productId, line.quantity + 1)}
                >
                  +
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </fieldset>

      {showPayment ? (
        <fieldset className="space-y-2">
          <legend className="text-base font-extrabold text-navy">Payment</legend>
          <div className="grid gap-2">
            {(
              [
                ["unpaid", "Not paid yet"],
                ["cash", "Paid by cash"],
                ["etransfer", "Paid by e-transfer"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white p-4 ${
                  paidChoice === value ? "border-navy bg-secondary" : "border-border"
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  className="h-5 w-5 accent-navy"
                  checked={paidChoice === value}
                  onChange={() => setPaidChoice(value)}
                />
                <span className="font-extrabold text-navy">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="notes" className="text-base font-extrabold text-navy">
          Notes <span className="font-semibold text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Gate code, who to ask for, anything the hall should know"
          maxLength={500}
        />
      </div>

      {honeypot ? (
        <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
          <label>
            Company
            <input
              tabIndex={-1}
              autoComplete="off"
              value={company}
              onChange={(event) => setCompany(event.target.value)}
            />
          </label>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-xl bg-white px-3 py-2 text-sm font-bold text-sale-red">
          {error}
        </p>
      ) : null}

      <div className="rounded-2xl bg-navy p-3 text-white shadow-xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gold">Total, Canadian dollars</p>
            <p className="font-display text-4xl leading-none text-gold" aria-live="polite">
              {formatCad(total)}
            </p>
            <p className="mt-1 text-sm text-white/80">
              {chosen.length === 0
                ? "Add something to the order"
                : chosen.map((line) => `${line.quantity} ${line.name}`).join(" · ")}
            </p>
          </div>
          <Button
            type="submit"
            variant="gold"
            size="xl"
            className="w-full font-extrabold sm:w-auto"
            disabled={pending || total === 0}
          >
            {pending ? "Saving…" : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  )
}
