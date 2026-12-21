import { clientIp, hasSession, requireAdmin } from "@/lib/auth"
import { createOrder, getSettings, listMembers, listOrders } from "@/lib/db"
import {
  buildApprovalWebhookPayload,
  deliverApprovalWebhook,
  isGaryApprover,
} from "@/lib/approval-webhook"
import { approvalLinks, approverFor, publicBaseUrl, sendApprovalEmail } from "@/lib/email"
import { assertBrowserWrite, fail, json } from "@/lib/http"
import { HttpError } from "@/lib/http-error"

const orderAttempts = new Map<string, { count: number; reset: number }>()

function assertOrderRate(ip: string) {
  const now = Date.now()
  const row = orderAttempts.get(ip)
  if (row && row.reset > now && row.count >= 20) {
    throw new HttpError(429, "Too many orders from this phone. Wait a few minutes and try again.")
  }
  if (!row || row.reset <= now) orderAttempts.set(ip, { count: 1, reset: now + 10 * 60 * 1000 })
  else row.count += 1
}
import type { OrderQuery } from "@/lib/types"
import { parseOrderWrite } from "@/lib/validate"

export async function GET(request: Request) {
  try {
    await requireAdmin()
    const url = new URL(request.url)
    const query: OrderQuery = {
      q: url.searchParams.get("q")?.slice(0, 80) || undefined,
      pickupDate: url.searchParams.get("pickupDate") || undefined,
      memberId: url.searchParams.get("memberId") || undefined,
      paid: url.searchParams.get("paid") || undefined,
      pickedUp: url.searchParams.get("pickedUp") || undefined,
      approval: url.searchParams.get("approval") || undefined,
      sort: url.searchParams.get("sort") || undefined,
    }
    return json(await listOrders(query))
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: Request) {
  try {
    assertBrowserWrite(request)
    const session = await hasSession()
    if (!session) assertOrderRate(clientIp(request))
    const body = await request.json().catch(() => null)
    const settings = await getSettings()
    const input = parseOrderWrite(body, settings.pickupDates)
    const order = await createOrder(input, { source: session ? "desk" : "public" })
    const members = await listMembers()
    const member = members.find((item) => item.id === order.memberId)
    const approver = await approverFor(order, settings, member?.email ?? null)
    const baseUrl = publicBaseUrl(request)
    const links = await approvalLinks(order.id, baseUrl)
    if (!isGaryApprover(order.memberName)) {
      try {
        await sendApprovalEmail({
          order,
          to: approver.to,
          note: approver.note,
          baseUrl,
          approveUrl: links.approveUrl,
          declineUrl: links.declineUrl,
        })
      } catch (error) {
        console.error(error)
      }
    }
    try {
      await deliverApprovalWebhook(
        buildApprovalWebhookPayload({
          order,
          recipientEmail: approver.to,
          approverName: order.memberName ?? settings.clubName,
          approveUrl: links.approveUrl,
          declineUrl: links.declineUrl,
        }),
      )
    } catch (error) {
      console.error(error)
    }
    return json({ order }, 201)
  } catch (error) {
    return fail(error)
  }
}
