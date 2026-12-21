import { adminPassword, hasSession } from "@/lib/auth"
import { fail, json } from "@/lib/http"

export async function GET() {
  try {
    const configured = Boolean(await adminPassword())
    const ok = configured && (await hasSession())
    return json({ ok, configured }, ok ? 200 : 401)
  } catch (error) {
    return fail(error)
  }
}
