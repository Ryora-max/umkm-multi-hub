import { redirect } from "next/navigation"
import { Suspense } from "react"
import { getSession } from "@/lib/auth"
import { getSessionStore } from "@/lib/store"
import { prisma } from "@/lib/prisma"
import type { AdjustmentDto, ProductDto, StockEntryDto } from "@/components/products/product-manager"
import { ProductManager } from "@/components/products/product-manager"

const productSelectBase = {
  id: true,
  name: true,
  sku: true,
  description: true,
  imageUrl: true,
  sellPrice: true,
  stock: true,
  stockMode: true,
  isActive: true,
} as const

const adjustmentSelectBase = {
  id: true,
  reason: true,
  quantity: true,
  note: true,
  createdAt: true,
  product: { select: { name: true } },
} as const

const stockEntrySelectBase = {
  id: true,
  quantity: true,
  note: true,
  createdAt: true,
  product: { select: { name: true, sku: true } },
} as const

async function ProductsContent() {
  const session = await getSession()
  if (!session) redirect("/login")

  const store = await getSessionStore(session)
  if (!store) redirect("/login")

  const hppVisible = session.role === "OWNER" || !store.hideHppFromManager

  const [productsRaw, adjustmentsRaw, stockEntriesRaw] = await Promise.all([
    hppVisible
      ? prisma.product.findMany({
          where: { storeId: session.storeId },
          orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
          select: { ...productSelectBase, costPrice: true },
        })
      : prisma.product.findMany({
          where: { storeId: session.storeId },
          orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
          select: productSelectBase,
        }),
    hppVisible
      ? prisma.stockAdjustment.findMany({
          where: { storeId: session.storeId },
          orderBy: { createdAt: "desc" },
          take: 8,
          select: { ...adjustmentSelectBase, unitCost: true, totalLoss: true },
        })
      : prisma.stockAdjustment.findMany({
          where: { storeId: session.storeId },
          orderBy: { createdAt: "desc" },
          take: 8,
          select: adjustmentSelectBase,
        }),
    prisma.stockEntry.findMany({
      where: { storeId: session.storeId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: stockEntrySelectBase,
    }),
  ])

  const products: ProductDto[] = productsRaw.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    description: product.description,
    imageUrl: product.imageUrl,
    sellPrice: product.sellPrice,
    stock: product.stock,
    stockMode: product.stockMode,
    isActive: product.isActive,
    ...("costPrice" in product ? { costPrice: product.costPrice as number | undefined } : {}),
  }))

  const adjustments: AdjustmentDto[] = adjustmentsRaw.map((adjustment) => ({
    id: adjustment.id,
    productName: adjustment.product.name,
    reason: adjustment.reason as AdjustmentDto["reason"],
    quantity: adjustment.quantity,
    note: adjustment.note,
    createdAt: adjustment.createdAt,
    ...("totalLoss" in adjustment ? { totalLoss: adjustment.totalLoss as number } : {}),
  }))

  const stockEntries: StockEntryDto[] = stockEntriesRaw.map((entry) => ({
    id: entry.id,
    productName: entry.product.name,
    sku: entry.product.sku,
    quantity: entry.quantity,
    note: entry.note,
    createdAt: entry.createdAt,
  }))

  return (
    <ProductManager products={products} adjustments={adjustments} stockEntries={stockEntries} hppVisible={hppVisible} />
  )
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Memuat produk…</p>}>
      <ProductsContent />
    </Suspense>
  )
}