import { requireAdmin } from "@/lib/auth"
import { getSettings, updateSettings } from "@/lib/db"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { parseSettingsBody } from "@/lib/validate"

export async function GET() {
  try {
    await requireAdmin()
    return json(await getSettings())
  } catch (error) {
    return fail(error)
  }
}

export async function PUT(request: Request) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const body = await request.json().catch(() => null)
    const input = parseSettingsBody(body)
    return json(await updateSettings(input))
  } catch (error) {
    return fail(error)
  }
}
