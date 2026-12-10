// src/lib/invoice.actions.ts
// Server Actions untuk checkout pembeli anonim. Semua hitungan ulang dilakukan
// langsung dari database; nominal dari klien diabaikan sepenuhnya.
"use server"

import { revalidatePath } from "next/cache"
import { Prisma, InvoiceStatus, InvoiceItemStatus, PaymentMethod } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { savePaymentProofFile, deletePaymentProofFile } from "@/lib/upload"
import { getBuyerSession } from "@/lib/auth"
import { getClientIp, rateLimit } from "@/lib/rate-limit"
import crypto from "node:crypto"

export type InvoiceResult = { error?: string; token?: string; code?: string } | undefined

const EXPIRY_HOURS = 2
const MAX_UNPAID_PER_WA = 2

function generateInvoiceCode(): string {
  return `INV${Math.floor(100000 + Math.random() * 900000)}`
}

function generateTrackingToken(): string {
  return crypto.randomBytes(24).toString("hex")
}

function generatePaymentCode(): string {
  return Math.floor(100 + Math.random() * 900).toString().padStart(3, "0")
}

export async function expireInvoicesForStore(storeId: string): Promise<void> {
  await prisma.invoice.updateMany({
    where: {
      storeId,
      status: InvoiceStatus.UNPAID,
      expiresAt: { lt: new Date() },
    },
    data: { status: InvoiceStatus.EXPIRED },
  })
}

export async function createInvoiceAction(_prev: InvoiceResult, formData: FormData): Promise<InvoiceResult> {
  const ip = await getClientIp()
  const rl = rateLimit(`checkout:${ip}`, 15, 300_000)
  if (!rl.ok) return { error: `Terlalu banyak checkout. Coba lagi ${rl.retryAfter} detik.` }

  const storeSlug = String(formData.get("storeSlug") ?? "")
  const buyerName = String(formData.get("buyerName") ?? "").trim()
  const buyerSession = await getBuyerSession()
  const buyerWhatsApp = String(formData.get("buyerWhatsApp") ?? "").trim()
  const buyerAddress = String(formData.get("buyerAddress") ?? "").trim()
  const paymentMethod = String(formData.get("paymentMethod") ?? "")
  const agreeRefund = formData.get("agreeRefund") === "on"
  const cartJson = String(formData.get("cart") ?? "[]")

  if (!agreeRefund) {
    return { error: "Anda harus menyetujui ketentuan pesanan satu arah (tidak dapat dibatalkan/refund)." }
  }
  if (!buyerName || buyerName.length < 2) return { error: "Nama pembeli minimal 2 karakter." }
  if (!/^\+?\d{8,15}$/.test(buyerWhatsApp.replace(/[\s-]/g, ""))) {
    return { error: "Nomor WhatsApp tidak valid (8-15 digit)." }
  }
  if (!["BANK_TRANSFER", "QRIS_STATIC"].includes(paymentMethod)) {
    return { error: "Metode pembayaran tidak valid." }
  }

  let cart: { productId: string; quantity: number }[]
  try {
    cart = JSON.parse(cartJson)
  } catch {
    return { error: "Keranjang belanja tidak valid." }
  }
  if (!Array.isArray(cart) || cart.length === 0) return { error: "Keranjang belanja kosong." }

  const store = await prisma.store.findUnique({
    where: { slug: storeSlug },
    select: { id: true, name: true },
  })
  if (!store) return { error: "Toko tidak ditemukan." }

  // Pengecekan kedaluwarsa otomatis (lazy expiry) setiap checkout dibuka.
  await expireInvoicesForStore(store.id)

  // Maksimal 2 invoice UNPAID per nomor WhatsApp.
  const unpaidCount = await prisma.invoice.count({
    where: { storeId: store.id, buyerWhatsApp, status: InvoiceStatus.UNPAID },
  })
  if (unpaidCount >= MAX_UNPAID_PER_WA) {
    return {
      error: "Anda masih memiliki 2 pesanan menunggu pembayaran. Selesaikan atau tunggu kedaluwarsa sebelum memesan lagi.",
    }
  }

  // Hitung ulang SEMUA harga langsung dari database (abaikan nominal dari klien).
  const productIds = [...new Set(cart.map((item) => item.productId))]
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, storeId: store.id, isActive: true },
    select: { id: true, name: true, sellPrice: true, costPrice: true, stock: true, stockMode: true },
  })
  if (products.length !== productIds.length) return { error: "Beberapa produk tidak ditemukan atau tidak aktif." }

  const items: {
    productId: string
    productName: string
    quantity: number
    unitPrice: number
    unitCost: number
    subtotal: number
    itemStatus: InvoiceItemStatus
  }[] = []
  let subtotal = 0

  for (const product of products) {
    const cartItem = cart.find((c) => c.productId === product.id)
    const quantity = cartItem?.quantity ?? 0
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { error: `Kuantitas produk ${product.name} tidak valid.` }
    }

    let itemStatus: InvoiceItemStatus = "READY"
    if (product.stockMode === "FULL_PO") {
      itemStatus = "PO"
    } else if (product.stockMode === "AUTO_PO") {
      itemStatus = product.stock >= quantity ? "READY" : "PO"
    } else if (product.stockMode === "READY_STRICT") {
      if (product.stock < quantity) {
        return { error: `Stok ${product.name} tidak mencukupi (tersisa ${product.stock}).` }
      }
    }

    const unitPrice = product.sellPrice
    const itemSubtotal = unitPrice * quantity
    subtotal += itemSubtotal

    items.push({ productId: product.id, productName: product.name, quantity, unitPrice, unitCost: product.costPrice, subtotal: itemSubtotal, itemStatus })
  }

  const paymentCode = generatePaymentCode()
  const total = subtotal + Number(paymentCode)
  const expiresAt = new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000)

  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const invoice = await prisma.invoice.create({
        data: {
          storeId: store.id,
          code: generateInvoiceCode(),
          trackingToken: generateTrackingToken(),
          buyerName,
          buyerWhatsApp,
          buyerAddress: buyerAddress || null,
          buyerUserId: buyerSession?.userId ?? null,
          notes: null,
          paymentMethod: paymentMethod as PaymentMethod,
          paymentCode,
          subtotal,
          total,
          status: InvoiceStatus.UNPAID,
          expiresAt,
          items: {
            create: items.map((item) => ({
              storeId: store.id,
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              unitCost: item.unitCost, // snapshot HPP untuk perhitungan laba penjual
              subtotal: item.subtotal,
              itemStatus: item.itemStatus,
            })),
          },
        },
        select: { trackingToken: true, code: true },
      })

      revalidatePath(`/toko/${storeSlug}`)
      return { token: invoice.trackingToken, code: invoice.code }
    } catch (err) {
      const isUniqueClash =
        err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
      if (!isUniqueClash || attempt === 3) {
        return { error: "Gagal membuat invoice. Coba lagi." }
      }
    }
  }

  return { error: "Gagal membuat invoice. Coba lagi." }
}

export async function getInvoiceByToken(token: string) {
  return prisma.invoice.findUnique({
    where: { trackingToken: token },
    include: {
      items: {
        select: { id: true, productName: true, quantity: true, unitPrice: true, itemStatus: true },
      },
      store: {
        select: {
          id: true,
          slug: true,
          name: true,
          sellerWhatsApp: true,
          bankName: true,
          bankAccountNumber: true,
          bankAccountName: true,
          qrisImageUrl: true,
        },
      },
    },
  })
}

export async function findInvoiceByCodeAndWhatsApp(code: string, whatsAppLast4: string) {
  const cleanCode = code.trim().toUpperCase()
  const cleanLast4 = whatsAppLast4.replace(/\D/g, "")
  if (!cleanCode || cleanLast4.length !== 4) return null

  const invoice = await prisma.invoice.findUnique({
    where: { code: cleanCode },
    select: {
      trackingToken: true,
      buyerWhatsApp: true,
    },
  })
  if (!invoice) return null
  const waDigits = invoice.buyerWhatsApp.replace(/\D/g, "")
  return waDigits.endsWith(cleanLast4) ? { trackingToken: invoice.trackingToken } : null
}

export type LookupResult = { error?: string; token?: string } | undefined

export async function lookupInvoiceAction(_prev: LookupResult, formData: FormData): Promise<LookupResult> {
  const code = String(formData.get("code") ?? "").trim().toUpperCase()
  const whatsapp = String(formData.get("whatsapp") ?? "").trim()
  const last4 = whatsapp.replace(/\D/g, "")

  if (!code || last4.length !== 4) {
    return { error: "Masukkan Kode Invoice dan 4 digit terakhir nomor WhatsApp." }
  }

  const match = await findInvoiceByCodeAndWhatsApp(code, last4)
  if (!match) return { error: "Kode invoice atau 4 digit WhatsApp terakhir tidak cocok." }

  return { token: match.trackingToken }
}

// Unggah bukti pembayaran untuk invoice UNPAID (via tracking token).
// Token adalah kredensial rahasia link /order/[token]; penjual memverifikasi manual.
export type ProofResult = { error?: string; success?: string } | undefined

export async function uploadPaymentProofAction(
  _prev: ProofResult,
  formData: FormData
): Promise<ProofResult> {
  const token = String(formData.get("token") ?? "").trim()
  const file = formData.get("proof")

  if (!token) return { error: "Token pesanan tidak ditemukan." }
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih file bukti pembayaran terlebih dahulu." }

  const invoice = await prisma.invoice.findUnique({
    where: { trackingToken: token },
    select: { id: true, status: true, expiresAt: true, paymentProofUrl: true, code: true },
  })
  if (!invoice) return { error: "Pesanan tidak ditemukan." }
  if (invoice.status !== InvoiceStatus.UNPAID) return { error: "Bukti hanya dapat diunggah untuk pesanan yang menunggu pembayaran." }
  if (invoice.expiresAt < new Date()) return { error: "Pesanan sudah kedaluwarsa." }

  try {
    const url = await savePaymentProofFile(file)
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { paymentProofUrl: url },
    })
    if (invoice.paymentProofUrl) {
      await deletePaymentProofFile(invoice.paymentProofUrl)
    }
    revalidatePath(`/order/${token}`)
    return { success: "Bukti pembayaran tersimpan. Penjual akan memverifikasi pesanan Anda." }
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      return { error: "Gagal menyimpan bukti. Coba lagi." }
    }
    return { error: err instanceof Error ? err.message : "Gagal mengunggah bukti pembayaran." }
  }
}
