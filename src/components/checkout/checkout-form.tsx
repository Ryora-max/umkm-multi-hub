"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useActionState } from "react"
import { createInvoiceAction, type InvoiceResult } from "@/lib/invoice.actions"
import { clearCart, useCartLines } from "@/components/cart/cart-client"
import { formatIDR } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export type CheckoutProduct = {
  id: string
  name: string
  sellPrice: number
  stock: number
  stockMode: "READY_STRICT" | "AUTO_PO" | "FULL_PO"
}

type Props = {
  storeSlug: string
  storeName: string
  bankLabel: string | null
  qrisImageUrl: string | null
  products: CheckoutProduct[]
}

export function CheckoutForm({ storeSlug, storeName, bankLabel, qrisImageUrl, products }: Props) {
  const [state, formAction, pending] = useActionState<InvoiceResult, FormData>(createInvoiceAction, undefined)
  const router = useRouter()
  const handled = useRef(false)

  const lines = useCartLines(storeSlug)
  const [paymentMethod, setPaymentMethod] = useState<"BANK_TRANSFER" | "QRIS_STATIC">("BANK_TRANSFER")

  useEffect(() => {
    if (state?.token && !handled.current) {
      handled.current = true
      clearCart(storeSlug)
      router.push(`/order/${state.token}`)
    }
  }, [state, storeSlug, router])

  const detail = lines
    .map((line) => {
      const product = products.find((p) => p.id === line.productId)
      return product ? { ...line, product } : null
    })
    .filter((line): line is { productId: string; quantity: number; product: CheckoutProduct } => line !== null)

  const subtotal = detail.reduce((sum, line) => sum + line.product.sellPrice * line.quantity, 0)
  const cartJson = JSON.stringify(detail.map((line) => ({ productId: line.productId, quantity: line.quantity })))

  if (detail.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Keranjang kosong</CardTitle>
          <CardDescription>Tambahkan produk dari etalase sebelum checkout.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => router.push(`/toko/${storeSlug}`)}>
            Kembali ke Etalase
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Data Pembeli</CardTitle>
          <CardDescription>
            Checkout untuk {storeName}. Tanpa COD, hanya transfer bank atau QRIS statis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="storeSlug" value={storeSlug} />
            <input type="hidden" name="cart" value={cartJson} />

            <div className="flex flex-col gap-2">
              <Label htmlFor="buyerName">Nama</Label>
              <Input id="buyerName" name="buyerName" required minLength={2} placeholder="Nama penerima" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="buyerWhatsApp">Nomor WhatsApp</Label>
              <Input
                id="buyerWhatsApp"
                name="buyerWhatsApp"
                type="tel"
                required
                placeholder="081234567890"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="buyerAddress">Alamat / Catatan</Label>
              <textarea
                id="buyerAddress"
                name="buyerAddress"
                rows={3}
                maxLength={300}
                placeholder="Alamat pengiriman atau catatan pesanan"
                className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">Metode Bayar</legend>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="BANK_TRANSFER"
                  checked={paymentMethod === "BANK_TRANSFER"}
                  onChange={() => setPaymentMethod("BANK_TRANSFER")}
                />
                Transfer Bank {bankLabel ? <span className="text-muted-foreground">({bankLabel})</span> : null}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="QRIS_STATIC"
                  checked={paymentMethod === "QRIS_STATIC"}
                  onChange={() => setPaymentMethod("QRIS_STATIC")}
                  disabled={!qrisImageUrl}
                />
                Scan QRIS Statis {qrisImageUrl ? null : <span className="text-muted-foreground">(belum tersedia)</span>}
              </label>
            </fieldset>

            <label className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-50/50 p-3 text-xs dark:bg-amber-950/20">
              <input type="checkbox" name="agreeRefund" className="mt-0.5 size-4" required />
              <span>
                Saya menyetujui pesanan yang sudah dibayar bersifat satu arah dan tidak dapat
                dibatalkan/refund.
              </span>
            </label>

            {state?.error ? (
              <p className="text-sm text-destructive" role="alert">
                {state.error}
              </p>
            ) : null}

            <Button type="submit" disabled={pending}>
              {pending ? "Memproses…" : "Buat Pesanan"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Total final + 3 digit kode unik dihitung ulang di server dari harga database.
            </p>
          </form>
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Ringkasan Pesanan</CardTitle>
          <CardDescription>Nominal sementara sebelum kode unik ditambahkan server.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <ul className="divide-y">
            {detail.map((line) => (
              <li key={line.productId} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{line.product.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {line.quantity} × {formatIDR(line.product.sellPrice)}
                  </p>
                </div>
                <span>{formatIDR(line.product.sellPrice * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t pt-2 font-semibold">
            <span>Subtotal</span>
            <span>{formatIDR(subtotal)}</span>
          </div>
          <p className="text-xs text-muted-foreground">
            + 3 digit kode unik akan ditambahkan otomatis oleh server.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
