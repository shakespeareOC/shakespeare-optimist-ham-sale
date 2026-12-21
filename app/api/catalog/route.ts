import { getCatalog } from "@/lib/db"
import { fail, json } from "@/lib/http"

export async function GET() {
  try {
    const catalog = await getCatalog(false)
    return json({
      ...catalog,
      settings: { ...catalog.settings, adminEmail: "" },
      members: catalog.members.map((member) => ({ ...member, email: null })),
    })
  } catch (error) {
    return fail(error)
  }
}
