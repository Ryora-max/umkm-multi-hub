// scripts/seed.mjs
// Data demo idempotent: 12 toko lintas provinsi/kota, 12 owner, 3 manager, 6 pembeli.
// Password demo: "demo1234" (ganti setelah login pertama).
// sellerWhatsApp: "08872302983" untuk semua toko.
import { PrismaClient } from "../node_modules/@prisma/client/index.js"
import { pbkdf2Sync, randomBytes } from "node:crypto"

const prisma = new PrismaClient()

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex")
  const hash = pbkdf2Sync(password, salt, 120_000, 64, "sha256").toString("hex")
  return `pbkdf2$120000$${salt}$${hash}`
}

const DEMO_PASSWORD = "demo1234"
const DEMO_WHATSAPP = "08872302983"

async function upsertUser(email, name, role) {
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (existing) return existing.id
  const user = await prisma.user.create({
    data: { email, name, role, passwordHash: hashPassword(DEMO_PASSWORD) },
    select: { id: true },
  })
  return user.id
}

async function upsertStore(data) {
  const existing = await prisma.store.findUnique({ where: { slug: data.slug }, select: { id: true } })
  if (existing) return existing.id
  const store = await prisma.store.create({ data, select: { id: true } })
  return store.id
}

async function upsertProducts(storeId, products) {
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
  return productIds
}

async function upsertInvoice(storeId, code, spec, productIds, buyerId) {
  const existing = await prisma.invoice.findUnique({ where: { code }, select: { id: true } })
  if (existing) return

  const product = productsBySku[spec.itemSku]
  const unitPrice = product.sellPrice
  const unitCost = product.costPrice
  const subtotal = unitPrice * spec.qty
  const paymentCode = "777"

  let status = spec.status
  let expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000) // +2h default
  let paidAt = null
  let completedAt = null

  if (status === "PAID" || status === "COMPLETED") {
    paidAt = new Date()
    if (status === "COMPLETED") completedAt = new Date()
  }
  if (status === "EXPIRED") expiresAt = new Date(Date.now() - 30 * 60 * 1000) // 30m ago

  await prisma.invoice.create({
    data: {
      storeId,
      code,
      trackingToken: `${storeId.slice(0, 8)}-${code}`,
      buyerName: spec.buyerName,
      buyerWhatsApp: spec.buyerWhatsApp,
      buyerAddress: spec.buyerAddress,
      buyerUserId: buyerId,
      paymentMethod: spec.paymentMethod,
      paymentCode,
      subtotal,
      total: subtotal + Number(paymentCode),
      status,
      expiresAt,
      paidAt,
      completedAt,
      items: {
        create: {
          storeId,
          productId: productIds[spec.itemSku],
          productName: product.name,
          quantity: spec.qty,
          unitPrice,
          unitCost,
          subtotal,
          itemStatus: "READY",
        },
      },
    },
  })
}

async function upsertExpense(storeId, expense) {
  const existing = await prisma.expense.findFirst({
    where: { storeId, category: expense.category, note: expense.note },
    select: { id: true },
  })
  if (existing) return
  await prisma.expense.create({
    data: { ...expense, storeId, date: new Date(expense.date) },
  })
}

// Main products catalog per store (by sku) — built after all products created
let productsBySku = {}

async function main() {
  // Pada deployment demo, seed bisa dipanggil lagi setiap container wake/restart.
  // Jika seluruh baseline toko sudah ada, skip cepat agar cold start tidak menunggu puluhan query.
  const existingStoreCount = await prisma.store.count()
  if (existingStoreCount >= 12) {
    console.log(`Seed demo sudah lengkap (${existingStoreCount} toko); skip.`)
    return
  }

  // --- USERS ---
  // Existing demo accounts (keep for backward compat)
  const demoOwnerId = await upsertUser("owner@demo.local", "Pemilik Demo", "OWNER")
  const demoBuyerId = await upsertUser("buyer@demo.local", "Budi Pembeli", "BUYER")

  // 5 additional buyers
  const buyerIds = [
    demoBuyerId,
    await upsertUser("siti@demo.local", "Siti Nurhaliza", "BUYER"),
    await upsertUser("andi@demo.local", "Andi Pratama", "BUYER"),
    await upsertUser("rina@demo.local", "Rina Marlina", "BUYER"),
    await upsertUser("dewi@demo.local", "Dewi Sartika", "BUYER"),
    await upsertUser("joko@demo.local", "Joko Widodo", "BUYER"),
  ]

  // 11 additional owners + 3 managers
  const ownerEmails = [
    "batik@demo.local", "kopi@demo.local", "roti@demo.local", "tenun@demo.local",
    "keripik@demo.local", "tas@demo.local", "anyaman@demo.local", "sambal@demo.local",
    "pekalongan@demo.local", "hijab@demo.local", "jepara@demo.local"
  ]
  const ownerNames = [
    "Ibu Sekar", "Pak Gayo", "Bu Makmur", "Ibu Sumba", "Pak Medan",
    "Ibu Banjar", "Bu Bali", "Pak Makassar", "Ibu Pekalongan", "Bu Bandung", "Pak Jepara"
  ]
  const managerEmails = [
    "manager1@demo.local", "manager2@demo.local", "manager3@demo.local"
  ]
  const managerNames = ["Manager Satu", "Manager Dua", "Manager Tiga"]

  const ownerIds = []
  for (let i = 0; i < ownerEmails.length; i++) {
    ownerIds.push(await upsertUser(ownerEmails[i], ownerNames[i], "OWNER"))
  }
  const managerIds = []
  for (let i = 0; i < managerEmails.length; i++) {
    managerIds.push(await upsertUser(managerEmails[i], managerNames[i], "MANAGER"))
  }

  // --- STORES CONFIG ---
  const stores = [
    {
      // 1. Existing - keep backward compat
      slug: "sinar-jaya",
      name: "Toko Sinar Jaya",
      province: "DKI Jakarta",
      city: "Jakarta Pusat",
      ownerId: demoOwnerId,
      managerId: managerIds[0], // manager 1
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "BCA",
      bankAccountNumber: "1234567890",
      bankAccountName: "Sinar Jaya",
      dailyRevenueTarget: 500000,
      products: [
        { sku: "SJ-001", name: "Kemeja Flanel Pria", description: "Kemeja flanel adem, warna acak pekat.", costPrice: 65000, sellPrice: 99000, stock: 24, stockMode: "READY_STRICT" },
        { sku: "SJ-002", name: "Kaos Polos Cotton Combed", description: "Kaos putih polos 24s, tidak nerawang.", costPrice: 28000, sellPrice: 45000, stock: 60, stockMode: "AUTO_PO" },
        { sku: "SJ-003", name: "Sepatu Sneakers Canvas", description: "Sneakers canvas ringan untuk harian.", costPrice: 120000, sellPrice: 185000, stock: 8, stockMode: "READY_STRICT" },
        { sku: "SJ-004", name: "Topi Baseball Bordir", description: "Topi bordir logo minimal.", costPrice: 20000, sellPrice: 35000, stock: 0, stockMode: "FULL_PO" },
        { sku: "SJ-005", name: "Sandal Gunung Kulit", description: "Sandal kulit tali gunung, kuat.", costPrice: 55000, sellPrice: 89000, stock: 5, stockMode: "AUTO_PO" },
      ],
      invoices: [
        { code: "INVDEMO1", status: "PAID", buyerIdx: 0, itemSku: "SJ-002", qty: 2, paymentMethod: "QRIS_STATIC", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
        // additional statuses for this store
        { code: "SJ-INV-1", status: "UNPAID", buyerIdx: 1, itemSku: "SJ-001", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
        { code: "SJ-INV-2", status: "COMPLETED", buyerIdx: 2, itemSku: "SJ-003", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
        { code: "SJ-INV-3", status: "EXPIRED", buyerIdx: 3, itemSku: "SJ-005", qty: 1, paymentMethod: "QRIS_STATIC", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
        { code: "SJ-INV-4", status: "VOID", buyerIdx: 4, itemSku: "SJ-001", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
      ],
      expenses: [
        { category: "Sewa", amount: 2000000, note: "Sewa kios bulan ini", date: "2026-12-01" },
        { category: "Listrik", amount: 350000, note: "Listrik toko November", date: "2026-11-28" },
        { category: "Iklan", amount: 150000, note: "Boost IG produk baru", date: "2026-11-15" },
      ],
    },
    {
      slug: "batik-sekar",
      name: "Batik Sekar Arum",
      province: "Jawa Tengah",
      city: "Surakarta",
      ownerId: ownerIds[0],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "BRI",
      bankAccountNumber: "9876543210",
      bankAccountName: "Batik Sekar",
      dailyRevenueTarget: 750000,
      products: [
        { sku: "BS-001", name: "Batik Tulis Parang Kusumo", description: "Batik tulis halus motif klasik Surakarta.", costPrice: 350000, sellPrice: 650000, stock: 12, stockMode: "READY_STRICT" },
        { sku: "BS-002", name: "Batik Cap Mega Mendung", description: "Batik cap motif Mega Mendung Cirebon.", costPrice: 120000, sellPrice: 220000, stock: 40, stockMode: "AUTO_PO" },
        { sku: "BS-003", name: "Kain Batik Sogan Premium", description: "Kain batik sogan warna alami premium.", costPrice: 180000, sellPrice: 320000, stock: 25, stockMode: "READY_STRICT" },
        { sku: "BS-004", name: "Batik Tulis Sidomukti", description: "Batik tulis motif Sidomukti untuk upacara.", costPrice: 400000, sellPrice: 750000, stock: 5, stockMode: "READY_STRICT" },
        { sku: "BS-005", name: "Scarf Batik Modern", description: "Scarf batik motif modern, ringan.", costPrice: 45000, sellPrice: 85000, stock: 60, stockMode: "AUTO_PO" },
        { sku: "BS-006", name: "Tas Batik Kombinasi Kulit", description: "Tas batik dengan aksen kulit asli.", costPrice: 150000, sellPrice: 280000, stock: 8, stockMode: "FULL_PO" },
      ],
      invoices: [
        { code: "BS-INV-1", status: "UNPAID", buyerIdx: 2, itemSku: "BS-001", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
        { code: "BS-INV-2", status: "PAID", buyerIdx: 3, itemSku: "BS-003", qty: 2, paymentMethod: "QRIS_STATIC", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
        { code: "BS-INV-3", status: "COMPLETED", buyerIdx: 4, itemSku: "BS-005", qty: 3, paymentMethod: "BANK_TRANSFER", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
        { code: "BS-INV-4", status: "EXPIRED", buyerIdx: 5, itemSku: "BS-002", qty: 1, paymentMethod: "QRIS_STATIC", buyerName: "Joko Widodo", buyerWhatsApp: "081255556666", buyerAddress: "Jl. Sudirman 50, Jakarta" },
        { code: "BS-INV-5", status: "VOID", buyerIdx: 0, itemSku: "BS-004", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
      ],
      expenses: [
        { category: "Sewa", amount: 1500000, note: "Sewa galeri batik", date: "2026-12-01" },
        { category: "Bahan Baku", amount: 800000, note: "Beli malam & pewarna alami", date: "2026-11-20" },
        { category: "Operasional", amount: 200000, note: "Transport pengiriman pesanan", date: "2026-11-25" },
      ],
    },
    {
      slug: "kopi-gayo",
      name: "Kopi Gayo Nusantara",
      province: "Aceh",
      city: "Banda Aceh",
      ownerId: ownerIds[1],
      managerId: managerIds[1],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank Aceh",
      bankAccountNumber: "1122334455",
      bankAccountName: "Kopi Gayo",
      dailyRevenueTarget: 1000000,
      products: [
        { sku: "KG-001", name: "Kopi Gayo Arabika Grade 1", description: "Kopi Arabika Gayo intens, aroma bunga.", costPrice: 85000, sellPrice: 135000, stock: 50, stockMode: "READY_STRICT" },
        { sku: "KG-002", name: "Kopi Gayo Robusta Peaberry", description: "Robusta peaberry khas pegunungan Gayo.", costPrice: 65000, sellPrice: 105000, stock: 60, stockMode: "AUTO_PO" },
        { sku: "KG-003", name: "Kopi Luwak Gayo Asli", description: "Kopi luwak asli dari Gayo, jarang.", costPrice: 450000, sellPrice: 850000, stock: 3, stockMode: "FULL_PO" },
        { sku: "KG-004", name: "Drip Bag Kopi Gayo", description: "Drip bag praktis 10g x 10 sachet.", costPrice: 25000, sellPrice: 45000, stock: 100, stockMode: "AUTO_PO" },
        { sku: "KG-005", name: "Cold Brew Bottle Gayo", description: "Cold brew siap minum botol 250ml.", costPrice: 18000, sellPrice: 35000, stock: 80, stockMode: "READY_STRICT" },
      ],
      invoices: [
        { code: "KG-INV-1", status: "UNPAID", buyerIdx: 3, itemSku: "KG-001", qty: 2, paymentMethod: "BANK_TRANSFER", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
        { code: "KG-INV-2", status: "PAID", buyerIdx: 4, itemSku: "KG-004", qty: 5, paymentMethod: "QRIS_STATIC", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
        { code: "KG-INV-3", status: "COMPLETED", buyerIdx: 5, itemSku: "KG-005", qty: 10, paymentMethod: "BANK_TRANSFER", buyerName: "Joko Widodo", buyerWhatsApp: "081255556666", buyerAddress: "Jl. Sudirman 50, Jakarta" },
        { code: "KG-INV-4", status: "EXPIRED", buyerIdx: 0, itemSku: "KG-002", qty: 1, paymentMethod: "QRIS_STATIC", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
        { code: "KG-INV-5", status: "VOID", buyerIdx: 1, itemSku: "KG-003", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
      ],
      expenses: [
        { category: "Logistik", amount: 500000, note: "Kirim ke Jakarta via cargo", date: "2026-12-02" },
        { category: "Kemasan", amount: 300000, note: "Botol & label cold brew", date: "2026-11-18" },
      ],
    },
    {
      slug: "roti-makmur",
      name: "Roti Makmur",
      province: "Jawa Timur",
      city: "Surabaya",
      ownerId: ownerIds[2],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank Jatim",
      bankAccountNumber: "2233445566",
      bankAccountName: "Roti Makmur",
      dailyRevenueTarget: 600000,
      products: [
        { sku: "RM-001", name: "Roti Tawar Gandum Sehat", description: "Roti gandum penuh serat, tanpa pengawet.", costPrice: 15000, sellPrice: 28000, stock: 100, stockMode: "READY_STRICT" },
        { sku: "RM-002", name: "Croissant Butter Premium", description: "Croissant mentega Prancis asli, renyah.", costPrice: 18000, sellPrice: 35000, stock: 50, stockMode: "AUTO_PO" },
        { sku: "RM-003", name: "Donat Gulung Cokelat", description: "Donat lembut isi cokelat belgium.", costPrice: 10000, sellPrice: 20000, stock: 80, stockMode: "READY_STRICT" },
        { sku: "RM-004", name: "Roti Sobek Keju Mozarella", description: "Roti sobek isi keju meleleh.", costPrice: 12000, sellPrice: 25000, stock: 60, stockMode: "AUTO_PO" },
        { sku: "RM-005", name: "Bagel Telur Asin", description: "Bagel gurih topping telur asin.", costPrice: 14000, sellPrice: 27000, stock: 30, stockMode: "FULL_PO" },
        { sku: "RM-006", name: "Kue Lumpur Kentang", description: "Kue lumpur kentang lembut manis.", costPrice: 8000, sellPrice: 15000, stock: 120, stockMode: "AUTO_PO" },
      ],
      invoices: [
        { code: "RM-INV-1", status: "UNPAID", buyerIdx: 4, itemSku: "RM-002", qty: 5, paymentMethod: "BANK_TRANSFER", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
        { code: "RM-INV-2", status: "PAID", buyerIdx: 5, itemSku: "RM-001", qty: 10, paymentMethod: "QRIS_STATIC", buyerName: "Joko Widodo", buyerWhatsApp: "081255556666", buyerAddress: "Jl. Sudirman 50, Jakarta" },
        { code: "RM-INV-3", status: "COMPLETED", buyerIdx: 0, itemSku: "RM-003", qty: 12, paymentMethod: "BANK_TRANSFER", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
        { code: "RM-INV-4", status: "EXPIRED", buyerIdx: 1, itemSku: "RM-005", qty: 3, paymentMethod: "QRIS_STATIC", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
        { code: "RM-INV-5", status: "VOID", buyerIdx: 2, itemSku: "RM-004", qty: 8, paymentMethod: "BANK_TRANSFER", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
      ],
      expenses: [
        { category: "Bahan Baku", amount: 1200000, note: "Tepung, mentega, gula, ragi", date: "2026-12-03" },
        { category: "Gaji", amount: 3500000, note: "Gaji 2 karyawan December", date: "2026-12-01" },
        { category: "Gas", amount: 400000, note: "Gas oven 3 tabung", date: "2026-11-20" },
      ],
    },
    {
      slug: "tenun-sumba",
      name: "Tenun Sumba Asli",
      province: "Nusa Tenggara Timur",
      city: "Kupang",
      ownerId: ownerIds[3],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank NTT",
      bankAccountNumber: "3344556677",
      bankAccountName: "Tenun Sumba",
      dailyRevenueTarget: 800000,
      products: [
        { sku: "TS-001", name: "Tenun Ikat Sumba Hinggi", description: "Hinggi tenun ikat warna alami, motif tradisional.", costPrice: 550000, sellPrice: 950000, stock: 8, stockMode: "READY_STRICT" },
        { sku: "TS-002", name: "Kain Tenun Lau Pahikung", description: "Tenun pahikung halus untuk sarung.", costPrice: 380000, sellPrice: 650000, stock: 15, stockMode: "AUTO_PO" },
        { sku: "TS-003", name: "Selendang Tenut Sumba", description: "Selendang tenun motif馬马, double face.", costPrice: 220000, sellPrice: 400000, stock: 20, stockMode: "READY_STRICT" },
        { sku: "TS-004", name: "Tas Tenun Kombinasi Kulit", description: "Tas bahu tenun Sumba aksen kulit.", costPrice: 180000, sellPrice: 320000, stock: 10, stockMode: "FULL_PO" },
        { sku: "TS-005", name: "Kemeja Tenun Pria", description: "Kemeja bahan tenun, potongan modern.", costPrice: 200000, sellPrice: 380000, stock: 12, stockMode: "AUTO_PO" },
      ],
      invoices: [
        { code: "TS-INV-1", status: "UNPAID", buyerIdx: 5, itemSku: "TS-001", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Joko Widodo", buyerWhatsApp: "081255556666", buyerAddress: "Jl. Sudirman 50, Jakarta" },
        { code: "TS-INV-2", status: "PAID", buyerIdx: 0, itemSku: "TS-003", qty: 2, paymentMethod: "QRIS_STATIC", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
        { code: "TS-INV-3", status: "COMPLETED", buyerIdx: 1, itemSku: "TS-005", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
        { code: "TS-INV-4", status: "EXPIRED", buyerIdx: 2, itemSku: "TS-002", qty: 1, paymentMethod: "QRIS_STATIC", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
        { code: "TS-INV-5", status: "VOID", buyerIdx: 3, itemSku: "TS-004", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
      ],
      expenses: [
        { category: "Transport", amount: 750000, note: "Ongkir darat dari Sumba ke Kupang", date: "2026-11-28" },
        { category: "Pameran", amount: 500000, note: "Biaya booth pameran kriya NTT", date: "2026-11-10" },
      ],
    },
    {
      slug: "keripik-medan",
      name: "Keripik Medan Gurih",
      province: "Sumatera Utara",
      city: "Medan",
      ownerId: ownerIds[4],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank Sumut",
      bankAccountNumber: "4455667788",
      bankAccountName: "Keripik Medan",
      dailyRevenueTarget: 400000,
      products: [
        { sku: "KM-001", name: "Keripik Pisang Manis", description: "Pisang raja goreng garing manis asli Medan.", costPrice: 25000, sellPrice: 45000, stock: 200, stockMode: "READY_STRICT" },
        { sku: "KM-002", name: "Keripik Singkong Balado", description: "Singkong tipis bumbu balado pedas gurih.", costPrice: 18000, sellPrice: 32000, stock: 150, stockMode: "AUTO_PO" },
        { sku: "KM-003", name: "Keripik Tempe Kriuk", description: "Tempe iris tipis goreng kering renyah.", costPrice: 15000, sellPrice: 28000, stock: 120, stockMode: "READY_STRICT" },
        { sku: "KM-004", name: "Keripik Kentang Cokelat", description: "Kentang iris cokelat premium.", costPrice: 30000, sellPrice: 55000, stock: 80, stockMode: "AUTO_PO" },
        { sku: "KM-005", name: "Dodol Durian Medan", description: "Dodol durian montong asli Medan manis legit.", costPrice: 35000, sellPrice: 60000, stock: 60, stockMode: "READY_STRICT" },
        { sku: "KM-006", name: "Bika Ambon Mini", description: "Bika ambon mini lembut aromatik.", costPrice: 20000, sellPrice: 38000, stock: 90, stockMode: "AUTO_PO" },
      ],
      invoices: [
        { code: "KM-INV-1", status: "UNPAID", buyerIdx: 0, itemSku: "KM-001", qty: 10, paymentMethod: "BANK_TRANSFER", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
        { code: "KM-INV-2", status: "PAID", buyerIdx: 1, itemSku: "KM-003", qty: 20, paymentMethod: "QRIS_STATIC", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
        { code: "KM-INV-3", status: "COMPLETED", buyerIdx: 2, itemSku: "KM-005", qty: 5, paymentMethod: "BANK_TRANSFER", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
        { code: "KM-INV-4", status: "EXPIRED", buyerIdx: 3, itemSku: "KM-002", qty: 8, paymentMethod: "QRIS_STATIC", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
        { code: "KM-INV-5", status: "VOID", buyerIdx: 4, itemSku: "KM-006", qty: 12, paymentMethod: "BANK_TRANSFER", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
      ],
      expenses: [
        { category: "Bahan Baku", amount: 2000000, note: "Pisang, singkong, kentang, tempe", date: "2026-12-01" },
        { category: "Kemasan", amount: 400000, note: "Plastik standing pouch 500pcs", date: "2026-11-22" },
      ],
    },
    {
      slug: "tas-banjarmasin",
      name: "Tas Kulit Banjarmasin",
      province: "Kalimantan Selatan",
      city: "Banjarmasin",
      ownerId: ownerIds[5],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank Kalsel",
      bankAccountNumber: "5566778899",
      bankAccountName: "Tas Banjarmasin",
      dailyRevenueTarget: 900000,
      products: [
        { sku: "TB-001", name: "Tas Ransel Kulit Asli", description: "Tas ransel full grain leather, tahan lama.", costPrice: 350000, sellPrice: 650000, stock: 15, stockMode: "READY_STRICT" },
        { sku: "TB-002", name: "Tas Selempang Kulit Pria", description: "Tas selempang kulit sapi premium.", costPrice: 280000, sellPrice: 500000, stock: 12, stockMode: "AUTO_PO" },
        { sku: "TB-003", name: "Dompet Kulit Multiguna", description: "Dompet kulit banyak slot kartu.", costPrice: 80000, sellPrice: 150000, stock: 40, stockMode: "READY_STRICT" },
        { sku: "TB-004", name: "Tas Tote Wanita Kulit", description: "Tas tote kulit lembut warna netral.", costPrice: 220000, sellPrice: 420000, stock: 10, stockMode: "FULL_PO" },
        { sku: "TB-005", name: "Sabuk Kulit Jahitan Tangan", description: "Sabuk kulit full grain jahitan tangan.", costPrice: 60000, sellPrice: 120000, stock: 30, stockMode: "AUTO_PO" },
      ],
      invoices: [
        { code: "TB-INV-1", status: "UNPAID", buyerIdx: 1, itemSku: "TB-001", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
        { code: "TB-INV-2", status: "PAID", buyerIdx: 2, itemSku: "TB-003", qty: 2, paymentMethod: "QRIS_STATIC", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
        { code: "TB-INV-3", status: "COMPLETED", buyerIdx: 3, itemSku: "TB-005", qty: 3, paymentMethod: "BANK_TRANSFER", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
        { code: "TB-INV-4", status: "EXPIRED", buyerIdx: 4, itemSku: "TB-002", qty: 1, paymentMethod: "QRIS_STATIC", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
        { code: "TB-INV-5", status: "VOID", buyerIdx: 5, itemSku: "TB-004", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Joko Widodo", buyerWhatsApp: "081255556666", buyerAddress: "Jl. Sudirman 50, Jakarta" },
      ],
      expenses: [
        { category: "Bahan Baku", amount: 3000000, note: "Kulit sapi & kambing 50kg", date: "2026-12-02" },
        { category: "Sewa", amount: 1200000, note: "Sewa bengkel & showroom", date: "2026-12-01" },
        { category: "Listrik", amount: 250000, note: "Listrik bengkel", date: "2026-11-25" },
      ],
    },
    {
      slug: "anyaman-bali",
      name: "Anyaman Bali Kreatif",
      province: "Bali",
      city: "Denpasar",
      ownerId: ownerIds[6],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank BPD Bali",
      bankAccountNumber: "6677889900",
      bankAccountName: "Anyaman Bali",
      dailyRevenueTarget: 550000,
      products: [
        { sku: "AB-001", name: "Topi Anyaman Bambu", description: "Topi anyaman bambu khas Bali, ringan.", costPrice: 35000, sellPrice: 65000, stock: 50, stockMode: "READY_STRICT" },
        { sku: "AB-002", name: "Tas Anyaman Bambu Kotak", description: "Tas anyaman bambu bentuk kotak estetik.", costPrice: 80000, sellPrice: 150000, stock: 25, stockMode: "AUTO_PO" },
        { sku: "AB-003", name: "Lampu Anyaman Bambu", description: "Lampu hias anyaman bambu LED warm.", costPrice: 120000, sellPrice: 220000, stock: 15, stockMode: "READY_STRICT" },
        { sku: "AB-004", name: "Rak Dinding Anyaman", description: "Rak dinding anyaman bambu multifungsi.", costPrice: 90000, sellPrice: 160000, stock: 20, stockMode: "AUTO_PO" },
        { sku: "AB-005", name: "Tempat Tisu Anyaman", description: "Tissue holder anyaman bambu minimalis.", costPrice: 25000, sellPrice: 45000, stock: 60, stockMode: "READY_STRICT" },
        { sku: "AB-006", name: "Kotak Aksesoris Anyaman", description: "Kotak anyaman bambu tutup magnet.", costPrice: 40000, sellPrice: 75000, stock: 30, stockMode: "FULL_PO" },
      ],
      invoices: [
        { code: "AB-INV-1", status: "UNPAID", buyerIdx: 2, itemSku: "AB-001", qty: 5, paymentMethod: "BANK_TRANSFER", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
        { code: "AB-INV-2", status: "PAID", buyerIdx: 3, itemSku: "AB-002", qty: 3, paymentMethod: "QRIS_STATIC", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
        { code: "AB-INV-3", status: "COMPLETED", buyerIdx: 4, itemSku: "AB-005", qty: 10, paymentMethod: "BANK_TRANSFER", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
        { code: "AB-INV-4", status: "EXPIRED", buyerIdx: 5, itemSku: "AB-003", qty: 1, paymentMethod: "QRIS_STATIC", buyerName: "Joko Widodo", buyerWhatsApp: "081255556666", buyerAddress: "Jl. Sudirman 50, Jakarta" },
        { code: "AB-INV-5", status: "VOID", buyerIdx: 0, itemSku: "AB-004", qty: 2, paymentMethod: "BANK_TRANSFER", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
      ],
      expenses: [
        { category: "Bahan Baku", amount: 800000, note: "Bambu, rotan, cat, lak", date: "2026-11-20" },
        { category: "Pajak", amount: 150000, note: "Pajak usaha mikro", date: "2026-11-15" },
      ],
    },
    {
      slug: "sambal-makassar",
      name: "Sambal Khas Makassar",
      province: "Sulawesi Selatan",
      city: "Makassar",
      ownerId: ownerIds[7],
      managerId: managerIds[2],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank Sulselbar",
      bankAccountNumber: "7788990011",
      bankAccountName: "Sambal Makassar",
      dailyRevenueTarget: 450000,
      products: [
        { sku: "SM-001", name: "Sambal Goreng Ati Ampela", description: "Sambal goreng ati ampela khas Makassar.", costPrice: 35000, sellPrice: 60000, stock: 80, stockMode: "READY_STRICT" },
        { sku: "SM-002", name: "Sambal Cakalang Fufu", description: "Sambal cakalang fufu asli Sulawesi.", costPrice: 45000, sellPrice: 80000, stock: 50, stockMode: "AUTO_PO" },
        { sku: "SM-003", name: "Sambal Bawang Goreng", description: "Sambal bawang goreng renyah pedas.", costPrice: 25000, sellPrice: 45000, stock: 100, stockMode: "READY_STRICT" },
        { sku: "SM-004", name: "Sambal Terasi Khas", description: "Sambal terasi gurih aroma khas.", costPrice: 30000, sellPrice: 55000, stock: 70, stockMode: "AUTO_PO" },
        { sku: "SM-005", name: "Sambal Jeruk Limau", description: "Sambal jeruk limau segar pedas.", costPrice: 28000, sellPrice: 50000, stock: 60, stockMode: "READY_STRICT" },
        { sku: "SM-006", name: "Sambal Combo 3 Rasa", description: "Paket 3 sambal: ati, cakalang, terasi.", costPrice: 90000, sellPrice: 160000, stock: 20, stockMode: "FULL_PO" },
      ],
      invoices: [
        { code: "SM-INV-1", status: "UNPAID", buyerIdx: 3, itemSku: "SM-001", qty: 5, paymentMethod: "BANK_TRANSFER", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
        { code: "SM-INV-2", status: "PAID", buyerIdx: 4, itemSku: "SM-003", qty: 10, paymentMethod: "QRIS_STATIC", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
        { code: "SM-INV-3", status: "COMPLETED", buyerIdx: 5, itemSku: "SM-006", qty: 2, paymentMethod: "BANK_TRANSFER", buyerName: "Joko Widodo", buyerWhatsApp: "081255556666", buyerAddress: "Jl. Sudirman 50, Jakarta" },
        { code: "SM-INV-4", status: "EXPIRED", buyerIdx: 0, itemSku: "SM-002", qty: 3, paymentMethod: "QRIS_STATIC", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
        { code: "SM-INV-5", status: "VOID", buyerIdx: 1, itemSku: "SM-004", qty: 4, paymentMethod: "BANK_TRANSFER", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
      ],
      expenses: [
        { category: "Bahan Baku", amount: 1500000, note: "Cabe, bawang, terasi, cakalang, ati", date: "2026-12-01" },
        { category: "Kemasan", amount: 300000, note: "Botol kaca 100ml 200pcs", date: "2026-11-28" },
      ],
    },
    {
      slug: "batik-pekalongan",
      name: "Batik Pekalongan Cantik",
      province: "Jawa Tengah",
      city: "Pekalongan",
      ownerId: ownerIds[8],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank Jateng",
      bankAccountNumber: "8899001122",
      bankAccountName: "Batik Pekalongan",
      dailyRevenueTarget: 700000,
      products: [
        { sku: "BP-001", name: "Batik Cap Bunga Pekalongan", description: "Batik cap motif bunga khas Pekalongan.", costPrice: 95000, sellPrice: 170000, stock: 40, stockMode: "READY_STRICT" },
        { sku: "BP-002", name: "Batik Tulis Jlamprang", description: "Batik tulis motif Jlamprang klasik.", costPrice: 250000, sellPrice: 450000, stock: 15, stockMode: "AUTO_PO" },
        { sku: "BP-003", name: "Kemeja Batik Pria Slimfit", description: "Kemeja batik cap slimfit modern.", costPrice: 120000, sellPrice: 220000, stock: 30, stockMode: "READY_STRICT" },
        { sku: "BP-004", name: "Dress Batik Wanita", description: "Dress batik tulis panjang elegan.", costPrice: 180000, sellPrice: 320000, stock: 10, stockMode: "FULL_PO" },
        { sku: "BP-005", name: "Masker Batik 3 Lapis", description: "Masker batik 3 lapis nyaman dipakai.", costPrice: 15000, sellPrice: 28000, stock: 200, stockMode: "AUTO_PO" },
      ],
      invoices: [
        { code: "BP-INV-1", status: "UNPAID", buyerIdx: 4, itemSku: "BP-001", qty: 3, paymentMethod: "BANK_TRANSFER", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
        { code: "BP-INV-2", status: "PAID", buyerIdx: 5, itemSku: "BP-003", qty: 2, paymentMethod: "QRIS_STATIC", buyerName: "Joko Widodo", buyerWhatsApp: "081255556666", buyerAddress: "Jl. Sudirman 50, Jakarta" },
        { code: "BP-INV-3", status: "COMPLETED", buyerIdx: 0, itemSku: "BP-005", qty: 10, paymentMethod: "BANK_TRANSFER", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
        { code: "BP-INV-4", status: "EXPIRED", buyerIdx: 1, itemSku: "BP-002", qty: 1, paymentMethod: "QRIS_STATIC", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
        { code: "BP-INV-5", status: "VOID", buyerIdx: 2, itemSku: "BP-004", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
      ],
      expenses: [
        { category: "Bahan Baku", amount: 1200000, note: "Kain mori, malam, pewarna", date: "2026-12-03" },
        { category: "Iklan", amount: 200000, note: "Iklan Facebook & Instagram", date: "2026-11-20" },
      ],
    },
    {
      slug: "hijab-bandung",
      name: "Hijab Bandung Modis",
      province: "Jawa Barat",
      city: "Bandung",
      ownerId: ownerIds[9],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank BJB",
      bankAccountNumber: "9900112233",
      bankAccountName: "Hijab Bandung",
      dailyRevenueTarget: 650000,
      products: [
        { sku: "HB-001", name: "Hijab Pashmina Premium", description: "Pashmina lembut tidak licin, anti kusut.", costPrice: 45000, sellPrice: 85000, stock: 100, stockMode: "READY_STRICT" },
        { sku: "HB-002", name: "Hijab Cerutty Instant", description: "Cerutty siap pakai tidak perlu dijepit.", costPrice: 35000, sellPrice: 65000, stock: 150, stockMode: "AUTO_PO" },
        { sku: "HB-003", name: "Hijab Sport Quick Dry", description: "Hijab olahraga quick dry breathable.", costPrice: 55000, sellPrice: 99000, stock: 80, stockMode: "READY_STRICT" },
        { sku: "HB-004", name: "Inner Hijab Bambu", description: "Inner hijab bambu sejuk anti bau.", costPrice: 20000, sellPrice: 38000, stock: 200, stockMode: "AUTO_PO" },
        { sku: "HB-005", name: "Hijab Syar'i Bergo", description: "Hijab syar'i model bergo praktis.", costPrice: 40000, sellPrice: 75000, stock: 120, stockMode: "READY_STRICT" },
        { sku: "HB-006", name: "Set Hijab + Inner + Pin", description: "Paket hemat hijab pashmina + inner + pin.", costPrice: 75000, sellPrice: 135000, stock: 50, stockMode: "FULL_PO" },
      ],
      invoices: [
        { code: "HB-INV-1", status: "UNPAID", buyerIdx: 5, itemSku: "HB-001", qty: 5, paymentMethod: "BANK_TRANSFER", buyerName: "Joko Widodo", buyerWhatsApp: "081255556666", buyerAddress: "Jl. Sudirman 50, Jakarta" },
        { code: "HB-INV-2", status: "PAID", buyerIdx: 0, itemSku: "HB-002", qty: 8, paymentMethod: "QRIS_STATIC", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
        { code: "HB-INV-3", status: "COMPLETED", buyerIdx: 1, itemSku: "HB-006", qty: 3, paymentMethod: "BANK_TRANSFER", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
        { code: "HB-INV-4", status: "EXPIRED", buyerIdx: 2, itemSku: "HB-003", qty: 2, paymentMethod: "QRIS_STATIC", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
        { code: "HB-INV-5", status: "VOID", buyerIdx: 3, itemSku: "HB-005", qty: 4, paymentMethod: "BANK_TRANSFER", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
      ],
      expenses: [
        { category: "Bahan Baku", amount: 2000000, note: "Kain pashmina, cerutty, spandex", date: "2026-12-02" },
        { category: "Gaji", amount: 2500000, note: "Gaji 3 karyawan jahit", date: "2026-12-01" },
        { category: "Listrik", amount: 300000, note: "Listrik mesin jahit", date: "2026-11-25" },
      ],
    },
    {
      slug: "kerajinan-jepara",
      name: "Ukiran Jepara",
      province: "Jawa Tengah",
      city: "Jepara",
      ownerId: ownerIds[10],
      sellerWhatsApp: DEMO_WHATSAPP,
      bankName: "Bank Jateng",
      bankAccountNumber: "1122334455",
      bankAccountName: "Ukiran Jepara",
      dailyRevenueTarget: 1200000,
      products: [
        { sku: "KJ-001", name: "Meja Makan Jati Minimalis", description: "Meja makan kayu jati ukiran minimalis 6 kursi.", costPrice: 4500000, sellPrice: 8500000, stock: 3, stockMode: "FULL_PO" },
        { sku: "KJ-002", name: "Kursi Tamu Ukiran Klasik", description: "Kursi tamu jati ukiran klasik set 2.", costPrice: 1200000, sellPrice: 2200000, stock: 8, stockMode: "READY_STRICT" },
        { sku: "KJ-003", name: "Lemari Pakaian Jati 3 Pintu", description: "Lemari pakaian kayu jati 3 pintu ukiran.", costPrice: 2800000, sellPrice: 5000000, stock: 4, stockMode: "FULL_PO" },
        { sku: "KJ-004", name: "Guling Jati Ukiran", description: "Guling kayu jati ukiran motif flora.", costPrice: 850000, sellPrice: 1500000, stock: 6, stockMode: "READY_STRICT" },
        { sku: "KJ-005", name: "Meja Rias Jati Minimalis", description: "Meja rias jati dengan cermin & laci.", costPrice: 1800000, sellPrice: 3200000, stock: 5, stockMode: "AUTO_PO" },
        { sku: "KJ-006", name: "Rak Buku Jati Dinding", description: "Rak buku dinding kayu jati floating.", costPrice: 350000, sellPrice: 650000, stock: 15, stockMode: "AUTO_PO" },
      ],
      invoices: [
        { code: "KJ-INV-1", status: "UNPAID", buyerIdx: 0, itemSku: "KJ-002", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Budi Pembeli", buyerWhatsApp: "081298765432", buyerAddress: "Jl. Demo No. 1, Jakarta" },
        { code: "KJ-INV-2", status: "PAID", buyerIdx: 1, itemSku: "KJ-004", qty: 1, paymentMethod: "QRIS_STATIC", buyerName: "Siti Nurhaliza", buyerWhatsApp: "081211112222", buyerAddress: "Jl. Sudirman 10, Jakarta" },
        { code: "KJ-INV-3", status: "COMPLETED", buyerIdx: 2, itemSku: "KJ-006", qty: 2, paymentMethod: "BANK_TRANSFER", buyerName: "Andi Pratama", buyerWhatsApp: "081222223333", buyerAddress: "Jl. Thamrin 5, Jakarta" },
        { code: "KJ-INV-4", status: "EXPIRED", buyerIdx: 3, itemSku: "KJ-001", qty: 1, paymentMethod: "QRIS_STATIC", buyerName: "Rina Marlina", buyerWhatsApp: "081233334444", buyerAddress: "Jl. Gatot Subroto 20, Jakarta" },
        { code: "KJ-INV-5", status: "VOID", buyerIdx: 4, itemSku: "KJ-003", qty: 1, paymentMethod: "BANK_TRANSFER", buyerName: "Dewi Sartika", buyerWhatsApp: "081244445555", buyerAddress: "Jl. MH Thamrin 1, Jakarta" },
      ],
      expenses: [
        { category: "Bahan Baku", amount: 15000000, note: "Kayu jati, cat, cat duco, kuas", date: "2026-12-03" },
        { category: "Gaji", amount: 8000000, note: "Gaji 5 tukang ukir & finishing", date: "2026-12-01" },
        { category: "Sewa", amount: 3000000, note: "Sewa bengkel & showroom", date: "2026-12-01" },
        { category: "Listrik", amount: 500000, note: "Listrik mesin & compressor", date: "2026-11-28" },
      ],
    },
  ]

  // Build productsBySku map after all products created (we need it for invoices)
  // But we need product data now to reference in invoices. We'll collect all products first.
  const allProductsBySku = {}
  for (const store of stores) {
    for (const p of store.products) {
      allProductsBySku[p.sku] = p
    }
  }
  productsBySku = allProductsBySku

  // --- CREATE STORES + PRODUCTS + INVOICES + EXPENSES ---
  for (const store of stores) {
    // Upsert store
    const storeId = await upsertStore({
      slug: store.slug,
      name: store.name,
      province: store.province,
      city: store.city,
      ownerId: store.ownerId,
      managerId: store.managerId ?? null,
      sellerWhatsApp: store.sellerWhatsApp,
      bankName: store.bankName,
      bankAccountNumber: store.bankAccountNumber,
      bankAccountName: store.bankAccountName,
      dailyRevenueTarget: store.dailyRevenueTarget,
    })

    // Products + stock entries
    const productIds = await upsertProducts(storeId, store.products)

    // Invoices
    for (let i = 0; i < store.invoices.length; i++) {
      const inv = store.invoices[i]
      const buyerId = buyerIds[inv.buyerIdx]
      await upsertInvoice(storeId, inv.code, inv, productIds, buyerId)
    }

    // Expenses
    for (const exp of store.expenses) {
      await upsertExpense(storeId, exp)
    }

    console.log(`✓ ${store.name} (${store.slug}) - ${store.products.length} produk, ${store.invoices.length} invoice, ${store.expenses.length} pengeluaran`)
  }

  console.log("\n=== SEED SUMMARY ===")
  console.log("Toko: 12 (lintas 10 provinsi)")
  console.log("Owner: 12 akun (owner@demo.local + 11 baru)")
  console.log("Manager: 3 akun (manager1-3@demo.local)")
  console.log("Pembeli: 6 akun (buyer@demo.local + 5 baru)")
  console.log("Password semua: demo1234")
  console.log("WhatsApp semua toko:", DEMO_WHATSAPP)
  console.log("\nEtalase: /etalase (filter provinsi/kota)")
  console.log("Etalase demo: /toko/sinar-jaya")
  console.log("Login penjual: /login")
  console.log("Login pembeli: /dashboard/pembeli/login")
  console.log("Cek pesanan anonim: /cek-pesanan")

  await prisma.$disconnect()
}

main().catch(async (err) => {
  console.error(err)
  await prisma.$disconnect()
  process.exit(1)
})