import { requireAdmin } from "@/lib/auth"
import { getOutbox } from "@/lib/db"
import { fail, json } from "@/lib/http"
import { HttpError } from "@/lib/http-error"

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await context.params
    const message = await getOutbox(id)
    if (!message) throw new HttpError(404, "That message is not saved.")
    return json({ message })
  } catch (error) {
    return fail(error)
  }
}
