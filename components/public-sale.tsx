"use client"

import { useState } from "react"

import { ClubLockup } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { api } from "@/lib/client"
import { formatCad, formatPickupDate, telHref } from "@/lib/format"
import type { Catalog, Order, PaymentMethod, Product } from "@/lib/types"

export function PublicSale({ initial }: { initial?: Catalog }) {
  const catalog = initial
  const [order, setOrder] = useState<Order | null>(null)
  if (!catalog) {
    return <p className="p-6 text-xl">The sale is not loading. Please try again.</p>
  }
  return (
    <div className="min-h-full bg-cream">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-3xl items-center px-4 py-3">
          <ClubLockup light />
        </div>
        <div className="h-2 bg-gold" />
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-16">
        <h1 className="font-display text-6xl leading-none tracking-wide text-navy">HAM SALE</h1>
        <p className="mt-2 text-xl">
          $20 a ham. Sauerkraut is $5. Pickup at the hall on{" "}
          {catalog.settings.pickupDates.map((date) => formatPickupDate(date).replace(/, \d{4}$/, "")).join(" or ")}.
        </p>
        {order ? (
          <Confirmation order={order} etransferEmail={catalog.settings.etransferEmail} phone={catalog.settings.contactPhone} contact={catalog.settings.contactName} onAnother={() => setOrder(null)} />
        ) : (
          <OrderBox
            catalog={catalog}
            onOrdered={(next) => {
              setOrder(next)
              window.scrollTo({ top: 0 })
            }}
          />
        )}
        <p className="mt-8 text-lg">
          Questions? {catalog.settings.contactName}{" "}
          <a className="font-extrabold text-navy" href={telHref(catalog.settings.contactPhone)}>
            {catalog.settings.contactPhone}
          </a>
        </p>
        <p className="mt-2">
          <a className="font-extrabold text-navy underline" href="/admin/login">
            Member desk
          </a>
        </p>
      </main>
    </div>
  )
}

function findProduct(products: Product[], kind: "bone" | "boneless" | "kraut") {
  const named = (product: Product) => product.name.toLowerCase()
  if (kind === "bone") return products.find((product) => named(product).includes("bone-in"))
  if (kind === "kraut") return products.find((product) => named(product).includes("sauerkraut"))
  return products.find((product) => named(product).includes("boneless") || named(product).includes("black forest"))
}

function OrderBox({ catalog, onOrdered }: { catalog: Catalog; onOrdered: (order: Order) => void }) {
  const bone = findProduct(catalog.products, "bone")
  const boneless = findProduct(catalog.products, "boneless")
  const kraut = findProduct(catalog.products, "kraut")
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [boneQty, setBoneQty] = useState(0)
  const [bonelessQty, setBonelessQty] = useState(0)
  const [krautQty, setKrautQty] = useState(0)
  const [pickupDate, setPickupDate] = useState(catalog.settings.pickupDates[0] ?? "")
  const [memberId, setMemberId] = useState("none")
  const [payment, setPayment] = useState<PaymentMethod | "">("")
  const [notifyEvents, setNotifyEvents] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const lines = [
    bone ? { product: bone, quantity: boneQty } : null,
    boneless ? { product: boneless, quantity: bonelessQty } : null,
    kraut ? { product: kraut, quantity: krautQty } : null,
  ].filter((line): line is { product: Product; quantity: number } => Boolean(line && line.quantity > 0))
  const total = lines.reduce((sum, line) => sum + line.quantity * line.product.priceCents, 0)

  if (!catalog.settings.orderingOpen) {
    return (
      <section className="mt-6 rounded-3xl bg-white p-6 text-2xl shadow">
        <h2 className="font-display text-5xl text-navy">Ordering is closed</h2>
        <p className="mt-3">If you already ordered, come to {catalog.settings.location} on your pickup day.</p>
      </section>
    )
  }

  return (
    <form
      className="mt-6 space-y-6 rounded-3xl bg-white p-4 shadow sm:p-6"
      onSubmit={async (event) => {
        event.preventDefault()
        setError(null)
        if (lines.length === 0) {
          setError("Add at least one ham, or some sauerkraut.")
          return
        }
        if (!payment) {
          setError("Choose e-transfer or cash at pickup.")
          return
        }
        setPending(true)
        try {
          const result = await api<{ order: Order }>("/api/orders", {
            method: "POST",
            body: JSON.stringify({
              customerName: name,
              phone,
              email,
              pickupDate,
              memberId,
              notes: "",
              paymentChoice: payment,
              notifyEvents,
              items: lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
            }),
          })
          onOrdered(result.order)
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Could not save the order.")
        } finally {
          setPending(false)
        }
      }}
    >
      <Field label="Your name">
        <Input className="h-16 text-2xl" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required />
      </Field>
      <Field label="Phone">
        <Input className="h-16 text-2xl" value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" autoComplete="tel" placeholder="519-555-0148" required />
      </Field>
      <Field label="Email">
        <Input className="h-16 text-2xl" value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" required />
      </Field>

      {bone ? <Stepper label="Bone-in hams" price={bone.priceCents} value={boneQty} onChange={setBoneQty} /> : null}
      {boneless ? (
        <Stepper label="Boneless / Black Forest hams" price={boneless.priceCents} value={bonelessQty} onChange={setBonelessQty} />
      ) : null}
      {kraut ? (
        <Stepper label="Sauerkraut (optional)" price={kraut.priceCents} value={krautQty} onChange={setKrautQty} />
      ) : null}

      <fieldset className="space-y-3">
        <legend className="text-2xl font-extrabold text-navy">Pickup day</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {catalog.settings.pickupDates.map((date) => (
            <button
              key={date}
              type="button"
              onClick={() => setPickupDate(date)}
              className={`min-h-24 rounded-2xl border-4 px-4 text-2xl font-extrabold ${
                pickupDate === date ? "border-navy bg-gold text-navy" : "border-border bg-white text-navy"
              }`}
            >
              {formatPickupDate(date).replace(", 2026", "")}
            </button>
          ))}
        </div>
      </fieldset>

      <Field label="Which member do you know?">
        <Select value={memberId} onValueChange={setMemberId}>
          <SelectTrigger className="h-16 text-xl" aria-label="Which member do you know?">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">I don&apos;t know a member</SelectItem>
            {catalog.members.map((member) => (
              <SelectItem key={member.id} value={member.id}>
                {member.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <fieldset className="space-y-3">
        <legend className="text-2xl font-extrabold text-navy">How will you pay?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <PayButton current={payment} value="etransfer" onPick={setPayment}>
            E-transfer
          </PayButton>
          <PayButton current={payment} value="cash" onPick={setPayment}>
            Cash at pickup
          </PayButton>
        </div>
      </fieldset>

      <label className="flex min-h-24 cursor-pointer items-start gap-4 rounded-2xl border-4 border-border bg-white p-4">
        <Checkbox
          checked={notifyEvents}
          onCheckedChange={(value) => setNotifyEvents(value === true)}
          className="mt-1 h-10 w-10 rounded-md border-4 border-navy"
          aria-label="Notify me about future Shakespeare Optimist Club fundraising events"
        />
        <span className="text-2xl font-extrabold leading-snug text-navy">
          Notify me about future Shakespeare Optimist Club fundraising events
        </span>
      </label>

      {error ? <p className="rounded-2xl bg-red-50 p-4 text-xl font-extrabold text-sale-red">{error}</p> : null}

      <div className="rounded-3xl bg-navy p-4 text-white">
        <p className="text-lg font-bold text-gold">Total</p>
        <p className="font-display text-6xl leading-none text-gold">{formatCad(total)}</p>
        <Button type="submit" variant="gold" className="mt-4 h-20 w-full text-2xl font-extrabold" disabled={pending || total === 0}>
          {pending ? "Saving…" : "Place order"}
        </Button>
      </div>
    </form>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-2xl font-extrabold text-navy">{label}</Label>
      {children}
    </div>
  )
}

function Stepper({
  label,
  price,
  value,
  onChange,
}: {
  label: string
  price: number
  value: number
  onChange: (value: number) => void
}) {
  return (
    <div className="rounded-3xl border-2 p-4">
      <p className="text-2xl font-extrabold text-navy">{label}</p>
      <p className="text-xl">{formatCad(price)} each</p>
      <div className="mt-3 grid grid-cols-[4rem_1fr_4rem] items-center">
        <Button type="button" variant="outline" className="h-16 w-16 text-3xl" onClick={() => onChange(Math.max(0, value - 1))} aria-label={`Fewer ${label}`}>
          −
        </Button>
        <span className="text-center text-4xl font-extrabold tabular-nums">{value}</span>
        <Button type="button" variant="outline" className="h-16 w-16 justify-self-end text-3xl" onClick={() => onChange(Math.min(99, value + 1))} aria-label={`More ${label}`}>
          +
        </Button>
      </div>
    </div>
  )
}

function PayButton({
  current,
  value,
  onPick,
  children,
}: {
  current: string
  value: PaymentMethod
  onPick: (value: PaymentMethod) => void
  children: React.ReactNode
}) {
  const selected = current === value
  return (
    <button
      type="button"
      onClick={() => onPick(value)}
      className={`min-h-24 rounded-2xl border-4 text-2xl font-extrabold ${
        selected ? "border-navy bg-gold text-navy" : "border-border bg-white text-navy"
      }`}
    >
      {children}
    </button>
  )
}

function Confirmation({
  order,
  etransferEmail,
  contact,
  phone,
  onAnother,
}: {
  order: Order
  etransferEmail: string
  contact: string
  phone: string
  onAnother: () => void
}) {
  return (
    <section className="mt-6 rounded-3xl bg-white p-6 shadow">
      <h2 className="font-display text-5xl text-navy">Order {order.orderNumber}</h2>
      <p className="mt-2 text-2xl font-extrabold">{order.customerName}</p>
      <p className="text-xl">Pickup {formatPickupDate(order.pickupDate)}</p>
      <p className="mt-3 text-xl">{order.items.map((item) => `${item.quantity} ${item.productName}`).join(", ")}</p>
      <p className="mt-2 text-3xl font-extrabold text-navy">{formatCad(order.totalCents)}</p>
      <p className="mt-4 text-xl">A club member still needs to approve this order. We will email you.</p>
      {order.paymentChoice === "etransfer" ? (
        <div className="mt-4 rounded-2xl bg-gold p-4 text-navy">
          <p className="text-xl font-extrabold">Send an e-transfer to</p>
          <p className="mt-1 break-all text-3xl font-extrabold">{etransferEmail}</p>
          <p className="mt-3 text-xl">
            In the message, put your name and the word <strong>Ham</strong>.
          </p>
        </div>
      ) : (
        <p className="mt-4 text-xl">Bring cash when you pick up.</p>
      )}
      <p className="mt-4 text-lg">
        Questions? {contact}{" "}
        <a className="font-extrabold" href={telHref(phone)}>
          {phone}
        </a>
      </p>
      <button type="button" className="mt-4 text-xl font-extrabold text-navy underline" onClick={onAnother}>
        Place another order
      </button>
    </section>
  )
}
