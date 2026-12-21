const TORONTO = "America/Toronto"

export function formatCad(cents: number): string {
  const sign = cents < 0 ? "-" : ""
  const absolute = Math.abs(cents)
  const dollars = Math.floor(absolute / 100)
  const remainder = absolute % 100
  return `${sign}$${dollars}.${String(remainder).padStart(2, "0")}`
}

export function sumCents(
  items: { quantity: number; unitPriceCents: number }[],
): number {
  return items.reduce(
    (total, item) => total + item.quantity * item.unitPriceCents,
    0,
  )
}

function dateFromYmd(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day, 17, 0, 0))
}

export function formatPickupDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(dateFromYmd(isoDate))
}

export function formatPickupShort(isoDate: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(dateFromYmd(isoDate))
}

export function formatDeadline(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso))
}

export function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso))
}

export function isOrderingOpen(deadlineIso: string, now = new Date()): boolean {
  const deadline = new Date(deadlineIso).getTime()
  return Number.isFinite(deadline) && now.getTime() <= deadline
}

export function deadlinePhrase(deadlineIso: string, now = new Date()): string {
  const ms = new Date(deadlineIso).getTime() - now.getTime()
  if (!Number.isFinite(ms) || ms <= 0) return "Ordering is closed"
  const days = Math.floor(ms / 86_400_000)
  if (days >= 2) return `${days} days left to order`
  if (days === 1) return "1 day left to order"
  const hours = Math.floor(ms / 3_600_000)
  if (hours >= 1) return hours === 1 ? "1 hour left to order" : `${hours} hours left to order`
  return "Last hour to order"
}

export function telHref(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.length === 10) return `tel:+1${digits}`
  if (digits.length === 11 && digits.startsWith("1")) return `tel:+${digits}`
  return `tel:${digits}`
}

export function isoToTorontoLocal(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso))
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""
  const hour = get("hour") === "24" ? "00" : get("hour")
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`
}

function torontoOffset(instant: Date): string {
  const name =
    new Intl.DateTimeFormat("en-US", {
      timeZone: TORONTO,
      timeZoneName: "shortOffset",
      hour: "2-digit",
    })
      .formatToParts(instant)
      .find((part) => part.type === "timeZoneName")?.value ?? "GMT-5"
  const match = name.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/)
  if (!match) return "-05:00"
  return `${match[1]}${match[2].padStart(2, "0")}:${(match[3] ?? "00").padStart(2, "0")}`
}

/** `value` is `YYYY-MM-DDTHH:mm` on the clock in Shakespeare (Eastern Time). */
export function torontoLocalToIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null
  const rough = new Date(`${value}:00Z`)
  if (Number.isNaN(rough.getTime())) return null
  const firstOffset = torontoOffset(rough)
  const first = new Date(`${value}:00${firstOffset}`)
  if (Number.isNaN(first.getTime())) return null
  const offset = torontoOffset(first)
  const finalDate = new Date(`${value}:00${offset}`)
  if (Number.isNaN(finalDate.getTime())) return null
  return `${value}:00${offset}`
}

export function itemsSummary(
  items: { quantity: number; productName: string }[],
): string {
  return items.map((item) => `${item.quantity} × ${item.productName}`).join(", ")
}

export function paymentLabel(method: "cash" | "etransfer" | null): string {
  if (method === "cash") return "Cash"
  if (method === "etransfer") return "E-transfer"
  return "Unpaid"
}
