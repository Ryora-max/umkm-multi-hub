"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useActionState } from "react"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  DownloadIcon,
  MessageCircleIcon,
  PackageCheckIcon,
  PlusIcon,
  PrinterIcon,
  ShoppingBagIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react"
import type { InvoiceStatus, StockMode } from "@prisma/client"
import {
  completeInvoiceAction,
  confirmInvoicePaidAction,
  createOfflineSaleAction,
  exportOrdersCsvAction,
  printReceiptAction,
  voidInvoiceAction,
  type OrderDto,
  type OrderResult,
} from "@/lib/order.actions"
import { formatIDR } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export type SaleProduct = {
  id: string
  name: string
  sellPrice: number
  stock: number
  stockMode: StockMode
}

type Props = {
  orders: OrderDto[]
  storeName: string
  saleProducts: SaleProduct[]
  filter: { status: string; search: string }
}

const ORDER_STATUSES: { value: InvoiceStatus; label: string }[] = [
  { value: "UNPAID", label: "Menunggu Bayar" },
  { value: "PAID", label: "Lunas & Diproses" },
  { value: "COMPLETED", label: "Selesai" },
  { value: "EXPIRED", label: "Kedaluwarsa" },
  { value: "VOID", label: "Dibatalkan" },
]

const STATUS_META: Record<InvoiceStatus, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  UNPAID: { label: "Menunggu Bayar", variant: "outline" },
  PAID: { label: "Lunas & Diproses", variant: "secondary" },
  COMPLETED: { label: "Selesai", variant: "default" },
  EXPIRED: { label: "Kedaluwarsa", variant: "destructive" },
  VOID: { label: "Dibatalkan", variant: "destructive" },
}

const PAYMENT_LABEL: Record<string, string> = {
  BANK_TRANSFER: "Transfer Bank",
  QRIS_STATIC: "QRIS",
  OFFLINE_MANUAL: "Tunai / Offline",
}

function CompleteDialog({
  order,
  open,
  onOpenChange,
}: {
  order: OrderDto | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [state, formAction, pending] = useActionState(completeInvoiceAction, undefined)
  const router = useRouter()
  const handled = useRef(false)

  useEffect(() => {
    if (state?.success && !handled.current) {
      handled.current = true
      router.refresh()
      onOpenChange(false)
    }
  }, [state, router, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Selesaikan Pesanan {order?.code}</DialogTitle>
          <DialogDescription>Barang sudah dikirim atau diambil pembeli.</DialogDescription>
        </DialogHeader>
        {order ? (
          <div className="flex flex-col gap-4">
            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <p className="font-medium">{order.buyerName}</p>
              <p className="text-muted-foreground">
                {order.buyerWhatsApp} · Total {formatIDR(order.total)}
              </p>
            </div>
            <form action={formAction} className="flex flex-col gap-3">
              <input type="hidden" name="invoiceId" value={order.id} />
              <StatusMessage result={state} />
              <Button type="submit" disabled={pending}>
                <PackageCheckIcon />
                {pending ? "Memproses…" : "Tandai Selesai"}
              </Button>
            </form>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function StatusMessage({ result }: { result: OrderResult }) {
  if (!result) return null
  if (result.error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {result.error}
      </p>
    )
  }
  if (result.success) {
    return (
      <p className="flex items-center gap-1 text-sm text-emerald-600 dark:text-emerald-400" role="status">
        <CheckCircle2Icon className="size-4" />
        {result.success}
      </p>
    )
  }
  return null
}

function waLink(number: string, text: string) {
  const digits = number.replace(/\D/g, "").replace(/^0/, "62")
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

function WaUpdateButton({ order, storeName }: { order: OrderDto; storeName: string }) {
  const send = () => {
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    const text = [
      `Halo ${order.buyerName}, update pesanan ${order.code} dari ${storeName}.`,
      `Status: ${STATUS_META[order.status].label}.`,
      order.status === "UNPAID"
        ? `Total tagihan ${formatIDR(order.total)} (termasuk kode unik ${order.paymentCode ?? "-"}).`
        : `Total: ${formatIDR(order.total)}.`,
      `Cek detail: ${origin}/order/${order.trackingToken}`,
    ].join("\n")
    window.open(waLink(order.buyerWhatsApp, text), "_blank", "noreferrer")
  }

  return (
    <Button size="sm" variant="outline" onClick={send}>
      <MessageCircleIcon />
      Update WA
    </Button>
  )
}

function ConfirmPaidDialog({
  order,
  open,
  onOpenChange,
}: {
  order: OrderDto | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [state, formAction, pending] = useActionState(confirmInvoicePaidAction, undefined)
  const router = useRouter()
  const handled = useRef(false)

  useEffect(() => {
    if (state?.success && !handled.current) {
      handled.current = true
      router.refresh()
      onOpenChange(false)
    }
  }, [state, router, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Konfirmasi Lunas {order?.code}</DialogTitle>
          <DialogDescription>Pastikan pembayaran benar-benar sudah masuk.</DialogDescription>
        </DialogHeader>
        {order ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div>
                <p className="font-medium text-destructive">Pastikan nominal sudah masuk di mutasi rekening / QRIS.</p>
                <p className="mt-1 text-muted-foreground">
                  Total tagihan <span className="font-semibold">{formatIDR(order.total)}</span>{" "}
                  (termasuk 3 digit kode unik <span className="font-semibold">{order.paymentCode ?? "-"}</span>).
                  Pastikan angka ini persis tercatat sebelum menekan tombol.
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Stok fisik produk akan otomatis terpotong saat dikonfirmasi. Jika stok tidak mencukupi,
              item tercatat sebagai antrean PO.
            </p>
            <form action={formAction} className="flex flex-col gap-3">
              <input type="hidden" name="invoiceId" value={order.id} />
              <StatusMessage result={state} />
              <Button type="submit" disabled={pending}>
                {pending ? "Memproses…" : "Ya, Konfirmasi Lunas"}
              </Button>
            </form>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function VoidDialog({
  order,
  open,
  onOpenChange,
}: {
  order: OrderDto | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [state, formAction, pending] = useActionState(voidInvoiceAction, undefined)
  const router = useRouter()
  const handled = useRef(false)

  useEffect(() => {
    if (state?.success && !handled.current) {
      handled.current = true
      router.refresh()
      onOpenChange(false)
    }
  }, [state, router, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Koreksi Salah Klik (Void) {order?.code}</DialogTitle>
          <DialogDescription>Batalkan status lunas dan kembalikan stok.</DialogDescription>
        </DialogHeader>
        {order ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
              <p className="text-muted-foreground">
                Invoice <span className="font-semibold">{order.code}</span> akan berubah menjadi{" "}
                <span className="font-semibold">Dibatalkan</span> dan stok fisik yang telah terpotong
                akan dikembalikan. Gunakan hanya bila tombol lunas tertekan keliru.
              </p>
            </div>
            <form action={formAction} className="flex flex-col gap-3">
              <input type="hidden" name="invoiceId" value={order.id} />
              <StatusMessage result={state} />
              <Button type="submit" variant="destructive" disabled={pending}>
                {pending ? "Memproses…" : "Ya, Void & Kembalikan Stok"}
              </Button>
            </form>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function OfflineSaleDialog({
  open,
  onOpenChange,
  saleProducts,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  saleProducts: SaleProduct[]
}) {
  const [state, formAction, pending] = useActionState(createOfflineSaleAction, undefined)
  const router = useRouter()
  const handled = useRef(false)
  const [rows, setRows] = useState<{ productId: string; quantity: string }[]>([
    { productId: saleProducts[0]?.id ?? "", quantity: "1" },
  ])

  useEffect(() => {
    if (state?.success && !handled.current) {
      handled.current = true
      setRows([{ productId: saleProducts[0]?.id ?? "", quantity: "1" }])
      router.refresh()
      onOpenChange(false)
    }
  }, [state, router, onOpenChange, saleProducts])

  const items = rows
    .map((row) => {
      const product = saleProducts.find((p) => p.id === row.productId)
      const quantity = Number(row.quantity)
      return product && Number.isInteger(quantity) && quantity > 0
        ? { productId: product.id, quantity, product }
        : null
    })
    .filter((item): item is { productId: string; quantity: number; product: SaleProduct } => item !== null)

  const subtotal = items.reduce((sum, item) => sum + item.product.sellPrice * item.quantity, 0)
  const itemsJson = JSON.stringify(items.map((item) => ({ productId: item.productId, quantity: item.quantity })))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Catat Penjualan Offline</DialogTitle>
          <DialogDescription>
            Transaksi tunai/langsung. Stok langsung terpotong dan omzet menyatu dengan penjualan online.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="items" value={itemsJson} />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="offlineName">Nama Pembeli</Label>
              <Input id="offlineName" name="buyerName" required placeholder="Nama pelanggan" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="offlineWa">Nomor WhatsApp</Label>
              <Input id="offlineWa" name="buyerWhatsApp" type="tel" required placeholder="081234567890" />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>Item Produk</Label>
            {rows.map((row, index) => {
              const product = saleProducts.find((p) => p.id === row.productId)
              return (
                <div key={index} className="flex gap-2">
                  <select
                    aria-label={`Produk baris ${index + 1}`}
                    value={row.productId}
                    onChange={(event) =>
                      setRows((prev) =>
                        prev.map((r, i) => (i === index ? { ...r, productId: event.target.value } : r))
                      )
                    }
                    className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <option value="">Pilih produk…</option>
                    {saleProducts.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name} · {formatIDR(option.sellPrice)} · stok {option.stock}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    value={row.quantity}
                    onChange={(event) =>
                      setRows((prev) =>
                        prev.map((r, i) => (i === index ? { ...r, quantity: event.target.value } : r))
                      )
                    }
                    className="w-20"
                    aria-label={`Jumlah baris ${index + 1}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Hapus baris"
                    disabled={rows.length === 1}
                    onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
                  >
                    <Trash2Icon />
                  </Button>
                  {product && product.stockMode === "READY_STRICT" && Number(row.quantity) > product.stock ? (
                    <span className="sr-only">Stok kurang, item menjadi PO</span>
                  ) : null}
                </div>
              )
            })}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setRows((prev) => [...prev, { productId: saleProducts[0]?.id ?? "", quantity: "1" }])
              }
            >
              <PlusIcon />
              Tambah Item
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="offlineNotes">Catatan (opsional)</Label>
            <Input id="offlineNotes" name="notes" placeholder="Contoh: ambil di tempat" />
          </div>

          <div className="flex items-center justify-between border-t pt-3 text-sm font-semibold">
            <span>Total Tunai</span>
            <span>{formatIDR(subtotal)}</span>
          </div>

          <StatusMessage result={state} />
          <Button type="submit" disabled={pending || items.length === 0}>
            {pending ? "Menyimpan…" : "Simpan Penjualan"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

async function handleExportCsv(filter: { status: string; search: string }) {
  const fd = new FormData()
  fd.set("range", "month")
  if (filter.status) fd.set("status", filter.status)
  if (filter.search) fd.set("search", filter.search)
  const result = await exportOrdersCsvAction(undefined, fd)
  if (!result?.csv) return
  const blob = new Blob(["\uFEFF" + result.csv], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = "pesanan-30-hari.csv"
  a.click()
  URL.revokeObjectURL(url)
}

async function handlePrintReceipt(order: OrderDto, storeName: string) {
  const fd = new FormData()
  fd.set("invoiceId", order.id)
  fd.set("storeName", storeName)
  const result = await printReceiptAction(undefined, fd)
  if (!result?.text) {
    window.alert(result?.error ?? "Gagal mencetak struk.")
    return
  }

  // Buka jendela cetak dengan struk rata-tengah monospace.
  const w = window.open("", "_blank", "width=400,height=600")
  if (!w) {
    window.alert("Browser memblokir pop-up. Izinkan lalu coba lagi.")
    return
  }
  w.document.write(
    `<html><head><title>Struk ${order.code}</title><style>body{font-family:monospace;white-space:pre-wrap;margin:16px} </style></head><body><pre>${result.text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")}</pre><script>window.onload=()=>{window.print();setTimeout(()=>window.close(),500)}<\/script></body></html>`
  )
  w.document.close()
}

export function OrderManager({ orders, storeName, saleProducts, filter }: Props) {
  const [confirmTarget, setConfirmTarget] = useState<OrderDto | null>(null)
  const [voidTarget, setVoidTarget] = useState<OrderDto | null>(null)
  const [completeTarget, setCompleteTarget] = useState<OrderDto | null>(null)
  const [offlineOpen, setOfflineOpen] = useState(false)

  const dateFormatter = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pesanan</h1>
          <p className="text-sm text-muted-foreground">
            Konfirmasi pembayaran, koreksi status, dan catat penjualan offline.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <form method="get" className="flex items-end gap-2">
            <select
              name="status"
              defaultValue={filter.status}
              className="h-8 min-w-[120px] rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="">Semua status</option>
              {ORDER_STATUSES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <Input
              name="search"
              defaultValue={filter.search}
              placeholder="Cari kode invoice / nomor WA"
              className="max-w-xs"
            />
            <Button type="submit" variant="outline" size="sm">
              Terapkan
            </Button>
          </form>
          <Button variant="outline" size="sm" onClick={() => handleExportCsv(filter)}>
            <DownloadIcon />
            Ekspor CSV
          </Button>
          <Button onClick={() => setOfflineOpen(true)}>
            <ShoppingBagIcon />
            Catat Penjualan Offline
          </Button>
        </div>
      </div>

      {orders.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Tidak ada pesanan</CardTitle>
            <CardDescription>
              Belum ada pesanan yang cocok dengan filter. Pesanan baru dari etalase akan muncul di sini.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Pembeli</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Bayar</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const meta = STATUS_META[order.status]
                  return (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs">{order.code}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{order.buyerName}</span>
                          <span className="text-xs text-muted-foreground">{order.buyerWhatsApp}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold">{formatIDR(order.total)}</span>
                          {order.paymentCode ? (
                            <span className="text-xs text-muted-foreground">kode {order.paymentCode}</span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">{PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {dateFormatter.format(order.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap justify-end gap-1">
                          {order.status === "UNPAID" ? (
                            <Button size="sm" onClick={() => setConfirmTarget(order)}>
                              <CheckCircle2Icon />
                              Konfirmasi Lunas
                            </Button>
                          ) : null}
                          {order.status === "PAID" ? (
                            <Button size="sm" onClick={() => setCompleteTarget(order)}>
                              <PackageCheckIcon />
                              Selesai
                            </Button>
                          ) : null}
                          {order.status === "PAID" || order.status === "COMPLETED" ? (
                            <Button size="sm" variant="destructive" onClick={() => setVoidTarget(order)}>
                              <Undo2Icon />
                              Void
                            </Button>
                          ) : null}
                          {order.paymentProofUrl ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => window.open(order.paymentProofUrl as string, "_blank")}
                            >
                              Bukti
                            </Button>
                          ) : null}
                          <WaUpdateButton order={order} storeName={storeName} />
                          <Button size="sm" variant="outline" onClick={() => handlePrintReceipt(order, storeName)}>
                            <PrinterIcon />
                            Struk
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <ConfirmPaidDialog
        order={confirmTarget}
        open={confirmTarget !== null}
        onOpenChange={(open) => !open && setConfirmTarget(null)}
      />
      <CompleteDialog
        order={completeTarget}
        open={completeTarget !== null}
        onOpenChange={(open) => !open && setCompleteTarget(null)}
      />
      <VoidDialog
        order={voidTarget}
        open={voidTarget !== null}
        onOpenChange={(open) => !open && setVoidTarget(null)}
      />
      <OfflineSaleDialog open={offlineOpen} onOpenChange={setOfflineOpen} saleProducts={saleProducts} />
    </div>
  )
}
