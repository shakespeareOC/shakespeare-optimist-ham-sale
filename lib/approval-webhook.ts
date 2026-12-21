import { createHmac, timingSafeEqual } from "crypto"

import { formatCad, itemsSummary, paymentLabel } from "./format"
import type { Order } from "./types"

export type ApprovalWebhookPayload = {
  eventType: "order.created"
  futureEventsOptIn: boolean
  skipEmail: boolean
  orderId: string
  recipientEmail: string
  approverName: string
  customerName: string
  customerPhone: string
  customerEmail: string
  items: { name: string; quantity: number; lineTotal: string }[]
  itemsSummary: string
  total: string
  pickupDate: string
  paymentMethod: string
  notes: string
  approveUrl: string
  declineUrl: string
}

export type OrderUpdatedWebhookPayload = {
  eventType: "order.updated"
  orderId: string
  customerName: string
  approvalStatus: "Pending" | "Approved" | "Declined"
  paidStatus: "Unpaid" | "Paid"
  pickedUp: "No" | "Yes"
  notes: string
  updatedAt: string
}

export type HamSaleWebhookPayload = ApprovalWebhookPayload | OrderUpdatedWebhookPayload

export function isGaryApprover(memberName: string | null) {
  return memberName?.trim().toLowerCase() === "gary w"
}

export function buildApprovalWebhookPayload(input: {
  order: Order
  recipientEmail: string
  approverName: string
  approveUrl: string
  declineUrl: string
}): ApprovalWebhookPayload {
  return {
    eventType: "order.created",
    futureEventsOptIn: input.order.notifyEvents,
    skipEmail: isGaryApprover(input.order.memberName),
    orderId: input.order.id,
    recipientEmail: input.recipientEmail,
    approverName: input.approverName,
    customerName: input.order.customerName,
    customerPhone: input.order.phone,
    customerEmail: input.order.email ?? "",
    items: input.order.items.map((item) => ({
      name: item.productName,
      quantity: item.quantity,
      lineTotal: formatCad(item.lineTotalCents),
    })),
    itemsSummary: itemsSummary(input.order.items),
    total: formatCad(input.order.totalCents),
    pickupDate: input.order.pickupDate,
    paymentMethod: paymentLabel(input.order.paymentChoice),
    notes: input.order.notes,
    approveUrl: input.approveUrl,
    declineUrl: input.declineUrl,
  }
}

export function signApprovalWebhook(secret: string, rawBody: string, unixSeconds: number) {
  const signature = createHmac("sha256", secret).update(`${unixSeconds}.${rawBody}`).digest("hex")
  return `t=${unixSeconds},v1=${signature}`
}

export function approvalWebhookSignatureMatches(
  secret: string,
  rawBody: string,
  header: string,
) {
  const parts = Object.fromEntries(
    header.split(",").map((part) => {
      const [key, ...rest] = part.split("=")
      return [key, rest.join("=")]
    }),
  )
  const timestamp = parts.t
  const signature = parts.v1
  if (!timestamp || !signature || !/^\d+$/.test(timestamp)) return false
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex")
  const left = Buffer.from(signature, "hex")
  const right = Buffer.from(expected, "hex")
  return left.length === right.length && timingSafeEqual(left, right)
}

export function orderSheetStatusChanged(before: Order, after: Order) {
  return (
    before.approvalStatus !== after.approvalStatus ||
    before.paid !== after.paid ||
    before.pickedUp !== after.pickedUp
  )
}

export function buildOrderUpdatedPayload(order: Order): OrderUpdatedWebhookPayload {
  const approvalStatus =
    order.approvalStatus === "approved"
      ? "Approved"
      : order.approvalStatus === "declined"
        ? "Declined"
        : "Pending"
  return {
    eventType: "order.updated",
    orderId: order.id,
    customerName: order.customerName,
    approvalStatus,
    paidStatus: order.paid ? "Paid" : "Unpaid",
    pickedUp: order.pickedUp ? "Yes" : "No",
    notes: order.notes,
    updatedAt: order.updatedAt,
  }
}

export async function notifyOrderUpdated(before: Order, after: Order) {
  if (!orderSheetStatusChanged(before, after)) return
  try {
    await deliverApprovalWebhook(buildOrderUpdatedPayload(after))
  } catch (error) {
    console.error(error)
  }
}

export async function deliverApprovalWebhook(payload: HamSaleWebhookPayload) {
  const url = process.env.APPROVAL_WEBHOOK_URL?.trim()
  const secret = process.env.APPROVAL_WEBHOOK_SECRET?.trim()
  if (!url || !secret) return
  const rawBody = JSON.stringify(payload)
  const unixSeconds = Math.floor(Date.now() / 1000)
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-HamSale-Signature": signApprovalWebhook(secret, rawBody, unixSeconds),
    },
    body: rawBody,
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) {
    throw new Error(`Approval webhook rejected the order (${response.status}).`)
  }
}
