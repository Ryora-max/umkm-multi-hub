// src/lib/settings.actions.ts
// Server Actions pengaturan toko. Semua mutasi dibatasi pada session.storeId,
// dan rekening bank, QRIS, pengelola bersama, serta sakelar HPP dikunci khusus OWNER.
"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "./prisma"
import { formatIDR } from "./format"
import { getSession, hashPassword } from "./auth"
import { isValidSlug, isValidWhatsApp, normalizeSlug } from "./store"
import { deleteQrisFile, saveQrisFile } from "./upload"

export type ActionResult = { error?: string; success?: string } | undefined

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export async function updateStoreProfileAction(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }

  const name = String(formData.get("name") ?? "").trim()
  const rawSlug = String(formData.get("slug") ?? "")
  const slug = normalizeSlug(rawSlug)
  const sellerWhatsApp = String(formData.get("sellerWhatsApp") ?? "").trim()
  const province = String(formData.get("province") ?? "").trim() || null
  const city = String(formData.get("city") ?? "").trim() || null

  if (name.length < 2 || name.length > 80) return { error: "Nama toko harus 2-80 karakter." }
  if (!isValidSlug(slug)) {
    return { error: "Slug URL hanya boleh huruf kecil, angka, dan tanda hubung (3-60 karakter)." }
  }
  if (!isValidWhatsApp(sellerWhatsApp)) {
    return { error: "Nomor WhatsApp tidak valid (8-15 digit)." }
  }
  if (province && province.length > 80) return { error: "Provinsi maksimal 80 karakter." }
  if (city && city.length > 80) return { error: "Kota/Kabupaten maksimal 80 karakter." }

  const conflict = await prisma.store.findFirst({
    where: { slug, NOT: { id: session.storeId } },
    select: { id: true },
  })
  if (conflict) return { error: "Slug URL etalase sudah dipakai toko lain." }

  await prisma.store.update({
    where: { id: session.storeId },
    data: { name, slug, sellerWhatsApp, province, city },
  })

  revalidatePath("/dashboard/admin/pengaturan")
  return { success: "Pengaturan toko berhasil disimpan." }
}

export async function updateBankAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }
  if (session.role !== "OWNER") {
    return { error: "Hanya Pemilik Utama (OWNER) yang dapat mengubah rekening bank." }
  }

  const bankName = String(formData.get("bankName") ?? "").trim()
  const bankAccountNumber = String(formData.get("bankAccountNumber") ?? "").trim()
  const bankAccountName = String(formData.get("bankAccountName") ?? "").trim()

  const filled = bankName || bankAccountNumber || bankAccountName
  if (filled && !(bankName && bankAccountNumber && bankAccountName)) {
    return { error: "Lengkapi nama bank, nomor rekening, dan nama pemilik rekening." }
  }
  if (bankAccountNumber && !/^[\d\s-]{5,30}$/.test(bankAccountNumber)) {
    return { error: "Nomor rekening harus berupa angka (5-30 digit)." }
  }

  const result = await prisma.store.updateMany({
    where: { id: session.storeId, ownerId: session.userId },
    data: {
      bankName: filled ? bankName : null,
      bankAccountNumber: filled ? bankAccountNumber : null,
      bankAccountName: filled ? bankAccountName : null,
    },
  })
  if (result.count !== 1) return { error: "Toko tidak ditemukan atau Anda bukan pemiliknya." }

  revalidatePath("/dashboard/admin/pengaturan")
  return { success: "Rekening bank berhasil disimpan." }
}

export async function uploadQrisAction(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }
  if (session.role !== "OWNER") {
    return { error: "Hanya Pemilik Utama (OWNER) yang dapat mengunggah foto QRIS." }
  }

  const file = formData.get("qrisFile")
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Pilih file gambar QRIS terlebih dahulu." }
  }

  let nextUrl: string
  try {
    nextUrl = await saveQrisFile(file)
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Gagal memvalidasi file QRIS." }
  }

  const existing = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { qrisImageUrl: true },
  })

  try {
    await prisma.store.update({
      where: { id: session.storeId },
      data: { qrisImageUrl: nextUrl },
    })
  } catch {
    await deleteQrisFile(nextUrl)
    return { error: "Gagal menyimpan QRIS ke toko." }
  }

  if (existing?.qrisImageUrl && existing.qrisImageUrl !== nextUrl) {
    await deleteQrisFile(existing.qrisImageUrl)
  }

  revalidatePath("/dashboard/admin/pengaturan")
  return { success: "Foto QRIS statis berhasil diperbarui." }
}

export async function deleteQrisAction(_prev: ActionResult, _formData: FormData): Promise<ActionResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }
  if (session.role !== "OWNER") {
    return { error: "Hanya Pemilik Utama (OWNER) yang dapat menghapus QRIS." }
  }

  const existing = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { qrisImageUrl: true },
  })
  await prisma.store.update({
    where: { id: session.storeId },
    data: { qrisImageUrl: null },
  })
  await deleteQrisFile(existing?.qrisImageUrl)

  revalidatePath("/dashboard/admin/pengaturan")
  return { success: "Foto QRIS statis dihapus." }
}

export async function addManagerAction(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }
  if (session.role !== "OWNER") {
    return { error: "Hanya Pemilik Utama (OWNER) yang dapat mengelola akun pengelola." }
  }

  const name = String(formData.get("managerName") ?? "").trim()
  const email = String(formData.get("managerEmail") ?? "").trim().toLowerCase()
  const password = String(formData.get("managerPassword") ?? "")

  if (!EMAIL_PATTERN.test(email)) return { error: "Email pengelola tidak valid." }
  if (password.length < 8) return { error: "Password pengelola minimal 8 karakter." }

  const store = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { managerId: true },
  })
  if (!store) return { error: "Toko tidak ditemukan." }
  if (store.managerId) return { error: "Toko sudah memiliki 1 akun Pengelola Bersama." }

  const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (existingUser) return { error: "Email sudah terdaftar di sistem." }

  await prisma.$transaction(async (tx) => {
    const manager = await tx.user.create({
      data: {
        email,
        name: name || null,
        passwordHash: hashPassword(password),
        role: "MANAGER",
      },
      select: { id: true },
    })
    await tx.store.update({
      where: { id: session.storeId },
      data: { managerId: manager.id },
    })
  })

  revalidatePath("/dashboard/admin/pengaturan")
  return { success: "Akun Pengelola Bersama berhasil ditambahkan." }
}

export async function removeManagerAction(_prev: ActionResult, _formData: FormData): Promise<ActionResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }
  if (session.role !== "OWNER") {
    return { error: "Hanya Pemilik Utama (OWNER) yang dapat menghapus pengelola." }
  }

  const store = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { managerId: true },
  })
  if (!store?.managerId) return { error: "Tidak ada pengelola terdaftar." }

  const managerId = store.managerId
  await prisma.$transaction(async (tx) => {
    await tx.store.update({ where: { id: session.storeId }, data: { managerId: null } })
    const remainingLinks = await tx.store.count({
      where: { OR: [{ ownerId: managerId }, { managerId }] },
    })
    if (remainingLinks === 0) {
      await tx.user.delete({ where: { id: managerId } })
    }
  })

  revalidatePath("/dashboard/admin/pengaturan")
  return { success: "Akses Pengelola Bersama dicabut." }
}

export async function toggleHideHppAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }
  if (session.role !== "OWNER") {
    return { error: "Hanya Pemilik Utama (OWNER) yang dapat mengubah sakelar privasi HPP." }
  }

  const hideHppFromManager =
    formData.get("hideHppFromManager") === "on" || formData.get("hideHppFromManager") === "true"

  const result = await prisma.store.updateMany({
    where: { id: session.storeId, ownerId: session.userId },
    data: { hideHppFromManager },
  })
  if (result.count !== 1) return { error: "Toko tidak ditemukan atau Anda bukan pemiliknya." }

  revalidatePath("/dashboard/admin/pengaturan")
  return {
    success: hideHppFromManager
      ? "Harga Modal (HPP) & Laba Bersih disembunyikan dari Pengelola."
      : "Pengelola kini dapat melihat Harga Modal (HPP) & Laba Bersih.",
  }
}

export async function updateDailyTargetAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }
  if (session.role !== "OWNER") {
    return { error: "Hanya Pemilik Utama (OWNER) yang dapat mengubah target omzet." }
  }

  const value = String(formData.get("dailyRevenueTarget") ?? "").trim()
  const target = value === "" ? null : Number(value)
  if (target !== null && (!Number.isInteger(target) || target < 0)) {
    return { error: "Target harus bilangan bulat non-negatif." }
  }

  const result = await prisma.store.updateMany({
    where: { id: session.storeId, ownerId: session.userId },
    data: { dailyRevenueTarget: target },
  })
  if (result.count !== 1) return { error: "Toko tidak ditemukan atau Anda bukan pemiliknya." }

  revalidatePath("/dashboard/admin")
  revalidatePath("/dashboard/admin/pengaturan")
  return { success: target === null ? "Target omzet harian dihapus." : `Target omzet harian ${formatIDR(target)}.` }
}
