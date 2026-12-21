import { clearSession } from "@/lib/auth"
import { assertBrowserWrite, fail, json } from "@/lib/http"

export async function POST(request: Request) {
  try {
    assertBrowserWrite(request)
    await clearSession()
    return json({ ok: true })
  } catch (error) {
    return fail(error)
  }
}
