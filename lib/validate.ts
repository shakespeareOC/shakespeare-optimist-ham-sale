import { FieldError } from "@/lib/http-error"
import type { OrderPatch, OrderWrite, PaymentMethod } from "@/lib/types"

function asRecord(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new FieldError("That form could not be read. Please try again.")
  }
  return body as Record<string, unknown>
}

export function cleanName(value: unknown, label: string, max = 80): string {
  if (typeof value !== "string") throw new FieldError(`Enter ${label}.`)
  const name = value.trim().replace(/\s+/g, " ")
  if (name.length < 2) {
    throw new FieldError(`${label} should be at least 2 characters.`)
  }
  if (name.length > max) throw new FieldError(`${label} is too long.`)
  return name
}

export function cleanPhone(value: unknown): string {
  if (typeof value !== "string") throw new FieldError("Enter a phone number.")
  const phone = value.trim()
  const digits = phone.replace(/\D/g, "")
  if (digits.length < 10 || digits.length > 15 || phone.length > 40) {
    throw new FieldError("Enter a phone number with the area code, like 519-555-0148.")
  }
  return phone
}

export function cleanEmail(value: unknown): string | null {
  if (value == null || value === "") return null
  if (typeof value !== "string") throw new FieldError("That email doesn't look right.")
  const email = value.trim()
  if (!email) return null
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new FieldError("That email doesn't look right.")
  }
  return email
}

export function cleanNotes(value: unknown): string {
  if (value == null || value === "") return ""
  if (typeof value !== "string") throw new FieldError("Notes should be plain text.")
  const notes = value.trim()
  if (notes.length > 500) throw new FieldError("Notes can be up to 500 characters.")
  return notes
}

export function cleanDescription(value: unknown): string {
  if (value == null || value === "") return ""
  if (typeof value !== "string") throw new FieldError("Description should be plain text.")
  const description = value.trim()
  if (description.length > 160) {
    throw new FieldError("Keep the description under 160 characters.")
  }
  return description
}

export function cleanItems(value: unknown): { productId: string; quantity: number }[] {
  if (!Array.isArray(value)) throw new FieldError("Add at least one item.")
  const merged = new Map<string, number>()
  for (const row of value) {
    if (!row || typeof row !== "object") throw new FieldError("Add at least one item.")
    const productId = (row as { productId?: unknown }).productId
    const quantity = (row as { quantity?: unknown }).quantity
    if (typeof productId !== "string" || productId.length < 8 || productId.length > 80) {
      throw new FieldError("Choose items from the sale list.")
    }
    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      quantity > 99
    ) {
      throw new FieldError("Quantities need to be whole numbers from 0 to 99.")
    }
    if (quantity === 0) continue
    merged.set(productId, (merged.get(productId) ?? 0) + quantity)
  }
  for (const quantity of merged.values()) {
    if (quantity > 99) {
      throw new FieldError("Quantities need to be whole numbers from 0 to 99.")
    }
  }
  if (merged.size === 0) throw new FieldError("Add at least one item.")
  return [...merged.entries()].map(([productId, quantity]) => ({ productId, quantity }))
}

export function cleanPickupDate(value: unknown, allowed: string[]): string {
  if (typeof value !== "string" || !allowed.includes(value)) {
    throw new FieldError("Choose a pickup day.")
  }
  return value
}

export function cleanMemberId(value: unknown): string | null {
  if (value == null || value === "" || value === "none") return null
  if (typeof value !== "string" || value.length < 8 || value.length > 80) {
    throw new FieldError("Choose a member from the list.")
  }
  return value
}

export function assertHuman(value: unknown) {
  if (typeof value === "string" && value.trim() !== "") {
    throw new FieldError("That order could not be saved.")
  }
}

export function dollarsToCents(input: unknown): number {
  const raw =
    typeof input === "number" && Number.isFinite(input)
      ? input.toFixed(2)
      : typeof input === "string"
        ? input
        : ""
  const cleaned = raw.replace(/[$,\s]/g, "")
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new FieldError("Enter a price like 20 or 5.00.")
  }
  const [dollars, cents = ""] = cleaned.split(".")
  const priceCents = Number(dollars) * 100 + Number(cents.padEnd(2, "0"))
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0 || priceCents > 50_000) {
    throw new FieldError("Enter a price between $0.01 and $500.")
  }
  return priceCents
}

export function cleanDeadline(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) ||
    Number.isNaN(new Date(value).getTime())
  ) {
    throw new FieldError("Enter when public ordering should close.")
  }
  return value
}

export function cleanPickupDates(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new FieldError("Add at least one pickup day.")
  }
  if (value.length > 8) {
    throw new FieldError("That's more pickup days than this sale needs.")
  }
  const dates = value.map((entry) => {
    if (typeof entry !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(entry)) {
      throw new FieldError("Pickup days need a real date.")
    }
    const [year, month, day] = entry.split("-").map(Number)
    const date = new Date(Date.UTC(year, month - 1, day))
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new FieldError("Pickup days need a real date.")
    }
    return entry
  })
  return [...new Set(dates)].sort()
}

export function cleanPaymentMethod(value: unknown): PaymentMethod | null {
  if (value == null || value === "") return null
  if (value === "cash" || value === "etransfer") return value
  throw new FieldError("Choose cash or e-transfer.")
}

export function cleanPaymentChoice(value: unknown): PaymentMethod {
  if (value === "cash" || value === "etransfer") return value
  throw new FieldError("Choose e-transfer or cash at pickup.")
}

export function parseOrderWrite(body: unknown, pickupDates: string[]): OrderWrite {
  const record = asRecord(body)
  assertHuman(record.company)
  const items = cleanItems(record.items)
  const email = cleanEmail(record.email)
  if (!email) throw new FieldError("Enter an email address.")
  return {
    customerName: cleanName(record.customerName, "the customer's name"),
    phone: cleanPhone(record.phone),
    email,
    pickupDate: cleanPickupDate(record.pickupDate, pickupDates),
    memberId: cleanMemberId(record.memberId),
    notes: cleanNotes(record.notes),
    paymentChoice: cleanPaymentChoice(record.paymentChoice),
    notifyEvents: record.notifyEvents === true,
    items,
  }
}

export function parseOrderPatch(body: unknown): OrderPatch {
  const record = asRecord(body)
  const patch: OrderPatch = {}
  if ("customerName" in record) {
    patch.customerName = cleanName(record.customerName, "the customer's name")
  }
  if ("phone" in record) patch.phone = cleanPhone(record.phone)
  if ("email" in record) patch.email = cleanEmail(record.email)
  if ("pickupDate" in record) {
    if (typeof record.pickupDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(record.pickupDate)) {
      throw new FieldError("Choose a pickup day.")
    }
    patch.pickupDate = record.pickupDate
  }
  if ("memberId" in record) patch.memberId = cleanMemberId(record.memberId)
  if ("notes" in record) patch.notes = cleanNotes(record.notes)
  if ("items" in record) patch.items = cleanItems(record.items)
  if ("paid" in record) {
    if (typeof record.paid !== "boolean") throw new FieldError("Paid needs to be yes or no.")
    patch.paid = record.paid
  }
  if ("paymentMethod" in record) patch.paymentMethod = cleanPaymentMethod(record.paymentMethod)
  if ("pickedUp" in record) {
    if (typeof record.pickedUp !== "boolean") {
      throw new FieldError("Picked up needs to be yes or no.")
    }
    patch.pickedUp = record.pickedUp
  }
  if (Object.keys(patch).length === 0) throw new FieldError("Nothing to change.")
  return patch
}

export type ProductInput = {
  name: string
  description: string
  priceCents: number
  active: boolean
}

function cleanPriceCents(value: unknown): number {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value <= 0 || value > 50_000) {
      throw new FieldError("Enter a price between $0.01 and $500.")
    }
    return value
  }
  return dollarsToCents(value)
}

export function parseProductBody(body: unknown, partial: boolean): Partial<ProductInput> & {
  sortOrder?: number
} {
  const record = asRecord(body)
  const patch: Partial<ProductInput> & { sortOrder?: number } = {}
  if (!partial || "name" in record) patch.name = cleanName(record.name, "a product name")
  if (!partial || "description" in record) patch.description = cleanDescription(record.description)
  if ("priceCents" in record) patch.priceCents = cleanPriceCents(record.priceCents)
  else if ("price" in record) patch.priceCents = dollarsToCents(record.price)
  else if (!partial) throw new FieldError("Enter a price like 20 or 5.00.")
  if ("active" in record) {
    if (typeof record.active !== "boolean") throw new FieldError("Choose whether this item is for sale.")
    patch.active = record.active
  } else if (!partial) {
    patch.active = true
  }
  if ("sortOrder" in record) {
    if (
      typeof record.sortOrder !== "number" ||
      !Number.isInteger(record.sortOrder) ||
      record.sortOrder < 0 ||
      record.sortOrder > 1000
    ) {
      throw new FieldError("Could not reorder the products.")
    }
    patch.sortOrder = record.sortOrder
  }
  if (partial && Object.keys(patch).length === 0) throw new FieldError("Nothing to change.")
  return patch
}

export type MemberInput = {
  name: string
  email: string | null
  active: boolean
}

export function parseMemberBody(body: unknown, partial: boolean): Partial<MemberInput> {
  const record = asRecord(body)
  const patch: Partial<MemberInput> = {}
  if (!partial || "name" in record) patch.name = cleanName(record.name, "the member's name")
  if ("email" in record || !partial) patch.email = cleanEmail(record.email)
  if ("active" in record) {
    if (typeof record.active !== "boolean") throw new FieldError("Choose whether this member is selling.")
    patch.active = record.active
  } else if (!partial) {
    patch.active = true
  }
  if (partial && Object.keys(patch).length === 0) throw new FieldError("Nothing to change.")
  return patch
}

export type SettingsInput = {
  clubName: string
  contactName: string
  contactPhone: string
  location: string
  orderDeadline: string
  pickupDates: string[]
  adminEmail: string
  etransferEmail: string
  notifyCustomer: boolean
}

export function parseSettingsBody(body: unknown): SettingsInput {
  const record = asRecord(body)
  const adminEmail = cleanEmail(record.adminEmail)
  const etransferEmail = cleanEmail(record.etransferEmail)
  if (!adminEmail) throw new FieldError("Enter the club email that should receive orders.")
  if (!etransferEmail) throw new FieldError("Enter the e-transfer address.")
  if (typeof record.notifyCustomer !== "boolean") {
    throw new FieldError("Choose whether to email the customer.")
  }
  return {
    clubName: cleanName(record.clubName, "the club name", 80),
    contactName: cleanName(record.contactName, "a contact name", 80),
    contactPhone: cleanPhone(record.contactPhone),
    location: cleanName(record.location, "the pickup location", 120),
    orderDeadline: cleanDeadline(record.orderDeadline),
    pickupDates: cleanPickupDates(record.pickupDates),
    adminEmail,
    etransferEmail,
    notifyCustomer: record.notifyCustomer,
  }
}
