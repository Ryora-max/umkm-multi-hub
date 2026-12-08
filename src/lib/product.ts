// src/lib/product.ts
// Label mode stok, ambang stok menipis, dan badge status produk.
import type { StockMode } from "@prisma/client"

export const LOW_STOCK_THRESHOLD = 5

export const STOCK_MODE_OPTIONS: { value: StockMode; label: string; hint: string }[] = [
  {
    value: "READY_STRICT",
    label: "Ready Stock Ketat",
    hint: "Hanya bisa dijual jika stok fisik tersedia.",
  },
  {
    value: "AUTO_PO",
    label: "Auto-PO saat Stok Habis",
    hint: "Otomatis menjadi Pre-Order saat stok habis.",
  },
  {
    value: "FULL_PO",
    label: "Full PO",
    hint: "Semua pesanan selalu Pre-Order.",
  },
]

export function stockModeLabel(mode: StockMode): string {
  return STOCK_MODE_OPTIONS.find((option) => option.value === mode)?.label ?? mode
}

export type StockStatusTone = "ready" | "low" | "out" | "po"

export type StockStatus = { tone: StockStatusTone; label: string }

export function getStockStatus(stock: number, stockMode: StockMode): StockStatus {
  if (stockMode === "FULL_PO" || (stockMode === "AUTO_PO" && stock <= 0)) {
    return { tone: "po", label: "Pre-Order (PO)" }
  }
  if (stock <= 0) return { tone: "out", label: "Stok Habis" }
  if (stock <= LOW_STOCK_THRESHOLD) return { tone: "low", label: "Stok Menipis" }
  return { tone: "ready", label: "Ready Stock" }
}
