import "server-only"

import nodemailer from "nodemailer"

import { saveOutbox } from "@/lib/db"
import { formatCad, formatPickupDate, itemsSummary } from "@/lib/format"
import { signDecision } from "@/lib/links"
import type { Order, Settings } from "@/lib/types"

export type EmailMode = "resend" | "smtp" | "outbox"

export function emailMode(): EmailMode {
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) return "resend"
  if (process.env.SMTP_HOST && process.env.EMAIL_FROM) return "smtp"
  return "outbox"
}

export function publicBaseUrl(request?: Request) {
  const configured = process.env.PUBLIC_BASE_URL?.trim()
  if (configured) return configured.replace(/\/$/, "")
  if (request) {
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host")
    const proto = request.headers.get("x-forwarded-proto") || "http"
    if (host) return `${proto}://${host}`
  }
  return "http://127.0.0.1:4721"
}

async function deliver(message: { to: string; subject: string; html: string; text: string }) {
  const from = process.env.EMAIL_FROM?.trim() || "Ham Sale <hamsale@example.com>"
  const mode = emailMode()
  if (mode === "resend") {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: message.to, subject: message.subject, html: message.html, text: message.text }),
    })
    if (!response.ok) {
      const detail = await response.text()
      throw new Error(`Email provider rejected the message (${response.status}). ${detail.slice(0, 180)}`)
    }
    return
  }
  if (mode === "smtp") {
    const port = Number(process.env.SMTP_PORT || 587)
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    })
    await transport.sendMail({
      from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    })
    return
  }
  await saveOutbox(message)
}

function button(href: string, label: string, color: string) {
  return `<a href="${href}" style="display:inline-block;margin:8px 8px 8px 0;padding:18px 28px;background:${color};color:#ffffff;font-size:28px;font-weight:700;text-decoration:none;border-radius:14px;">${label}</a>`
}

export async function approvalLinks(orderId: string, baseUrl: string) {
  const approve = await signDecision(orderId, "approve")
  const decline = await signDecision(orderId, "decline")
  return {
    approveUrl: `${baseUrl}/r/${approve}`,
    declineUrl: `${baseUrl}/r/${decline}`,
  }
}

export async function sendApprovalEmail(input: {
  order: Order
  to: string
  note: string
  baseUrl: string
  approveUrl?: string
  declineUrl?: string
}) {
  const links =
    input.approveUrl && input.declineUrl
      ? { approveUrl: input.approveUrl, declineUrl: input.declineUrl }
      : await approvalLinks(input.order.id, input.baseUrl)
  const approveUrl = links.approveUrl
  const declineUrl = links.declineUrl
  const pay =
    input.order.paymentChoice === "etransfer" ? "They will pay by e-transfer." : "They will pay cash at pickup."
  const subject = `Ham order for ${input.order.customerName}`
  const text = [
    input.note,
    "",
    input.order.customerName,
    input.order.phone,
    input.order.email ?? "",
    `Pickup ${formatPickupDate(input.order.pickupDate)}`,
    itemsSummary(input.order.items),
    `Total ${formatCad(input.order.totalCents)}`,
    pay,
    "",
    `Approve: ${approveUrl}`,
    `Decline: ${declineUrl}`,
  ].join("\n")
  const html = `<div style="font-family:Georgia,serif;background:#f6f1e6;padding:24px;color:#1c1915;">
    <p style="font-size:18px;color:#0b2f6b;margin:0 0 8px;">Shakespeare Optimist Club</p>
    <h1 style="font-size:36px;line-height:1.1;margin:0 0 12px;">Please approve this ham order</h1>
    <p style="font-size:20px;margin:0 0 16px;">${escapeHtml(input.note)}</p>
    <p style="font-size:24px;margin:0;"><strong>${escapeHtml(input.order.customerName)}</strong><br>${escapeHtml(input.order.phone)}<br>${escapeHtml(input.order.email ?? "")}</p>
    <p style="font-size:22px;">Pickup ${escapeHtml(formatPickupDate(input.order.pickupDate))}<br>${escapeHtml(itemsSummary(input.order.items))}<br><strong>Total ${formatCad(input.order.totalCents)}</strong></p>
    <p style="font-size:20px;">${pay}</p>
    ${button(approveUrl, "Approve", "#1f7a4d")}
    ${button(declineUrl, "Decline", "#c8102e")}
  </div>`
  if (!input.to) return
  await deliver({ to: input.to, subject, html, text })
}

export async function sendCustomerDecision(order: Order, approved: boolean) {
  if (!order.email) return
  const subject = approved ? "Your ham order is approved" : "Your ham order was declined"
  const text = approved
    ? `Your ham order is approved. Pick up on ${formatPickupDate(order.pickupDate)} at the Shakespeare Optimist Hall. Total ${formatCad(order.totalCents)}.`
    : "Sorry, the club can't fill your ham order. Call Gary W at 519-272-9140 if you have a question."
  const html = `<div style="font-family:Georgia,serif;background:#f6f1e6;padding:24px;color:#1c1915;">
    <h1 style="font-size:36px;color:#0b2f6b;">${approved ? "Your ham order is approved" : "Your ham order was declined"}</h1>
    <p style="font-size:22px;">${escapeHtml(text)}</p>
  </div>`
  await deliver({ to: order.email, subject, html, text })
}

export async function approverFor(order: Order, settings: Settings, memberEmail: string | null) {
  if (order.memberId && memberEmail) {
    return {
      to: memberEmail,
      note: `This order named ${order.memberName}.`,
    }
  }
  if (order.memberId) {
    return {
      to: settings.adminEmail,
      note: `${order.memberName} was named, but they have no email yet, so this came to the club.`,
    }
  }
  return {
    to: settings.adminEmail,
    note: "This customer does not know a member, so the order came to the club.",
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}
