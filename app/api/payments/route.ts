import { passwordsMatch } from "@/lib/auth"
import { requireAdmin } from "@/lib/auth"
import { notifyOrderUpdated } from "@/lib/approval-webhook"
import { getOrder, insertPayment, listOrders, listPayments, markOrderPaid } from "@/lib/db"
import { HttpError } from "@/lib/http-error"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { choosePaymentMatch } from "@/lib/match"
import { dollarsToCents } from "@/lib/validate"
import { FieldError } from "@/lib/http-error"

function requirePaymentKey(request: Request) {
  const key = process.env.PAYMENTS_API_KEY?.trim() ?? ""
  if (!key) throw new HttpError(503, "PAYMENTS_API_KEY is not set on the server.")
  const header = request.headers.get("authorization") ?? ""
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : ""
  if (!token || token.length > 200 || !passwordsMatch(token, key)) {
    throw new HttpError(401, "That payments key is not right.")
  }
}

export async function GET() {
  try {
    await requireAdmin()
    const payments = await listPayments()
    return json({ payments: payments.filter((payment) => !payment.orderId) })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: Request) {
  try {
    assertBrowserWrite(request)
    requirePaymentKey(request)
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) throw new FieldError("That payment could not be read.")
    const senderName = typeof body.senderName === "string" ? body.senderName.trim() : ""
    const memo = typeof body.memo === "string" ? body.memo.trim().slice(0, 200) : ""
    const paidOn = typeof body.date === "string" ? body.date.slice(0, 10) : ""
    if (senderName.length < 2) throw new FieldError("Enter the sender name.")
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn)) throw new FieldError("Enter the payment date as YYYY-MM-DD.")
    const amountCents =
      typeof body.amountCents === "number"
        ? dollarsToCents((body.amountCents / 100).toFixed(2))
        : dollarsToCents(body.amount)
    const orders = (await listOrders({})).orders
    const match = choosePaymentMatch({ senderName, memo, amountCents }, orders)
    const orderId = "orderId" in match ? match.orderId : null
    if (orderId) {
      const before = await getOrder(orderId)
      const paid = await markOrderPaid(orderId)
      if (before) await notifyOrderUpdated(before, paid)
    }
    const paymentId = await insertPayment({
      senderName,
      amountCents,
      memo,
      paidOn,
      orderId,
      matchNote: "orderId" in match ? "Matched automatically." : match.reason,
    })
    const order = orderId ? orders.find((item) => item.id === orderId) : undefined
    return json({
      paymentId,
      matched: Boolean(orderId),
      orderId,
      orderNumber: order?.orderNumber ?? null,
      reason: "orderId" in match ? null : match.reason,
    })
  } catch (error) {
    return fail(error)
  }
}
