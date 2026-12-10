// src/lib/auth.actions.ts
// Server Actions pendaftaran, login, dan logout penjual & pembeli.
"use server"

import { redirect } from "next/navigation"
import { createAdminSession, createBuyerSession, destroySession, hashPassword, verifyPassword } from "./auth"
import { prisma } from "./prisma"
import { isValidSlug, isValidWhatsApp, normalizeSlug } from "./store"
import { getClientIp, rateLimit } from "./rate-limit"

export type AuthState = { error?: string } | undefined

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

async function uniqueSlug(base: string): Promise<string> {
  const root = normalizeSlug(base) || "toko"
  let slug = root
  let counter = 0
  while (await prisma.store.findUnique({ where: { slug }, select: { id: true } })) {
    counter += 1
    slug = `${root}-${counter}`
  }
  return slug
}

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const ip = await getClientIp()
  const rl = rateLimit(`register:${ip}`, 5, 300_000)
  if (!rl.ok) return { error: `Terlalu banyak pendaftaran. Coba lagi ${rl.retryAfter} detik.` }

  const name = String(formData.get("name") ?? "").trim()
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")
  const storeName = String(formData.get("storeName") ?? "").trim()
  const whatsapp = String(formData.get("whatsapp") ?? "").trim()

  if (!EMAIL_PATTERN.test(email)) return { error: "Email tidak valid." }
  if (password.length < 8) return { error: "Password minimal 8 karakter." }
  if (storeName.length < 2 || storeName.length > 80) return { error: "Nama toko 2-80 karakter." }
  if (!isValidWhatsApp(whatsapp)) return { error: "Nomor WhatsApp tidak valid (8-15 digit)." }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (existing) return { error: "Email sudah terdaftar. Silakan masuk." }

  const slug = await uniqueSlug(storeName)
  if (!isValidSlug(slug)) return { error: "Nama toko tidak dapat dijadikan slug URL. Gunakan huruf/angka." }

  const user = await prisma.user.create({
    data: {
      email,
      name: name || null,
      passwordHash: hashPassword(password),
      ownedStores: { create: { name: storeName, slug, sellerWhatsApp: whatsapp } },
    },
    select: { id: true, ownedStores: { select: { id: true }, take: 1 } },
  })

  const storeId = user.ownedStores[0]?.id
  if (!storeId) return { error: "Gagal membuat toko. Coba lagi." }

  await createAdminSession(user.id, storeId, "OWNER")
  redirect("/dashboard/admin/pengaturan")
}

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const ip = await getClientIp()
  const rl = rateLimit(`login:${ip}`, 10, 60_000)
  if (!rl.ok) return { error: `Terlalu banyak percobaan login. Coba lagi ${rl.retryAfter} detik.` }

  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")
  if (!email || !password) return { error: "Email dan password wajib diisi." }

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      passwordHash: true,
      ownedStores: { select: { id: true }, take: 1 },
      managedStores: { select: { id: true }, take: 1 },
    },
  })
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: "Email atau password salah." }
  }

  const ownedStoreId = user.ownedStores[0]?.id
  const managedStoreId = user.managedStores[0]?.id
  const storeId = ownedStoreId ?? managedStoreId
  if (!storeId) return { error: "Akun ini belum terhubung ke toko mana pun." }

  await createAdminSession(user.id, storeId, ownedStoreId ? "OWNER" : "MANAGER")
  redirect("/dashboard/admin")
}

export async function registerBuyerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const ip = await getClientIp()
  const rl = rateLimit(`register:${ip}`, 5, 300_000)
  if (!rl.ok) return { error: `Terlalu banyak pendaftaran. Coba lagi ${rl.retryAfter} detik.` }

  const name = String(formData.get("name") ?? "").trim()
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")

  if (!EMAIL_PATTERN.test(email)) return { error: "Email tidak valid." }
  if (password.length < 8) return { error: "Password minimal 8 karakter." }
  if (name.length < 2) return { error: "Nama minimal 2 karakter." }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (existing) return { error: "Email sudah terdaftar. Silakan masuk." }

  const user = await prisma.user.create({
    data: { email, name, passwordHash: hashPassword(password), role: "BUYER" },
    select: { id: true },
  })

  await createBuyerSession(user.id)
  redirect("/dashboard/pembeli")
}

export async function loginBuyerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const ip = await getClientIp()
  const rl = rateLimit(`login:${ip}`, 10, 60_000)
  if (!rl.ok) return { error: `Terlalu banyak percobaan login. Coba lagi ${rl.retryAfter} detik.` }

  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")
  if (!email || !password) return { error: "Email dan password wajib diisi." }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, role: true },
  })
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: "Email atau password salah." }
  }

  // Admin/owner yang mencoba masuk sebagai pembeli dialihkan ke dashboard admin.
  if (user.role !== "BUYER") {
    return { error: "Akun ini adalah akun penjual. Masuk via halaman admin." }
  }

  await createBuyerSession(user.id)
  redirect("/dashboard/pembeli")
}

export async function logoutAction(): Promise<void> {
  await destroySession()
  redirect("/login")
}

export async function logoutBuyerAction(): Promise<void> {
  await destroySession()
  redirect("/dashboard/pembeli/login")
}

