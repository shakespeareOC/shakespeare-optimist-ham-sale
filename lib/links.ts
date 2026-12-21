import "server-only"

import { createHmac, timingSafeEqual } from "crypto"

import { adminPassword } from "@/lib/auth"

const FOURTEEN_DAYS = 14 * 24 * 60 * 60 * 1000

export async function signDecision(orderId: string, action: "approve" | "decline") {
  const secret = await adminPassword()
  const exp = Date.now() + FOURTEEN_DAYS
  const body = `${orderId}.${action}.${exp}`
  const signature = createHmac("sha256", secret || "unset").update(body).digest("base64url")
  return `${Buffer.from(body).toString("base64url")}.${signature}`
}

export async function readDecisionToken(token: string): Promise<{
  orderId: string
  action: "approve" | "decline"
} | null> {
  const secret = await adminPassword()
  if (!secret) return null
  const [encoded, signature] = token.split(".")
  if (!encoded || !signature) return null
  let body = ""
  try {
    body = Buffer.from(encoded, "base64url").toString("utf8")
  } catch {
    return null
  }
  const expected = createHmac("sha256", secret).update(body).digest("base64url")
  const left = Buffer.from(signature)
  const right = Buffer.from(expected)
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null
  const [orderId, action, expText] = body.split(".")
  const exp = Number(expText)
  if (!orderId || (action !== "approve" && action !== "decline") || !Number.isFinite(exp) || exp < Date.now()) {
    return null
  }
  return { orderId, action }
}
