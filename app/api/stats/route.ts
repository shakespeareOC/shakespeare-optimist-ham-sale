import { requireAdmin } from "@/lib/auth"
import { getStats } from "@/lib/db"
import { fail, json } from "@/lib/http"

export async function GET() {
  try {
    await requireAdmin()
    return json(await getStats())
  } catch (error) {
    return fail(error)
  }
}
