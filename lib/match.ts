import type { Order } from "@/lib/types"

export function normalizeWords(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function memoHasOrderNumber(memo: string, orderNumber: number) {
  const text = normalizeWords(memo)
  return (
    text.includes(`order ${orderNumber}`) ||
    text.includes(`ham ${orderNumber}`) ||
    new RegExp(`(^|\\s)#?${orderNumber}(\\s|$)`).test(text)
  )
}

function nameAligns(customer: string, sender: string, memo: string) {
  const person = normalizeWords(customer)
  const from = normalizeWords(sender)
  const note = normalizeWords(memo)
  if (person.length < 3) return false
  if (from === person || from.includes(person) || person.includes(from)) return true
  if (note.includes(person)) return true
  const parts = person.split(" ")
  const first = parts[0] ?? ""
  const last = parts[parts.length - 1] ?? ""
  const haystack = `${from} ${note}`
  if (first.length >= 3 && last.length >= 3 && haystack.includes(first) && haystack.includes(last)) return true
  if (last.length >= 4 && haystack.includes(last) && note.includes("ham")) return true
  return false
}

export function choosePaymentMatch(
  payment: { senderName: string; memo: string; amountCents: number },
  orders: Order[],
): { orderId: string } | { reason: string } {
  const open = orders.filter(
    (order) =>
      order.approvalStatus !== "declined" &&
      !order.paid &&
      order.paymentChoice === "etransfer" &&
      order.totalCents === payment.amountCents,
  )
  const byNumber = open.filter((order) => memoHasOrderNumber(payment.memo, order.orderNumber))
  if (byNumber.length === 1) return { orderId: byNumber[0].id }
  const byName = open.filter((order) => nameAligns(order.customerName, payment.senderName, payment.memo))
  if (byName.length === 1) return { orderId: byName[0].id }
  if (byName.length > 1 || byNumber.length > 1) {
    return { reason: "More than one order fits this e-transfer." }
  }
  return { reason: "No order fits this name and amount." }
}
