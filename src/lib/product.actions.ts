// src/lib/product.actions.ts
// Server Actions CRUD produk & penyesuaian stok. Semua mutasi diisolasi oleh session.storeId.
// costPrice (HPP) dihilangkan dari tulisan saat MANAGER + sakelar privasi HPP aktif.
"use server"

import { revalidatePath } from "next/cache"
import { Prisma, StockAdjustmentReason, StockMode } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import { saveImageFile, deleteImageFile, PRODUCT_URL_PREFIX, PRODUCT_DIR, PRODUCT_MAX_DIMENSION } from "@/lib/upload"

export type ProductResult = { error?: string; success?: string; productId?: string } | undefined

async function requireStore(session: { storeId: string; userId: string; role: string }) {
  const store = await prisma.store.findFirst({
    where: {
      id: session.storeId,
      OR: [{ ownerId: session.userId }, { managerId: session.userId }],
    },
    select: { hideHppFromManager: true },
  })
  if (!store) throw new Error("Toko tidak ditemukan.")
  return store
}

function parseMoney(value: string): number | null {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n) || value.trim() === "") return null
  return n
}

function isLocalProductUrl(url: string | null | undefined): boolean {
  return typeof url === "string" && url.startsWith(PRODUCT_URL_PREFIX)
}

function validateImageUrl(raw: string): string | null | "invalid" {
  const v = raw.trim()
  if (!v) return null
  if (v.startsWith(PRODUCT_URL_PREFIX)) return v
  try {
    const parsed = new URL(v)
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.toString()
  } catch {
    return "invalid"
  }
  return "invalid"
}

export async function createProductAction(_prev: ProductResult, formData: FormData): Promise<ProductResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }
  let store: { hideHppFromManager: boolean }
  try {
    store = await requireStore(session)
  } catch {
    return { error: "Toko tidak ditemukan." }
  }

  const name = String(formData.get("name") ?? "").trim()
  const description = String(formData.get("description") ?? "").trim()
  const sku = String(formData.get("sku") ?? "").trim().toUpperCase() || null
  const sellPrice = parseMoney(String(formData.get("sellPrice") ?? ""))
  const stock = parseMoney(String(formData.get("stock") ?? "0"))
  const stockMode = String(formData.get("stockMode") ?? "READY_STRICT")
  const imageUrl = String(formData.get("imageUrl") ?? "").trim()
  const imageFile = formData.get("productImage")

  if (!name || name.length < 2 || name.length > 100) return { error: "Nama produk harus 2-100 karakter." }
  if (sku && (sku.length > 30 || /[^A-Z0-9\-_ ]/.test(sku))) return { error: "SKU hanya huruf/angka, spasi, - atau _ (maks 30 karakter)." }
  if (sellPrice === null) return { error: "Harga jual harus berupa angka non-negatif." }
  if (!["READY_STRICT", "AUTO_PO", "FULL_PO"].includes(stockMode)) return { error: "Mode stok tidak valid." }
  if (stock === null) return { error: "Stok fisik harus berupa angka non-negatif." }

  let costPrice: number | undefined
  if (session.role === "OWNER" || !store.hideHppFromManager) {
    const cp = parseMoney(String(formData.get("costPrice") ?? ""))
    if (cp === null) return { error: "Harga modal harus berupa angka non-negatif." }
    costPrice = cp
  } else {
    costPrice = 0 // HPP disembunyikan dari Pengelola; pemilik melengkapi nanti
  }

  let resolvedImageUrl: string | undefined
  if (imageFile instanceof File && imageFile.size > 0) {
    try {
      resolvedImageUrl = await saveImageFile(imageFile, {
        dir: PRODUCT_DIR,
        urlPrefix: PRODUCT_URL_PREFIX,
        maxDimension: PRODUCT_MAX_DIMENSION,
      })
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Gagal mengunggah foto produk." }
    }
  } else if (imageUrl) {
    const checked = validateImageUrl(imageUrl)
    if (checked === "invalid") return { error: "URL foto harus diawali http://, https://, atau path unggahan valid." }
    resolvedImageUrl = checked ?? undefined
  }

  const product = await prisma.product.create({
    data: {
      storeId: session.storeId,
      name,
      sku,
      description: description || null,
      costPrice,
      sellPrice,
      stock,
      stockMode: stockMode as StockMode,
      imageUrl: resolvedImageUrl,
      isActive: true,
    },
    select: { id: true },
  })

  revalidatePath("/dashboard/admin/produk")
  return { success: "Produk berhasil ditambahkan.", productId: product.id }
}

export async function updateProductAction(_prev: ProductResult, formData: FormData): Promise<ProductResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }
  let store: { hideHppFromManager: boolean }
  try {
    store = await requireStore(session)
  } catch {
    return { error: "Toko tidak ditemukan." }
  }

  const id = String(formData.get("id") ?? "")
  const name = String(formData.get("name") ?? "").trim()
  const description = String(formData.get("description") ?? "").trim()
  const sku = String(formData.get("sku") ?? "").trim().toUpperCase() || null
  const sellPrice = parseMoney(String(formData.get("sellPrice") ?? ""))
  const stock = parseMoney(String(formData.get("stock") ?? "0"))
  const stockMode = String(formData.get("stockMode") ?? "READY_STRICT")
  const imageUrl = String(formData.get("imageUrl") ?? "").trim()
  const removeImage = formData.get("removeImage") === "on"
  const imageFile = formData.get("productImage")
  const existingImageUrl = String(formData.get("existingImageUrl") ?? "")

  if (!id) return { error: "Produk tidak dikenal." }
  if (sku && (sku.length > 30 || /[^A-Z0-9\-_ ]/.test(sku))) return { error: "SKU hanya huruf/angka, spasi, - atau _ (maks 30 karakter)." }
  if (!name || name.length < 2 || name.length > 100) return { error: "Nama produk harus 2-100 karakter." }
  if (sellPrice === null) return { error: "Harga jual harus berupa angka non-negatif." }
  if (!["READY_STRICT", "AUTO_PO", "FULL_PO"].includes(stockMode)) return { error: "Mode stok tidak valid." }
  if (stock === null) return { error: "Stok fisik harus berupa angka non-negatif." }

  const product = await prisma.product.findUnique({
    where: { id },
    select: { storeId: true, imageUrl: true },
  })
  if (!product || product.storeId !== session.storeId) return { error: "Produk tidak ditemukan." }

  const data: Prisma.ProductUpdateInput = {
    name,
    sku,
    description: description || null,
    sellPrice,
    stock,
    stockMode: stockMode as StockMode,
    isActive: formData.get("isActive") === "on",
  }

  if (session.role === "OWNER" || !store.hideHppFromManager) {
    const cp = parseMoney(String(formData.get("costPrice") ?? ""))
    if (cp === null) return { error: "Harga modal harus berupa angka non-negatif." }
    data.costPrice = cp
  }

  if (imageFile instanceof File && imageFile.size > 0) {
    try {
      data.imageUrl = await saveImageFile(imageFile, {
        dir: PRODUCT_DIR,
        urlPrefix: PRODUCT_URL_PREFIX,
        maxDimension: PRODUCT_MAX_DIMENSION,
      })
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Gagal mengunggah foto produk." }
    }
  } else if (removeImage) {
    data.imageUrl = null
  } else if (imageUrl !== "") {
    const checked = validateImageUrl(imageUrl)
    if (checked === "invalid") return { error: "URL foto harus diawali http://, https://, atau path unggahan valid." }
    data.imageUrl = checked
  } else if (existingImageUrl !== "") {
    data.imageUrl = null
  }

  const replacedOrRemoved = data.imageUrl !== undefined && data.imageUrl !== product.imageUrl
  if ((replacedOrRemoved || data.imageUrl === null) && isLocalProductUrl(product.imageUrl)) {
    await deleteImageFile(product.imageUrl, PRODUCT_URL_PREFIX, PRODUCT_DIR)
  }

  await prisma.product.update({ where: { id }, data })
  revalidatePath("/dashboard/admin/produk")
  revalidatePath(`/dashboard/admin/produk/${id}`)
  return { success: "Produk berhasil diperbarui." }
}

// Stok masuk cepat (+ restok): tambah stok fisik + catat StockEntry untuk audit.
export async function restockAction(_prev: ProductResult, formData: FormData): Promise<ProductResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }

  const productId = String(formData.get("productId") ?? "")
  const quantity = parseMoney(String(formData.get("quantity") ?? ""))
  const note = String(formData.get("note") ?? "").trim()

  if (!productId || quantity === null || quantity <= 0) {
    return { error: "Jumlah restok harus lebih dari 0." }
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, storeId: true, name: true },
  })
  if (!product || product.storeId !== session.storeId) return { error: "Produk tidak ditemukan." }

  await prisma.$transaction([
    prisma.product.update({
      where: { id: productId },
      data: { stock: { increment: quantity } },
    }),
    prisma.stockEntry.create({
      data: {
        storeId: session.storeId,
        productId,
        quantity,
        note: note || null,
      },
    }),
  ])

  revalidatePath("/dashboard/admin/produk")
  revalidatePath("/dashboard/admin")
  return { success: `Stok ${product.name} bertambah ${quantity}.` }
}

// Riwayat stok masuk (StockEntry) untuk audit.
export async function getStockEntries(storeId: string, limit = 20) {
  const session = await getSession()
  if (!session || session.storeId !== storeId) return []

  return prisma.stockEntry.findMany({
    where: { storeId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      quantity: true,
      note: true,
      createdAt: true,
      product: { select: { name: true, sku: true } },
    },
  })
}

export async function deleteProductAction(_prev: ProductResult, formData: FormData): Promise<ProductResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }

  const id = String(formData.get("id") ?? "")
  const product = await prisma.product.findUnique({
    where: { id },
    select: { storeId: true, imageUrl: true },
  })
  if (!product || product.storeId !== session.storeId) return { error: "Produk tidak ditemukan." }

  try {
    await prisma.product.delete({ where: { id } })
  } catch (err) {
    const prismaErr = err as Prisma.PrismaClientKnownRequestError
    if (prismaErr.code === "P2003" || prismaErr.code === "P2014") {
      await prisma.product.update({ where: { id }, data: { isActive: false } })
      if (isLocalProductUrl(product.imageUrl)) {
        await deleteImageFile(product.imageUrl, PRODUCT_URL_PREFIX, PRODUCT_DIR)
      }
      revalidatePath("/dashboard/admin/produk")
      return { success: "Produk memiliki transaksi, sehingga diarsipkan (nonaktifkan)." }
    }
    return { error: "Gagal menghapus produk." }
  }

  if (isLocalProductUrl(product.imageUrl)) {
    await deleteImageFile(product.imageUrl, PRODUCT_URL_PREFIX, PRODUCT_DIR)
  }
  revalidatePath("/dashboard/admin/produk")
  return { success: "Produk berhasil dihapus." }
}

export async function adjustStockAction(_prev: ProductResult, formData: FormData): Promise<ProductResult> {
  const session = await getSession()
  if (!session) return { error: "Sesi berakhir. Silakan masuk kembali." }

  const productId = String(formData.get("productId") ?? "")
  const quantity = parseMoney(String(formData.get("quantity") ?? ""))
  const reason = String(formData.get("reason") ?? "")
  const note = String(formData.get("note") ?? "").trim()

  if (!productId || quantity === null || quantity <= 0) {
    return { error: "Produk dan jumlah penyesuaian harus diisi dengan benar." }
  }
  if (!["HILANG", "RUSAK"].includes(reason)) return { error: "Alasan penyesuaian tidak valid." }

  let result: ProductResult
  try {
    const adjusted = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true, storeId: true, stock: true, costPrice: true, name: true },
      })
      if (!product || product.storeId !== session.storeId) throw new Error("Produk tidak ditemukan.")
      if (product.stock < quantity) throw new Error("Stok fisik tidak mencukupi.")

      const totalLoss = quantity * product.costPrice
      await tx.product.update({
        where: { id: productId },
        data: { stock: { decrement: quantity } },
      })
      await tx.stockAdjustment.create({
        data: {
          storeId: session.storeId,
          productId,
          reason: reason as StockAdjustmentReason,
          quantity,
          unitCost: product.costPrice,
          totalLoss,
          note: note || null,
        },
      })
      return product.name
    })
    result = { success: `Stok ${adjusted} dikurangi ${quantity}. Penyesuaian ${reason.toLowerCase()} tercatat.` }
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Gagal menyimpan penyesuaian stok." }
  }

  revalidatePath("/dashboard/admin/produk")
  revalidatePath(`/dashboard/admin/produk/${productId}`)
  return result
}
