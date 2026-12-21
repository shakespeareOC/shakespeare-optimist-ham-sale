import { requireAdmin } from "@/lib/auth"
import { createProduct, listProducts } from "@/lib/db"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { parseProductBody } from "@/lib/validate"

export async function GET() {
  try {
    await requireAdmin()
    return json({ products: await listProducts() })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: Request) {
  try {
    assertBrowserWrite(request)
    await requireAdmin()
    const body = await request.json().catch(() => null)
    const input = parseProductBody(body, false)
    return json(
      {
        product: await createProduct({
          name: input.name!,
          description: input.description ?? "",
          priceCents: input.priceCents!,
          active: input.active ?? true,
        }),
      },
      201,
    )
  } catch (error) {
    return fail(error)
  }
}
