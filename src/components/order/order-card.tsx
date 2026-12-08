"use client"

import { useActionState, useEffect, useState } from "react"
import { RefreshCwIcon, CopyIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CopyButton } from "@/components/copy-button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { saveOrderToken } from "@/components/cart/cart-client"
import { uploadPaymentProofAction } from "@/lib/invoice.actions"
import { formatIDR } from "@/lib/format"

type Order = {
  id: string
  code: string
  buyerName: string
  buyerWhatsApp: string
  buyerAddress: string | null
  paymentMethod: string
  subtotal: number
  total: number
  paymentCode: string
  status: "UNPAID" | "PAID" | "COMPLETED" | "EXPIRED" | "VOID"
  expiresAt: Date
  paidAt: Date | null
  completedAt: Date | null
  paymentProofUrl: string | null
  createdAt: Date
  items: {
    productName: string
    quantity: number
    unitPrice: number
    itemStatus: "READY" | "PO"
  }[]
  store: {
    slug: string
    name: string
    sellerWhatsApp: string
    bankName: string | null
    bankAccountNumber: string | null
    bankAccountName: string | null
    qrisImageUrl: string | null
  }
}

function statusInfo(status: string) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    UNPAID: { label: "Menunggu Pembayaran", variant: "outline" },
    PAID: { label: "Lunas & Diproses", variant: "secondary" },
    COMPLETED: { label: "Selesai", variant: "default" },
    EXPIRED: { label: "Kedaluwarsa", variant: "destructive" },
    VOID: { label: "Dibatalkan", variant: "destructive" },
  }
  return map[status] ?? { label: status, variant: "secondary" }
}

function CountdownTimer({ expiresAt, initialRemainingMs }: { expiresAt: Date; initialRemainingMs: number }) {
  const [remaining, setRemaining] = useState(initialRemainingMs)

  useEffect(() => {
    const id = setInterval(() => {
      setRemaining(Math.max(0, expiresAt.getTime() - Date.now()))
    }, 1000)
    return () => clearInterval(id)
  }, [expiresAt, initialRemainingMs])

  const totalSeconds = Math.max(0, Math.floor(remaining / 1000))
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60

  if (remaining <= 0) {
    return <span className="text-destructive font-mono">Pesanan kedaluwarsa</span>
  }
  return (
    <span className="font-mono text-sm">
      Kedaluwarsa dalam {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
    </span>
  )
}

function waLink(number: string, text: string) {
  const digits = number.replace(/\D/g, "").replace(/^0/, "62")
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

type OrderCardProps = {
  order: Order
  token: string
  initialRemainingMs: number
}

function ProofUploadForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(uploadPaymentProofAction, undefined)
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="token" value={token} />
      <label className="text-sm font-medium" htmlFor="proof">
        Unggah bukti pembayaran
      </label>
      <input
        id="proof"
        name="proof"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        required
        className="text-sm"
      />
      {state?.error ? (
        <p className="text-sm text-destructive" role="alert">{state.error}</p>
      ) : null}
      {state?.success ? (
        <p className="text-sm text-emerald-600 dark:text-emerald-400" role="status">{state.success}</p>
      ) : null}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Mengunggah…" : "Kirim Bukti"}
      </Button>
    </form>
  )
}

export default function OrderPage({
  order,
  token,
  initialRemainingMs,
}: OrderCardProps) {
  useEffect(() => {
    saveOrderToken({
      token,
      code: order.code,
      storeSlug: order.store.slug,
      storeName: order.store.name,
    })
  }, [token, order.code, order.store.slug, order.store.name])

  const { label: statusLabel, variant: statusVariant } = statusInfo(order.status)
  const isFinal = order.status !== "UNPAID"

  const itemLines = order.items
    .map(
      (item) =>
        `- ${item.quantity}x ${item.productName} (${item.itemStatus === "PO" ? "Pre-Order" : "Ready Stock"}) · ${formatIDR(item.unitPrice * item.quantity)}`
    )
    .join("\n")

  const waText = `Halo ${order.store.name}, saya ingin konfirmasi pembayaran:\nKode Invoice: ${order.code}\nPesanan:\n${itemLines}\nTotal: ${formatIDR(order.total)} (kode unik ${order.paymentCode})\nLink pesanan: ${typeof window !== "undefined" ? window.location.origin + "/order/" + token : ""}`

  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-8">
      <div className="flex flex-col lg:flex-row gap-6">
        <div className="flex-1">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-xl">Pesanan #{order.code}</CardTitle>
                <CardDescription>
                  {order.store.name} · Dibuat {order.createdAt.toLocaleDateString("id-ID")}
                </CardDescription>
              </div>
              <Badge variant={statusVariant}>
                {statusLabel}
                {isFinal ? "" : <CountdownTimer expiresAt={order.expiresAt} initialRemainingMs={initialRemainingMs} />}
              </Badge>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground">Nama Pembeli</p>
                <p className="font-medium">{order.buyerName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">WhatsApp</p>
                <p className="font-medium">{order.buyerWhatsApp}</p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-muted-foreground">Alamat / Catatan</p>
                <p className="font-medium">{order.buyerAddress ?? "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Metode Bayar</p>
                <p className="font-medium">
                  {order.paymentMethod === "BANK_TRANSFER" ? "Transfer Bank" : "QRIS Statis"}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-muted-foreground">Pembayaran</p>
                <div className="rounded-lg border p-3">
                  {order.paymentMethod === "BANK_TRANSFER" && order.store.bankAccountNumber ? (
                    <div className="flex flex-col gap-1">
                      <p className="font-medium text-sm">
                        {order.store.bankName} · {order.store.bankAccountNumber}
                      </p>
                      <p className="text-sm text-muted-foreground">a.n. {order.store.bankAccountName}</p>
                      <p className="text-xs text-muted-foreground">
                        Bayarkan total {formatIDR(order.total)} (kode unik {order.paymentCode})
                      </p>
                      <CopyButton value={order.store.bankAccountNumber} label="nomor rekening" />
                    </div>
                  ) : order.paymentMethod === "QRIS_STATIC" && order.store.qrisImageUrl ? (
                    <div className="flex flex-col gap-2">
                      <p className="font-medium text-sm">Scan QRIS Statis</p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={order.store.qrisImageUrl}
                        alt={`QRIS ${order.store.name}`}
                        className="size-40 rounded-lg border bg-white object-contain p-2"
                      />
                      <p className="text-xs text-muted-foreground">
                        Bayarkan total {formatIDR(order.total)} (kode unik {order.paymentCode})
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Informasi pembayaran belum tersedia.</p>
                  )}
                </div>
              </div>
            </CardContent>

            <div className="border-t pt-4">
              <h3 className="text-sm font-semibold mb-2">Barang Pesanan</h3>
              <ul className="space-y-1 text-sm">
                {order.items.map((item) => (
                  <li key={`${item.productName}-${item.quantity}`} className="flex justify-between">
                    <span>{item.quantity}x {item.productName}</span>
                    <span>{formatIDR(item.unitPrice * item.quantity)}</span>
                  </li>
                ))}
                <li className="mt-2 border-t pt-1 font-semibold flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatIDR(order.subtotal)}</span>
                </li>
                <li className="mt-1 flex justify-between text-destructive font-semibold">
                  <span>Total Tagihan</span>
                  <span>{formatIDR(order.total)} <span className="text-xs font-normal text-muted-foreground">(termasuk kode unik {order.paymentCode})</span></span>
                </li>
              </ul>
            </div>

            <CardFooter className="pt-4">
              <p className="text-xs text-muted-foreground">
                Pesanan satu arah: setelah dibayar tidak dapat dibatalkan/refund.
              </p>
            </CardFooter>
          </Card>
        </div>

        <div className="w-full lg:w-[360px] shrink-0">
          <Card>
            <CardHeader>
              <CardTitle>Konfirmasi ke Penjual</CardTitle>
              <CardDescription>
                Klik tombol di bawah untuk membuka WhatsApp penjual dengan rincian otomatis.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Kode invoice otomatis disertakan ke pesan WhatsApp.
              </p>
              <Button
                className="w-full"
                onClick={() => {
                  window.open(waLink(order.store.sellerWhatsApp, waText), "_blank", "noreferrer")
                }}
              >
                <RefreshCwIcon />
                Konfirmasi ke WhatsApp
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href)
                }}
              >
                <CopyIcon />
                Salin Link Pesanan
              </Button>
            </CardContent>
          </Card>
          {order.status === "UNPAID" && (
            <Card>
              <CardHeader>
                <CardTitle>Bukti Pembayaran</CardTitle>
                <CardDescription>
                  Unggah foto struk transfer / layar QRIS untuk konfirmasi penjual.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ProofUploadForm token={token} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
