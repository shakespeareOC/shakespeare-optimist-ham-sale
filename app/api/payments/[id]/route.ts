import { requireAdmin } from "@/lib/auth"
import { notifyOrderUpdated } from "@/lib/approval-webhook"
import { attachPayment, getOrder } from "@/lib/db"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { FieldError } from "@/lib/http-error"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const { id } = await context.params
    const body = (await request.json().catch(() => null)) as { orderId?: unknown } | null
    if (!body || typeof body.orderId !== "string") throw new FieldError("Choose an order.")
    const before = await getOrder(body.orderId)
    const payment = await attachPayment(id, body.orderId)
    const after = await getOrder(body.orderId)
    if (before && after) await notifyOrderUpdated(before, after)
    return json({ payment })
  } catch (error) {
    return fail(error)
  }
}
