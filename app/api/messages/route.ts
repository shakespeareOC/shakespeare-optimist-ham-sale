import { requireAdmin } from "@/lib/auth"
import { listOutbox } from "@/lib/db"
import { emailMode } from "@/lib/email"
import { fail, json } from "@/lib/http"

export async function GET() {
  try {
    await requireAdmin()
    const messages = await listOutbox()
    return json({
      emailMode: emailMode(),
      messages: messages.map((message) => ({
        id: message.id,
        toAddress: message.toAddress,
        subject: message.subject,
        createdAt: message.createdAt,
      })),
    })
  } catch (error) {
    return fail(error)
  }
}
