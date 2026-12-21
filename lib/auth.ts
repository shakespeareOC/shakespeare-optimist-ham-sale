import "server-only"

import { createHmac, timingSafeEqual } from "crypto"
import { cookies } from "next/headers"
import { connection } from "next/server"

import { HttpError } from "@/lib/http-error"

const COOKIE = "soc_session"
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000
const WINDOW_MS = 10 * 60 * 1000
const MAX_TRIES = 8

const attempts = new Map<string, { count: number; reset: number }>()

function cookieSecure() {
  if (process.env.COOKIE_SECURE === "false") return false
  return process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production"
}

export async function adminPassword(): Promise<string> {
  await connection()
  return process.env.ADMIN_PASSWORD?.trim() ?? ""
}

function sign(password: string) {
  const exp = Date.now() + MAX_AGE_MS
  const payload = `v1.${exp}`
  const signature = createHmac("sha256", password).update(payload).digest("base64url")
  return `${payload}.${signature}`
}

function validToken(token: string, password: string) {
  const parts = token.split(".")
  if (parts.length !== 3) return false
  const [version, expText, signature] = parts
  if (version !== "v1") return false
  const exp = Number(expText)
  if (!Number.isFinite(exp) || exp < Date.now()) return false
  const expected = createHmac("sha256", password).update(`${version}.${expText}`).digest("base64url")
  const left = Buffer.from(signature)
  const right = Buffer.from(expected)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

export function passwordsMatch(input: string, expected: string) {
  const left = Buffer.from(input)
  const right = Buffer.from(expected)
  if (left.length !== right.length) {
    timingSafeEqual(right, right)
    return false
  }
  return timingSafeEqual(left, right)
}

export function assertLoginAllowed(ip: string) {
  const now = Date.now()
  const row = attempts.get(ip)
  if (row && row.reset > now && row.count >= MAX_TRIES) {
    throw new HttpError(429, "Too many tries. Wait a few minutes and try again.")
  }
}

export function recordLoginFailure(ip: string) {
  const now = Date.now()
  const row = attempts.get(ip)
  if (!row || row.reset <= now) {
    attempts.set(ip, { count: 1, reset: now + WINDOW_MS })
    return
  }
  row.count += 1
}

export function clearLoginFailures(ip: string) {
  attempts.delete(ip)
}

export async function establishSession() {
  const password = await adminPassword()
  const jar = await cookies()
  jar.set(COOKIE, sign(password), {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: MAX_AGE_MS / 1000,
  })
}

export async function clearSession() {
  const jar = await cookies()
  jar.set(COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 0,
  })
}

export async function hasSession() {
  const password = await adminPassword()
  if (!password) return false
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (!token) return false
  return validToken(token, password)
}

export async function requireAdmin() {
  const password = await adminPassword()
  if (!password) {
    throw new HttpError(503, "The member desk password is not set on the server yet.")
  }
  if (!(await hasSession())) {
    throw new HttpError(401, "Enter the member password.")
  }
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local"
  return "local"
}
