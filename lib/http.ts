import { FieldError, HttpError } from "@/lib/http-error"

export function assertBrowserWrite(request: Request) {
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin" && site !== "none") {
    throw new HttpError(403, "That request was blocked.")
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  })
}

export function fail(error: unknown) {
  if (error instanceof FieldError) return json({ error: error.message }, 400)
  if (error instanceof HttpError) return json({ error: error.message }, error.status)
  console.error(error)
  return json({ error: "Something went wrong. Please try again." }, 500)
}
