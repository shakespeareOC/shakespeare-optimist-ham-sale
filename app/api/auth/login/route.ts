import {
  adminPassword,
  assertLoginAllowed,
  clearLoginFailures,
  clientIp,
  establishSession,
  passwordsMatch,
  recordLoginFailure,
} from "@/lib/auth"
import { HttpError } from "@/lib/http-error"
import { assertBrowserWrite, fail, json } from "@/lib/http"

export async function POST(request: Request) {
  try {
    assertBrowserWrite(request)
    const password = await adminPassword()
    if (!password) {
      throw new HttpError(503, "The member desk password is not set on the server yet.")
    }
    const ip = clientIp(request)
    assertLoginAllowed(ip)
    const body = (await request.json().catch(() => null)) as { password?: unknown } | null
    const input = typeof body?.password === "string" ? body.password : ""
    if (input.length === 0 || input.length > 200 || !passwordsMatch(input, password)) {
      recordLoginFailure(ip)
      assertLoginAllowed(ip)
      throw new HttpError(401, "That password is not right.")
    }
    clearLoginFailures(ip)
    await establishSession()
    return json({ ok: true })
  } catch (error) {
    return fail(error)
  }
}
