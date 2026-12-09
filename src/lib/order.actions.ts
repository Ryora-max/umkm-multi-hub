// src/lib/order.actions.ts
// Server Action untuk pengelolaan pesanan penjual dan laporan keuangan.
// Semua mutasi diisolasi oleh session.storeId dan dijalankan dalam transaksi agar
// stok fisik dan status invoice selalu konsisten.
"use server"

import { revalidatePath } from "next/cache"
import crypto from "node:crypto"
import {
  InvoiceStatus,
  InvoiceItemStatus,
  PaymentMethod,
  Prisma,
} from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { expireInvoicesForStore } from "@/lib/invoice.actions"
import { getSession } from "@/lib/auth"
import { formatIDR } from "@/lib/format"

export type OrderResult = { error?: string; success?: string } | undefined

export type OrderDto = {
  id: string
  code: string
  trackingToken: string
  buyerName: string
  buyerWhatsApp: string
  buyerAddress: string | null
  paymentMethod: string
  paymentCode: string | null
  paymentProofUrl: string | null
  subtotal: number
  total: number
  status: InvoiceStatus
  paidAt: Date | null
  createdAt: Date
  expiresAt: Date
  items: {
    productName: string
    quantity: number
    unitPrice: number
    itemStatus: InvoiceItemStatus
  }[]
}

export type ReportRange = "day" | "week" | "month"

export type FinancialReport = {
  revenue: number
  cogs: number | null
  stockLoss: number | null
  opex: number
  netProfit: number | null
  hppVisible: boolean
  series: { date: string; revenue: number }[]
}

export type StoreInsights = {
  topProducts: { id: string; name: string; quantity: number; revenue: number }[]
  lowStock: { id: string; name: string; stock: number; stockMode: string; sellPrice: number }[]
  todayRevenue: number
  avgBasket: number
  invoiceCount: number
  pendingUnpaid: { code: string; total: number; expiresAt: Date; buyerName: string; buyerWhatsApp: string; trackingToken: string }[]
}

function parseMoney(value: string): number | null {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n) || value.trim() === "") return null
  return n
}

async function requireSessionStore() {
  const session = await getSession()
  if (!session) throw new Error("Sesi berakhir. Silakan masuk kembali.")
  const store = await prisma.store.findFirst({
    where: {
      id: session.storeId,
      OR: [{ ownerId: session.userId }, { managerId: session.userId }],
    },
    select: { id: true, hideHppFromManager: true },
  })
  if (!store) throw new Error("Toko tidak ditemukan.")
  return { session, store }
}

function generateInvoiceCode(): string {
  return `INV${Math.floor(100000 + Math.random() * 900000)}`
}

function generateTrackingToken(): string {
  return crypto.randomBytes(24).toString("hex")
}

// Fungsi baca di bawah dipanggil dari halaman dashboard, tapi tetap merupakan
// Server Action yang bisa dipanggil klien langsung — kunci ke sesi terverifikasi
// (getSession sudah memvalidasi keanggotaan user ke toko di database).
async function sessionForStore(storeId: string) {
  const session = await getSession()
  return session && session.storeId === storeId ? session : null
}

export async function getOrders(
  storeId: string,
  filter: { status?: InvoiceStatus; search?: string }
): Promise<OrderDto[]> {
  if (!(await sessionForStore(storeId))) return []
  // Lazy expiry: setiap daftar dibuka, invoice UNPAID yang lewat 2 jam jadi EXPIRED.
  await expireInvoicesForStore(storeId)

  const invoices = await prisma.invoice.findMany({
    where: {
      storeId,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.search
        ? {
            OR: [
              { code: { contains: filter.search } },
              { buyerWhatsApp: { contains: filter.search } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        select: {
          productName: true,
          quantity: true,
          unitPrice: true,
          itemStatus: true,
        },
      },
    },
  })

  return invoices.map((inv) => ({
    id: inv.id,
    code: inv.code,
    trackingToken: inv.trackingToken,
    buyerName: inv.buyerName,
    buyerWhatsApp: inv.buyerWhatsApp,
    buyerAddress: inv.buyerAddress,
    paymentMethod: inv.paymentMethod,
    paymentCode: inv.paymentCode,
    paymentProofUrl: inv.paymentProofUrl,
    subtotal: inv.subtotal,
    total: inv.total,
    status: inv.status,
    paidAt: inv.paidAt,
    createdAt: inv.createdAt,
    expiresAt: inv.expiresAt,
    items: inv.items,
  }))
}

export async function confirmInvoicePaidAction(
  _prev: OrderResult,
  formData: FormData
): Promise<OrderResult> {
  const { session } = await requireSessionStore()
  const invoiceId = String(formData.get("invoiceId") ?? "")

  try {
    const invoice = await prisma.$transaction(async (tx) => {
      const current = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          items: {
            select: {
              id: true,
              itemStatus: true,
              quantity: true,
              productId: true,
              product: { select: { id: true, stock: true, stockMode: true } },
            },
          },
        },
      })
      if (!current || current.storeId !== session.storeId) {
        throw new Error("Invoice tidak ditemukan.")
      }
      if (current.status !== InvoiceStatus.UNPAID) {
        throw new Error("Invoice tidak dalam status menunggu bayar.")
      }

      // Potong stok fisik untuk item READY; stok kurang → antrean PO.
      for (const item of current.items) {
        if (item.itemStatus !== InvoiceItemStatus.READY) continue
        const product = item.product
        if (product.stock >= item.quantity) {
          await tx.product.update({
            where: { id: product.id },
            data: { stock: { decrement: item.quantity } },
          })
        } else {
          await tx.invoiceItem.update({
            where: { id: item.id },
            data: { itemStatus: InvoiceItemStatus.PO },
          })
        }
      }

      return tx.invoice.update({
        where: { id: invoiceId },
        data: { status: InvoiceStatus.PAID, paidAt: new Date() },
        select: { code: true },
      })
    })

    revalidatePath("/dashboard/admin/pesanan")
    return { success: `Invoice ${invoice.code} telah lunas.` }
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Gagal mengonfirmasi lunas." }
  }
}

// Selesaikan pesanan: PAID → COMPLETED (barang sudah dikirim/diambil).
export async function completeInvoiceAction(
  _prev: OrderResult,
  formData: FormData
): Promise<OrderResult> {
  const { session } = await requireSessionStore()
  const invoiceId = String(formData.get("invoiceId") ?? "")

  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      select: { id: true, storeId: true, code: true, status: true },
    })
    if (!invoice || invoice.storeId !== session.storeId) {
      throw new Error("Invoice tidak ditemukan.")
    }
    if (invoice.status !== InvoiceStatus.PAID) {
      throw new Error("Hanya invoice lunas yang dapat diselesaikan.")
    }

    const updated = await prisma.invoice.update({
      where: { id: invoiceId },
      data: { status: InvoiceStatus.COMPLETED, completedAt: new Date() },
      select: { code: true },
    })

    revalidatePath("/dashboard/admin/pesanan")
    revalidatePath("/dashboard/admin")
    return { success: `Invoice ${updated.code} selesai.` }
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Gagal menyelesaikan invoice." }
  }
}

// Hitungan badge header: pesanan baru yang menunggu tindakan penjual.
// UNPAID yang belum kedaluwarsa + PAID yang belum COMPLETED.
export async function getOrderBadgeCounts(storeId: string): Promise<{
  unpaid: number
  paid: number
  totalPending: number
}> {
  const session = await getSession()
  if (!session || session.storeId !== storeId) {
    return { unpaid: 0, paid: 0, totalPending: 0 }
  }

  await expireInvoicesForStore(storeId)

  const [unpaid, paid] = await Promise.all([
    prisma.invoice.count({
      where: { storeId, status: InvoiceStatus.UNPAID, expiresAt: { gt: new Date() } },
    }),
    prisma.invoice.count({
      where: { storeId, status: InvoiceStatus.PAID },
    }),
  ])

  return { unpaid, paid, totalPending: unpaid + paid }
}

export async function voidInvoiceAction(_prev: OrderResult, formData: FormData): Promise<OrderResult> {
  const { session } = await requireSessionStore()
  const invoiceId = String(formData.get("invoiceId") ?? "")

  try {
    const invoice = await prisma.$transaction(async (tx) => {
      const current = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          items: {
            select: {
              id: true,
              itemStatus: true,
              quantity: true,
              productId: true,
            },
          },
        },
      })
      if (!current || current.storeId !== session.storeId) {
        throw new Error("Invoice tidak ditemukan.")
      }
      if (current.status !== InvoiceStatus.PAID && current.status !== InvoiceStatus.COMPLETED) {
        throw new Error("Hanya invoice lunas yang dapat di-void.")
      }

      // Kembalikan stok untuk item yang telah terpotong saat konfirmasi lunas,
      // lalu catat ke StockEntry sebagai audit trail restok.
      for (const item of current.items) {
        if (item.itemStatus === InvoiceItemStatus.READY) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          })
          await tx.stockEntry.create({
            data: {
              storeId: current.storeId,
              productId: item.productId,
              quantity: item.quantity,
              note: `Stok kembali dari void invoice ${current.code}`,
            },
          })
        }
      }

      return tx.invoice.update({
        where: { id: invoiceId },
        data: { status: InvoiceStatus.VOID },
        select: { code: true },
      })
    })

    revalidatePath("/dashboard/admin/pesanan")
    return { success: `Invoice ${invoice.code} telah di-void dan stok dikembalikan.` }
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Gagal membatalkan invoice." }
  }
}

export async function createOfflineSaleAction(
  _prev: OrderResult,
  formData: FormData
): Promise<OrderResult> {
  const { session } = await requireSessionStore()
  const buyerName = String(formData.get("buyerName") ?? "").trim()
  const buyerWhatsApp = String(formData.get("buyerWhatsApp") ?? "").trim()
  const notes = String(formData.get("notes") ?? "").trim()
  const itemsJson = String(formData.get("items") ?? "[]")

  if (!buyerName) return { error: "Nama pembeli wajib diisi." }
  if (!/^\+?\d{8,15}$/.test(buyerWhatsApp.replace(/[\s-]/g, ""))) {
    return { error: "Nomor WhatsApp tidak valid (8-15 digit)." }
  }

  let items: { productId: string; quantity: number }[]
  try {
    items = JSON.parse(itemsJson)
  } catch {
    return { error: "Item penjualan tidak valid." }
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { error: "Minimal satu item produk." }
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const productIds = [...new Set(items.map((i) => i.productId))]
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, storeId: session.storeId, isActive: true },
        select: {
          id: true,
          name: true,
          sellPrice: true,
          costPrice: true,
          stock: true,
          stockMode: true,
        },
      })
      if (products.length !== productIds.length) {
        throw new Error("Produk tidak ditemukan atau tidak aktif.")
      }

      // Gabungkan baris duplikat produk yang sama agar tidak hilang diam-diam
      // (@@unique invoiceId+productId membuat find() pertama membuang sisanya).
      const qtyById = new Map<string, number>()
      for (const i of items) {
        if (!Number.isInteger(i.quantity) || i.quantity <= 0) {
          throw new Error("Kuantitas tidak valid.")
        }
        qtyById.set(i.productId, (qtyById.get(i.productId) ?? 0) + i.quantity)
      }

      let subtotal = 0
      const createdItems: Prisma.InvoiceItemUncheckedCreateWithoutInvoiceInput[] = []
      for (const product of products) {
        const quantity = qtyById.get(product.id) ?? 0
        if (!Number.isInteger(quantity) || quantity <= 0) {
          throw new Error(`Kuantitas ${product.name} tidak valid.`)
        }

        let itemStatus: InvoiceItemStatus = "READY"
        if (product.stockMode === "FULL_PO") {
          itemStatus = "PO"
        } else if (product.stockMode === "AUTO_PO") {
          itemStatus = product.stock >= quantity ? "READY" : "PO"
        } else if (product.stockMode === "READY_STRICT" && product.stock < quantity) {
          itemStatus = "PO" // penjualan tunai: stok tidak cukup menjadi antrean PO
        }

        if (itemStatus === InvoiceItemStatus.READY) {
          await tx.product.update({
            where: { id: product.id },
            data: { stock: { decrement: quantity } },
          })
        }

        const unitPrice = product.sellPrice
        subtotal += unitPrice * quantity
        createdItems.push({
          storeId: session.storeId,
          productId: product.id,
          productName: product.name,
          quantity,
          unitPrice,
          unitCost: product.costPrice,
          subtotal: unitPrice * quantity,
          itemStatus,
        })
      }

      let code = ""
      for (let attempt = 0; attempt < 4; attempt += 1) {
        code = `OFF${generateInvoiceCode().slice(3)}`
        const trackingToken = generateTrackingToken()
        try {
          await tx.invoice.create({
            data: {
              storeId: session.storeId,
              code,
              trackingToken,
              buyerName,
              buyerWhatsApp,
              buyerAddress: null,
              notes: notes || null,
              paymentMethod: PaymentMethod.OFFLINE_MANUAL,
              paymentCode: "",
              subtotal,
              total: subtotal,
              status: InvoiceStatus.PAID,
              paidAt: new Date(),
              expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              items: { create: createdItems },
            },
          })
          break
        } catch (err) {
          const isUniqueClash =
            err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
          if (!isUniqueClash || attempt === 3) throw err
        }
      }

      return { code }
    })

    revalidatePath("/dashboard/admin/pesanan")
    revalidatePath("/dashboard/admin")
    return { success: `Penjualan offline ${result.code} tercatat dan lunas.` }
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Gagal mencatat penjualan offline." }
  }
}

export async function createExpenseAction(_prev: OrderResult, formData: FormData): Promise<OrderResult> {
  const { session } = await requireSessionStore()
  const category = String(formData.get("category") ?? "").trim()
  const amount = parseMoney(String(formData.get("amount") ?? ""))
  const note = String(formData.get("note") ?? "").trim()
  const date = String(formData.get("date") ?? "")

  if (!category) return { error: "Kategori pengeluaran wajib diisi." }
  if (amount === null || amount <= 0) return { error: "Nominal pengeluaran harus lebih dari 0." }

  await prisma.expense.create({
    data: {
      storeId: session.storeId,
      category,
      amount,
      note: note || null,
      date: date ? new Date(date) : new Date(),
    },
  })

  revalidatePath("/dashboard/admin")
  return { success: "Pengeluaran tercatat." }
}

export async function getOfflineSaleProducts(storeId: string) {
  if (!(await sessionForStore(storeId))) return []
  return prisma.product.findMany({
    where: { storeId, isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, sellPrice: true, stock: true, stockMode: true },
  })
}

export async function getFinancialReport(storeId: string, range: ReportRange): Promise<FinancialReport> {
  const session0 = await getSession()
  const session = session0 && session0.storeId === storeId ? session0 : null
  if (!session) {
    return { revenue: 0, cogs: null, stockLoss: null, opex: 0, netProfit: null, hppVisible: false, series: [] }
  }
  const store = await prisma.store.findFirst({
    where: {
      id: storeId,
      OR: [{ ownerId: session.userId }, { managerId: session.userId }],
    },
    select: { hideHppFromManager: true },
  })
  const hppVisible = session.role === "OWNER" || !store?.hideHppFromManager

  const now = new Date()
  let start: Date
  if (range === "day") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  } else if (range === "week") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
  } else {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
  }

  const [invoices, adjustments, expenses] = await Promise.all([
    prisma.invoice.findMany({
      where: {
        storeId,
        status: { in: [InvoiceStatus.PAID, InvoiceStatus.COMPLETED] },
        createdAt: { gte: start },
      },
      include: {
        items: { select: { unitCost: true, quantity: true } },
      },
    }),
    prisma.stockAdjustment.findMany({
      where: { storeId, createdAt: { gte: start } },
      select: { totalLoss: true },
    }),
    prisma.expense.findMany({
      where: { storeId, date: { gte: start } },
      select: { amount: true },
    }),
  ])

  const revenue = invoices.reduce((sum, inv) => sum + inv.total, 0)
  const cogs = invoices.reduce(
    (sum, inv) => sum + inv.items.reduce((iSum, item) => iSum + item.unitCost * item.quantity, 0),
    0
  )
  const stockLoss = adjustments.reduce((sum, adj) => sum + adj.totalLoss, 0)
  const opex = expenses.reduce((sum, exp) => sum + exp.amount, 0)
  const netProfit = hppVisible ? revenue - cogs - stockLoss - opex : null

  const bucketMs = range === "day" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000
  const bucketCount = range === "day" ? 24 : range === "week" ? 7 : 30
  const series = Array.from({ length: bucketCount }, (_, i) => {
    const from = new Date(start.getTime() + i * bucketMs)
    const to = new Date(from.getTime() + bucketMs)
    const label =
      range === "day"
        ? `${String(from.getHours()).padStart(2, "0")}:00`
        : `${String(from.getDate()).padStart(2, "0")}/${String(from.getMonth() + 1).padStart(2, "0")}`
    const value = invoices.reduce(
      (sum, inv) => sum + (inv.createdAt >= from && inv.createdAt < to ? inv.total : 0),
      0
    )
    return { date: label, revenue: value }
  })

  return {
    revenue,
    cogs: hppVisible ? cogs : null,
    stockLoss: hppVisible ? stockLoss : null,
    opex,
    netProfit,
    hppVisible,
    series,
  }
}

// Ekspor daftar pesanan ke CSV (dipanggil dari klien via Server Action).
export async function exportOrdersCsvAction(
  _prev: { error?: string; csv?: string } | undefined,
  formData: FormData
): Promise<{ error?: string; csv?: string } | undefined> {
  const { session } = await requireSessionStore()
  const range = String(formData.get("range") ?? "month")
  const filterStatus = String(formData.get("status") ?? "")
  const filterSearch = String(formData.get("search") ?? "")

  let start: Date
  const now = new Date()
  if (range === "day") start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  else if (range === "week") start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
  else start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)

  const where: Prisma.InvoiceWhereInput = {
    storeId: session.storeId,
    ...(filterStatus ? { status: filterStatus as InvoiceStatus } : {}),
    ...(filterSearch
      ? {
          OR: [
            { code: { contains: filterSearch } },
            { buyerWhatsApp: { contains: filterSearch } },
          ],
        }
      : {}),
    ...(start ? { createdAt: { gte: start } } : {}),
  }

  const invoices = await prisma.invoice.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      items: { select: { productName: true, quantity: true, unitPrice: true, itemStatus: true } },
    },
  })

  const header = ["Kode Invoice", "Tanggal", "Pembeli", "WhatsApp", "Status", "Metode Bayar", "Produk", "Jumlah", "Harga Satuan", "Subtotal", "Total", "Kode Unik"]
  const rows = invoices.flatMap((inv) =>
    inv.items.map((item) => [
      inv.code,
      inv.createdAt.toISOString().split("T")[0],
      inv.buyerName,
      inv.buyerWhatsApp,
      inv.status,
      inv.paymentMethod,
      item.productName,
      String(item.quantity),
      String(item.unitPrice),
      String(item.unitPrice * item.quantity),
      String(inv.total),
      inv.paymentCode ?? "",
    ])
  )

  // ponytail: separator ; + CRLF agar Excel Indonesia yang pakai , sebagai
  // pemisah desimal tetap membaca kolom dengan benar. BOM ditambah klien.
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
  const lines = [header.map(esc).join(";"), ...rows.map((r) => r.map(esc).join(";"))]
  return { csv: lines.join("\r\n") }
}

// Cetak struk pembelian (format teks siap cetak thermal/PDF).
export async function printReceiptAction(
  _prev: { error?: string; text?: string } | undefined,
  formData: FormData
): Promise<{ error?: string; text?: string } | undefined> {
  const { session } = await requireSessionStore()
  const invoiceId = String(formData.get("invoiceId") ?? "")
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { items: true, store: true },
  })
  if (!invoice || invoice.storeId !== session.storeId) return { error: "Invoice tidak ditemukan." }

  const store = invoice.store
  const lines: string[] = []
  const w = 32 // lebar karakter thermal 58mm ~32 char

  const center = (s: string) => s.padStart(Math.floor((w + s.length) / 2)).padEnd(w)
  const leftRight = (l: string, r: string) => l + " ".repeat(Math.max(1, w - l.length - r.length)) + r

  lines.push(center(store.name))
  if (store.sellerWhatsApp) lines.push(center(store.sellerWhatsApp))
  lines.push("=".repeat(w))
  lines.push(leftRight(`Invoice: ${invoice.code}`, invoice.createdAt.toLocaleString("id-ID")))
  lines.push(leftRight(`Pembeli: ${invoice.buyerName}`, invoice.buyerWhatsApp))
  if (invoice.buyerAddress) lines.push(invoice.buyerAddress.slice(0, w))
  lines.push("-".repeat(w))
  lines.push(`${"Produk".padEnd(16)}${"Qty".padStart(4)}${"Harga".padStart(8)}${"Sub".padStart(8)}`)
  for (const item of invoice.items) {
    const name = item.productName.slice(0, 16)
    const qty = String(item.quantity).padStart(4)
    const price = formatIDR(item.unitPrice).padStart(8)
    const sub = formatIDR(item.unitPrice * item.quantity).padStart(8)
    lines.push(`${name.padEnd(16)}${qty}${price}${sub}`)
    if (item.itemStatus === "PO") lines.push(`${"  (Pre-Order)".padEnd(16)}`)
  }
  lines.push("-".repeat(w))
  lines.push(leftRight("Subtotal", formatIDR(invoice.subtotal)))
  lines.push(leftRight("Kode Unik", invoice.paymentCode ? formatIDR(Number(invoice.paymentCode)) : "-"))
  lines.push("=".repeat(w))
  lines.push(leftRight("TOTAL", formatIDR(invoice.total)))
  lines.push("=".repeat(w))
  lines.push(leftRight(`Metode: ${invoice.paymentMethod === "BANK_TRANSFER" ? "Transfer Bank" : "QRIS"}`, ""))
  if (invoice.paymentMethod === "BANK_TRANSFER" && store.bankAccountNumber) {
    lines.push(`${store.bankName ?? "Bank"} ${store.bankAccountNumber}`)
    lines.push(`a.n. ${store.bankAccountName}`)
  }
  lines.push("")
  lines.push(center("Pesanan satu arah — tidak refund"))
  lines.push(center("Terima kasih!"))

  return { text: lines.join("\n") }
}

export async function getStoreInsights(storeId: string, since: Date): Promise<StoreInsights> {
  const session = await sessionForStore(storeId)
  const empty: StoreInsights = {
    topProducts: [],
    lowStock: [],
    todayRevenue: 0,
    avgBasket: 0,
    invoiceCount: 0,
    pendingUnpaid: [],
  }
  if (!session) return empty

  const now = new Date()
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  const [topRaw, lowStock, todayInvoices, pendingUnpaid] = await Promise.all([
    prisma.invoiceItem.groupBy({
      by: ["productId"],
      where: { storeId, invoice: { status: { in: [InvoiceStatus.PAID, InvoiceStatus.COMPLETED] }, createdAt: { gte: since } } },
      _sum: { quantity: true },
    }),
    prisma.product.findMany({
      where: { storeId, isActive: true, OR: [{ stockMode: "FULL_PO" }, { stock: { lte: 5 } }] },
      orderBy: { stock: "asc" },
      take: 6,
      select: { id: true, name: true, stock: true, stockMode: true, sellPrice: true },
    }),
    prisma.invoice.findMany({
      where: { storeId, status: { in: [InvoiceStatus.PAID, InvoiceStatus.COMPLETED] }, createdAt: { gte: dayStart } },
      select: { total: true },
    }),
    prisma.invoice.findMany({
      where: { storeId, status: InvoiceStatus.UNPAID, expiresAt: { gt: now } },
      orderBy: { expiresAt: "asc" },
      take: 8,
      select: { code: true, total: true, expiresAt: true, buyerName: true, buyerWhatsApp: true, trackingToken: true },
    }),
  ])

  const productIds = topRaw.map((row) => row.productId)
  const products = productIds.length
    ? await prisma.product.findMany({ where: { id: { in: productIds }, storeId }, select: { id: true, name: true } })
    : []
  const nameById = new Map(products.map((p) => [p.id, p.name]))

  const topProducts = topRaw
    .map((row) => ({
      id: row.productId,
      name: nameById.get(row.productId) ?? "Produk tidak dikenal",
      quantity: row._sum.quantity ?? 0,
      revenue: 0,
    }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5)

  for (const top of topProducts) {
    const items = await prisma.invoiceItem.findMany({
      where: { storeId, productId: top.id, invoice: { status: { in: [InvoiceStatus.PAID, InvoiceStatus.COMPLETED] }, createdAt: { gte: since } } },
      select: { subtotal: true },
    })
    top.revenue = items.reduce((sum, item) => sum + item.subtotal, 0)
  }

  const todayRevenue = todayInvoices.reduce((sum, inv) => sum + inv.total, 0)
  const invoiceCount = todayInvoices.length

  return {
    topProducts,
    lowStock,
    todayRevenue,
    avgBasket: invoiceCount > 0 ? Math.round(todayRevenue / invoiceCount) : 0,
    invoiceCount,
    pendingUnpaid,
  }
}
