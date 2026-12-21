import { requireAdmin } from "@/lib/auth"
import { createMember, listMembers } from "@/lib/db"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { parseMemberBody } from "@/lib/validate"

export async function GET() {
  try {
    await requireAdmin()
    return json({ members: await listMembers() })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: Request) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const body = await request.json().catch(() => null)
    const input = parseMemberBody(body, false)
    return json(
      { member: await createMember({ name: input.name!, email: input.email ?? null, active: input.active ?? true }) },
      201,
    )
  } catch (error) {
    return fail(error)
  }
}
