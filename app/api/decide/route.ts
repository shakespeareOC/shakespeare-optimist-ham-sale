import { notifyOrderUpdated } from "@/lib/approval-webhook"
import { decideOrder, getOrder, getSettings } from "@/lib/db"
import { sendCustomerDecision } from "@/lib/email"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { readDecisionToken } from "@/lib/links"
import { formatCad, formatPickupDate, itemsSummary } from "@/lib/format"

export async function POST(request: Request) {
  try {
    assertBrowserWrite(request)
    const body = (await request.json().catch(() => null)) as { token?: unknown } | null
    const token = typeof body?.token === "string" ? body.token : ""
    const decision = await readDecisionToken(token)
    if (!decision) return json({ error: "This link is old or not valid. Call Gary W at 519-272-9140." }, 400)
    const before = await getOrder(decision.orderId)
    if (!before) return json({ error: "That order is no longer on the list." }, 404)
    const order = await decideOrder(decision.orderId, decision.action)
    await notifyOrderUpdated(before, order)
    const settings = await getSettings()
    if (before.approvalStatus === "pending" && settings.notifyCustomer) {
      try {
        await sendCustomerDecision(order, order.approvalStatus === "approved")
      } catch (error) {
        console.error(error)
      }
    }
    return json({
      approvalStatus: order.approvalStatus,
      customerName: order.customerName,
      pickupDate: formatPickupDate(order.pickupDate),
      summary: itemsSummary(order.items),
      total: formatCad(order.totalCents),
      alreadyDecided: before.approvalStatus !== "pending",
    })
  } catch (error) {
    return fail(error)
  }
}
