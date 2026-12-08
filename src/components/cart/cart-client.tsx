// src/components/cart/cart-client.tsx
// Keranjang belanja & riwayat token pesanan pembeli anonim, disimpan di localStorage.
// Dibaca lewat useSyncExternalStore agar aman untuk SSR dan reaktif antar komponen.
"use client"

import Link from "next/link"
import { useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { HistoryIcon, PlusIcon, ShoppingCartIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { formatIDR } from "@/lib/format"

export type CartProduct = {
  id: string
  name: string
  sellPrice: number
  stock: number
  stockMode: "READY_STRICT" | "AUTO_PO" | "FULL_PO"
  imageUrl: string | null
}

export type CartLine = { productId: string; quantity: number }

export type StoredOrder = { token: string; code: string; storeSlug: string; storeName: string }

const CART_EVENT = "toko-cart-updated"
const EMPTY: never[] = []

function cartKey(slug: string) {
  return `toko_cart_${slug}`
}

const snapshotCache = new Map<string, { raw: string; value: unknown[] }>()

function readList<T>(key: string): T[] {
  if (typeof window === "undefined") return EMPTY as unknown as T[]
  const raw = localStorage.getItem(key) ?? "[]"
  const cached = snapshotCache.get(key)
  if (cached && cached.raw === raw) return cached.value as T[]
  let value: unknown[] = []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) value = parsed
  } catch {
    value = []
  }
  snapshotCache.set(key, { raw, value })
  return value as T[]
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener(CART_EVENT, onStoreChange)
  window.addEventListener("storage", onStoreChange)
  return () => {
    window.removeEventListener(CART_EVENT, onStoreChange)
    window.removeEventListener("storage", onStoreChange)
  }
}

function useStoredList<T>(key: string): T[] {
  return useSyncExternalStore(
    subscribe,
    () => readList<T>(key),
    () => EMPTY as unknown as T[]
  )
}

export function useCartLines(slug: string): CartLine[] {
  return useStoredList<CartLine>(cartKey(slug))
}

function notify() {
  window.dispatchEvent(new Event(CART_EVENT))
}

function saveCart(slug: string, lines: CartLine[]) {
  localStorage.setItem(cartKey(slug), JSON.stringify(lines))
  notify()
}

function addToCart(slug: string, productId: string, quantity: number) {
  const lines = readList<CartLine>(cartKey(slug)).map((line) => ({ ...line }))
  const existing = lines.find((line) => line.productId === productId)
  if (existing) existing.quantity += quantity
  else lines.push({ productId, quantity })
  saveCart(slug, lines)
}

export function clearCart(slug: string) {
  localStorage.removeItem(cartKey(slug))
  notify()
}

export function saveOrderToken(order: StoredOrder) {
  if (typeof window === "undefined") return
  try {
    const existing = loadOrderTokens()
    if (existing.some((item) => item.token === order.token)) return
    localStorage.setItem("toko_orders", JSON.stringify([order, ...existing].slice(0, 20)))
    notify()
  } catch {
    // localStorage penuh/diblokir: abaikan, pembeli masih bisa mencatat kode invoice.
  }
}

export function loadOrderTokens(): StoredOrder[] {
  return readList<StoredOrder>("toko_orders").map((order) => ({ ...order }))
}

export function StoreCart({ slug, products }: { slug: string; products: CartProduct[] }) {
  const lines = useCartLines(slug)
  const [open, setOpen] = useState(false)
  const router = useRouter()

  const totalItems = lines.reduce((sum, line) => sum + line.quantity, 0)
  const detail = lines.map((line) => ({
    ...line,
    product: products.find((product) => product.id === line.productId),
  }))
  const totalPrice = detail.reduce(
    (sum, line) => sum + (line.product ? line.product.sellPrice * line.quantity : 0),
    0
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <ShoppingCartIcon />
        Keranjang
        {totalItems > 0 ? (
          <span className="ml-1 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
            {totalItems}
          </span>
        ) : null}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keranjang Belanja</DialogTitle>
          <DialogDescription>Periksa pesanan Anda, lalu lanjutkan ke checkout.</DialogDescription>
        </DialogHeader>

        {detail.length === 0 ? (
          <p className="text-sm text-muted-foreground">Keranjang masih kosong.</p>
        ) : (
          <div className="flex flex-col gap-3">
            <ul className="divide-y">
              {detail.map((line) => (
                <li key={line.productId} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {line.product?.name ?? "Produk tidak tersedia"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {line.quantity} × {line.product ? formatIDR(line.product.sellPrice) : "-"}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Hapus ${line.product?.name ?? "produk"}`}
                    onClick={() => {
                      const next = readList<CartLine>(cartKey(slug)).filter(
                        (item) => item.productId !== line.productId
                      )
                      saveCart(slug, next)
                    }}
                  >
                    <Trash2Icon />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>Subtotal</span>
              <span>{formatIDR(totalPrice)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Harga final dan 3 digit kode unik dihitung ulang di server saat checkout.
            </p>
            <Button
              disabled={detail.some((line) => !line.product)}
              onClick={() => router.push(`/checkout?store=${encodeURIComponent(slug)}`)}
            >
              Lanjut ke Checkout
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function AddToCartButton({ slug, product }: { slug: string; product: CartProduct }) {
  const [added, setAdded] = useState(false)
  const disabled = product.stockMode === "READY_STRICT" && product.stock <= 0

  return (
    <Button
      size="sm"
      disabled={disabled}
      onClick={() => {
        addToCart(slug, product.id, 1)
        setAdded(true)
        window.setTimeout(() => setAdded(false), 1200)
      }}
    >
      <PlusIcon />
      {disabled ? "Stok Habis" : added ? "Ditambahkan" : "Keranjang"}
    </Button>
  )
}

export function OrderHistory() {
  const orders = useStoredList<StoredOrder>("toko_orders")

  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <HistoryIcon />
        Riwayat Pesanan
        {orders.length > 0 ? (
          <span className="ml-1 rounded-full bg-secondary px-1.5 text-xs">{orders.length}</span>
        ) : null}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Riwayat Pesanan</DialogTitle>
          <DialogDescription>
            Pesanan dari perangkat ini. Untuk perangkat lain, gunakan halaman Cari Pesanan.
          </DialogDescription>
        </DialogHeader>
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada pesanan tersimpan di perangkat ini.</p>
        ) : (
          <ul className="divide-y">
            {orders.map((order) => (
              <li key={order.token} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{order.code}</p>
                  <p className="truncate text-xs text-muted-foreground">{order.storeName}</p>
                </div>
                <Button size="sm" variant="outline" render={<Link href={`/order/${order.token}`} />}>
                  Lacak
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
