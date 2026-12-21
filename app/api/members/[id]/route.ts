import { requireAdmin } from "@/lib/auth"
import { deleteMember, updateMember } from "@/lib/db"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { parseMemberBody } from "@/lib/validate"

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const { id } = await context.params
    const body = await request.json().catch(() => null)
    const patch = parseMemberBody(body, true)
    return json({ member: await updateMember(id, patch) })
  } catch (error) {
    return fail(error)
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const { id } = await context.params
    await deleteMember(id)
    return new Response(null, { status: 204 })
  } catch (error) {
    return fail(error)
  }
}
