// scripts/seed.mjs
// Data demo idempotent: 1 toko "sinar-jaya", produk, ongkir, 1 OWNER, 1 BUYER.
// Password demo: "demo1234" (ganti setelah login pertama).
import { PrismaClient } from "../node_modules/@prisma/client/index.js"
import { pbkdf2Sync, randomBytes } from "node:crypto"

const prisma = new PrismaClient()

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex")
  const hash = pbkdf2Sync(password, salt, 120_000, 64, "sha256").toString("hex")
  return `pbkdf2$120000$${salt}$${hash}`
}

const OWNER_EMAIL = "owner@demo.local"
const BUYER_EMAIL = "buyer@demo.local"
const DEMO_PASSWORD = "demo1234"

async function upsertUser(email, name, role) {
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (existing) return existing.id
  const user = await prisma.user.create({
    data: { email, name, role, passwordHash: hashPassword(DEMO_PASSWORD) },
    select: { id: true },
  })
  return user.id
}

async function main() {
  const ownerId = await upsertUser(OWNER_EMAIL, "Pemilik Demo", "OWNER")
  const buyerId = await upsertUser(BUYER_EMAIL, "Budi Pembeli", "BUYER")

  let store = await prisma.store.findUnique({
    where: { slug: "sinar-jaya" },
    select: { id: true },
  })
  if (!store) {
    store = await prisma.store.create({
      data: {
        slug: "sinar-jaya",
        name: "Toko Sinar Jaya",
        ownerId,
        sellerWhatsApp: "081234567890",
        bankName: "BCA",
        bankAccountNumber: "1234567890",
        bankAccountName: "Sinar Jaya",
        dailyRevenueTarget: 500000,
      },
      select: { id: true },
    })
  }
  const storeId = store.id

  const products = [
    { sku: "SJ-001", name: "Kemeja Flanel Pria", description: "Kemeja flanel adem, warna acak pekat.", costPrice: 65000, sellPrice: 99000, stock: 24, stockMode: "READY_STRICT" },
    { sku: "SJ-002", name: "Kaos Polos Cotton Combed", description: "Kaos putih polos 24s, tidak nerawang.", costPrice: 28000, sellPrice: 45000, stock: 60, stockMode: "AUTO_PO" },
    { sku: "SJ-003", name: "Sepatu Sneakers Canvas", description: "Sneakers canvas ringan untuk harian.", costPrice: 120000, sellPrice: 185000, stock: 8, stockMode: "READY_STRICT" },
    { sku: "SJ-004", name: "Topi Baseball Bordir", description: "Topi bordir logo minimal.", costPrice: 20000, sellPrice: 35000, stock: 0, stockMode: "FULL_PO" },
    { sku: "SJ-005", name: "Sandal Gunung Kulit", description: "Sandal kulit tali gunung, kuat.", costPrice: 55000, sellPrice: 89000, stock: 5, stockMode: "AUTO_PO" },
  ]

  const productIds = {}
  for (const p of products) {
    const found = await prisma.product.findFirst({
      where: { storeId, sku: p.sku },
      select: { id: true, stock: true },
    })
    if (found) {
      productIds[p.sku] = found.id
      continue
    }
    const created = await prisma.product.create({
      data: { ...p, storeId },
      select: { id: true, stock: true },
    })
    productIds[p.sku] = created.id
    await prisma.stockEntry.create({
      data: { storeId, productId: created.id, quantity: created.stock, note: "Stok awal seed" },
    })
  }

  // 1 invoice PAID untuk buyer demo agar dashboard pembeli tidak kosong.
  const demoCode = "INVDEMO1"
  const existingInvoice = await prisma.invoice.findUnique({ where: { code: demoCode }, select: { id: true } })
  if (!existingInvoice) {
    const item = products[1]
    const subtotal = item.sellPrice * 2
    const paymentCode = "777"
    await prisma.invoice.create({
      data: {
        storeId,
        code: demoCode,
        trackingToken: "demo-tracking-token-sinar-jaya",
        buyerName: "Budi Pembeli",
        buyerWhatsApp: "081298765432",
        buyerAddress: "Jl. Demo No. 1, Jakarta",
        buyerUserId: buyerId,
        paymentMethod: "QRIS_STATIC",
        paymentCode,
        subtotal,
        total: subtotal + Number(paymentCode),
        status: "PAID",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        paidAt: new Date(),
        items: {
          create: [
            {
              storeId,
              productId: productIds[item.sku],
              productName: item.name,
              quantity: 2,
              unitPrice: item.sellPrice,
              unitCost: item.costPrice,
              subtotal: item.sellPrice * 2,
              itemStatus: "READY",
            },
          ],
        },
      },
    })
  }

  console.log("seed ok")
  console.log(`Toko: /toko/sinar-jaya`)
  console.log(`Owner: ${OWNER_EMAIL} / ${DEMO_PASSWORD} (login di /login)`)
  console.log(`Buyer: ${BUYER_EMAIL} / ${DEMO_PASSWORD} (login di /dashboard/pembeli/login)`)
  await prisma.$disconnect()
}

main().catch(async (err) => {
  console.error(err)
  await prisma.$disconnect()
  process.exit(1)
})
