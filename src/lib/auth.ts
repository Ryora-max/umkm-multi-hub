// src/lib/auth.ts
// Autentikasi penjual & pembeli: hash password (PBKDF2) + session cookie bertanda tangan HMAC.
// Setiap verifikasi sesi dicek ulang ke database (user masih aktif dan masih anggota
// toko tsb.) sehingga jebakan peran atau pengelola yang dihapus langsung berlaku.
import crypto from "node:crypto"

const SESSION_COOKIE = "toko_session"
const BUYER_SESSION_COOKIE = "toko_buyer_session"
const SESSION_MAX_AGE = 60 * 60 * 24 * 30 // 30 hari (detik)
const PBKDF2_ITERATIONS = 120_000

export type SessionRole = "OWNER" | "MANAGER" | "BUYER"

export type AdminSession = {
  userId: string
  storeId: string
  role: "OWNER" | "MANAGER"
  email: string
  name: string | null
}

export type BuyerSession = {
  userId: string
  role: "BUYER"
  email: string
  name: string | null
}

// Sesi penjual/admin. Pembeli memakai tipe & cookie terpisah (BuyerSession).
export type Session = AdminSession

type SessionPayload = {
  userId: string
  storeId?: string // undefined for BUYER
  role: SessionRole
  exp: number // unix detik
}

function getSecret(): string {
  const secret = process.env.SESSION_SECRET
  if (secret && secret.length >= 16) return secret
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET minimal 16 karakter wajib diisi di produksi")
  }
  return "dev-only-insecure-session-secret"
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex")
  const hash = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 64, "sha256").toString("hex")
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${hash}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const [algo, iterations, salt, hash] = stored.split("$")
  if (algo !== "pbkdf2" || !iterations || !salt || !hash) return false
  const expected = crypto.pbkdf2Sync(password, salt, Number(iterations), 64, "sha256")
  const actual = Buffer.from(hash, "hex")
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url")
}

export function encodeSession(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url")
  return `${body}.${sign(body)}`
}

export function decodeSession(token: string | undefined): SessionPayload | null {
  if (!token) return null
  const [body, signature] = token.split(".")
  if (!body || !signature) return null
  const expected = Buffer.from(sign(body))
  const actual = Buffer.from(signature)
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload
    if (!payload.userId || !payload.exp) return null
    if (payload.role !== "BUYER" && !payload.storeId) return null
    if (payload.exp * 1000 < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function hasValidSessionCookie(token: string | undefined): boolean {
  return decodeSession(token) !== null
}

export async function getSession(): Promise<Session | null> {
  const { cookies } = await import("next/headers")
  const { connection } = await import("next/server")
  const { prisma } = await import("./prisma")
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  await connection()
  const payload = decodeSession(token)
  if (!payload || payload.role === "BUYER") return null

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true, name: true },
  })
  if (!user) return null

  const store = await prisma.store.findFirst({
    where: { id: payload.storeId!, OR: [{ ownerId: user.id }, { managerId: user.id }] },
    select: { id: true, ownerId: true },
  })
  if (!store) return null

  return {
    userId: user.id,
    storeId: store.id,
    role: store.ownerId === user.id ? "OWNER" : "MANAGER",
    email: user.email,
    name: user.name,
  }
}

export async function getBuyerSession(): Promise<BuyerSession | null> {
  const { cookies } = await import("next/headers")
  const { connection } = await import("next/server")
  const { prisma } = await import("./prisma")
  const token = (await cookies()).get(BUYER_SESSION_COOKIE)?.value
  await connection()
  const payload = decodeSession(token)
  if (!payload || payload.role !== "BUYER") return null

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true, name: true },
  })
  if (!user) return null

  return { userId: user.id, role: "BUYER", email: user.email, name: user.name }
}

export async function createAdminSession(userId: string, storeId: string, role: "OWNER" | "MANAGER"): Promise<void> {
  const { cookies } = await import("next/headers")
  const token = encodeSession({ userId, storeId, role, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE })
  ;(await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  })
}

export async function createBuyerSession(userId: string): Promise<void> {
  const { cookies } = await import("next/headers")
  const token = encodeSession({ userId, role: "BUYER", exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE })
  ;(await cookies()).set(BUYER_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  })
}

export async function destroySession(): Promise<void> {
  const { cookies } = await import("next/headers")
  ;(await cookies()).set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  })
  ;(await cookies()).set(BUYER_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  })
}
