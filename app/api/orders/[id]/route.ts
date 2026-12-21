import { requireAdmin } from "@/lib/auth"
import { notifyOrderUpdated } from "@/lib/approval-webhook"
import { deleteOrder, getOrder, updateOrder } from "@/lib/db"
import { HttpError } from "@/lib/http-error"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { parseOrderPatch } from "@/lib/validate"

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await context.params
    const order = await getOrder(id)
    if (!order) throw new HttpError(404, "That order is no longer on the list.")
    return json({ order })
  } catch (error) {
    return fail(error)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const { id } = await context.params
    const body = await request.json().catch(() => null)
    const patch = parseOrderPatch(body)
    const before = await getOrder(id)
    if (!before) throw new HttpError(404, "That order is no longer on the list.")
    const order = await updateOrder(id, patch)
    await notifyOrderUpdated(before, order)
    return json({ order })
  } catch (error) {
    return fail(error)
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const { id } = await context.params
    await deleteOrder(id)
    return new Response(null, { status: 204 })
  } catch (error) {
    return fail(error)
  }
}
