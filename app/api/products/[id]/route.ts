import { requireAdmin } from "@/lib/auth"
import { deleteProduct, updateProduct } from "@/lib/db"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { parseProductBody } from "@/lib/validate"

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const { id } = await context.params
    const body = await request.json().catch(() => null)
    const patch = parseProductBody(body, true)
    return json({ product: await updateProduct(id, patch) })
  } catch (error) {
    return fail(error)
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const { id } = await context.params
    await deleteProduct(id)
    return new Response(null, { status: 204 })
  } catch (error) {
    return fail(error)
  }
}
