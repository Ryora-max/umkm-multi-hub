"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useActionState } from "react"
import {
  CheckCircle2Icon,
  PencilIcon,
  PlusIcon,
  PackageMinusIcon,
  PackagePlusIcon,
  Trash2Icon,
  AlertTriangleIcon,
} from "lucide-react"
import type { StockMode } from "@prisma/client"
import {
  adjustStockAction,
  createProductAction,
  deleteProductAction,
  restockAction,
  updateProductAction,
  type ProductResult,
} from "@/lib/product.actions"
import { getStockStatus, STOCK_MODE_OPTIONS, stockModeLabel, LOW_STOCK_THRESHOLD } from "@/lib/product"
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

export type ProductDto = {
  id: string
  name: string
  sku: string | null
  description: string | null
  imageUrl: string | null
  sellPrice: number
  costPrice?: number
  stock: number
  stockMode: StockMode
  isActive: boolean
}

export type AdjustmentDto = {
  id: string
  productName: string
  reason: "HILANG" | "RUSAK"
  quantity: number
  totalLoss?: number
  note: string | null
  createdAt: Date
}

export type StockEntryDto = {
  id: string
  productName: string
  sku: string | null
  quantity: number
  note: string | null
  createdAt: Date
}

type Props = {
  products: ProductDto[]
  adjustments: AdjustmentDto[]
  stockEntries?: StockEntryDto[]
  hppVisible: boolean
}

function StatusMessage({ result }: { result: ProductResult }) {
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

function StockBadge({ stock, stockMode }: { stock: number; stockMode: StockMode }) {
  const status = getStockStatus(stock, stockMode)
  if (status.tone === "ready") {
    return <Badge className="bg-emerald-600 text-white">{status.label}</Badge>
  }
  if (status.tone === "low") {
    return (
      <Badge variant="outline" className="border-amber-500 text-amber-600 dark:text-amber-400">
        {status.label}
      </Badge>
    )
  }
  if (status.tone === "out") {
    return <Badge variant="destructive">{status.label}</Badge>
  }
  return <Badge variant="secondary">{status.label}</Badge>
}

function ProductForm({
  product,
  hppVisible,
  onDone,
}: {
  product?: ProductDto
  hppVisible: boolean
  onDone: () => void
}) {
  const isEdit = Boolean(product)
  const [state, formAction, pending] = useActionState(
    isEdit ? updateProductAction : createProductAction,
    undefined
  )
  const router = useRouter()
  const handled = useRef(false)

  useEffect(() => {
    if (state?.success && !handled.current) {
      handled.current = true
      router.refresh()
      onDone()
    }
  }, [state, router, onDone])

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {isEdit ? <input type="hidden" name="id" value={product!.id} /> : null}
      {isEdit ? (
        <input type="hidden" name="existingImageUrl" value={product!.imageUrl ?? ""} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="name">Nama Produk</Label>
          <Input id="name" name="name" defaultValue={product?.name ?? ""} required maxLength={100} />
        </div>

        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="sku">SKU (opsional)</Label>
          <Input
            id="sku"
            name="sku"
            defaultValue={product?.sku ?? ""}
            placeholder="MISAL: SNK-001"
            maxLength={30}
          />
          <p className="text-xs text-muted-foreground">Kode internal per toko — tampil di etalase kasir.</p>
        </div>

        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="description">Deskripsi Singkat</Label>
          <textarea
            id="description"
            name="description"
            defaultValue={product?.description ?? ""}
            rows={2}
            maxLength={300}
            className="w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            placeholder="Bahan, ukuran, atau catatan singkat"
          />
        </div>

        {hppVisible ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="costPrice">Harga Modal (HPP)</Label>
            <Input
              id="costPrice"
              name="costPrice"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              defaultValue={product?.costPrice ?? 0}
              required
            />
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <Label htmlFor="sellPrice">Harga Jual</Label>
          <Input
            id="sellPrice"
            name="sellPrice"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            defaultValue={product?.sellPrice ?? ""}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="stock">Stok Fisik</Label>
          <Input
            id="stock"
            name="stock"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            defaultValue={product?.stock ?? 0}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="stockMode">Mode Stok</Label>
          <select
            id="stockMode"
            name="stockMode"
            defaultValue={product?.stockMode ?? "READY_STRICT"}
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {STOCK_MODE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label htmlFor="imageUrl">Foto Produk</Label>
          <Input
            id="imageUrl"
            name="imageUrl"
            type="url"
            defaultValue={product?.imageUrl ?? ""}
            placeholder="https://contoh.com/foto.jpg atau kosongkan"
          />
          <Input
            id="productImage"
            name="productImage"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="file:mr-2"
          />
          <p className="text-xs text-muted-foreground">
            Unggah JPG/PNG/WebP maksimal 2MB, atau isi URL foto. Unggahan file diprioritaskan.
          </p>
          {isEdit && product?.imageUrl ? (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" name="removeImage" className="size-3.5" />
              Hapus foto produk saat ini
            </label>
          ) : null}
        </div>

        {isEdit ? (
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={product!.isActive}
              className="size-4"
            />
            Produk aktif (tampil di etalase)
          </label>
        ) : null}
      </div>

      <StatusMessage result={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Menyimpan…" : isEdit ? "Simpan Perubahan" : "Tambah Produk"}
      </Button>
    </form>
  )
}

function AdjustStockForm({
  product,
  hppVisible,
  onDone,
}: {
  product: ProductDto
  hppVisible: boolean
  onDone: () => void
}) {
  const [state, formAction, pending] = useActionState(adjustStockAction, undefined)
  const [quantity, setQuantity] = useState("1")
  const router = useRouter()
  const handled = useRef(false)

  useEffect(() => {
    if (state?.success && !handled.current) {
      handled.current = true
      router.refresh()
      onDone()
    }
  }, [state, router, onDone])

  const parsedQuantity = Number(quantity)
  const loss =
    hppVisible && product.costPrice !== undefined && Number.isFinite(parsedQuantity)
      ? parsedQuantity * product.costPrice
      : null

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="productId" value={product.id} />

      <div className="rounded-lg border bg-muted/40 p-3 text-sm">
        <p className="font-medium">{product.name}</p>
        <p className="text-muted-foreground">
          Stok fisik saat ini: {product.stock} · {stockModeLabel(product.stockMode)}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="reason">Alasan</Label>
          <select
            id="reason"
            name="reason"
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="HILANG">Hilang</option>
            <option value="RUSAK">Rusak</option>
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="quantity">Jumlah Dikurangi</Label>
          <Input
            id="quantity"
            name="quantity"
            type="number"
            min={1}
            max={product.stock}
            step={1}
            inputMode="numeric"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            required
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="note">Catatan (opsional)</Label>
        <Input id="note" name="note" placeholder="Contoh: pecah saat pengiriman" />
      </div>

      {hppVisible ? (
        <p className="text-sm">
          Total kerugian:{" "}
          <span className="font-semibold">{loss === null ? "-" : formatIDR(loss)}</span>{" "}
          <span className="text-xs text-muted-foreground">(jumlah × HPP)</span>
        </p>
      ) : null}

      <StatusMessage result={state} />
      <Button type="submit" variant="destructive" disabled={pending || product.stock === 0}>
        {pending ? "Menyimpan…" : "Catat Pengurangan Stok"}
      </Button>
      {product.stock === 0 ? (
        <p className="text-xs text-muted-foreground">Stok sudah 0, tidak ada yang bisa dikurangi.</p>
      ) : null}
    </form>
  )
}

function DeleteButton({ product }: { product: ProductDto }) {
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Hapus produk "${product.name}"?`)) return
        startTransition(async () => {
          const formData = new FormData()
          formData.set("id", product.id)
          const result = await deleteProductAction(undefined, formData)
          if (result?.error) window.alert(result.error)
          else router.refresh()
        })
      }}
    >
      <Trash2Icon />
      {pending ? "Menghapus…" : "Hapus"}
    </Button>
  )
}

const reasonLabel: Record<AdjustmentDto["reason"], string> = {
  HILANG: "Hilang",
  RUSAK: "Rusak",
}

function RestockForm({ product, onDone }: { product: ProductDto; onDone: () => void }) {
  const [state, formAction, pending] = useActionState(restockAction, undefined)
  const router = useRouter()
  const handled = useRef(false)

  useEffect(() => {
    if (state?.success && !handled.current) {
      handled.current = true
      router.refresh()
      onDone()
    }
  }, [state, router, onDone])

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="productId" value={product.id} />
      <div className="rounded-lg border bg-muted/40 p-3 text-sm">
        <p className="font-medium">{product.name}</p>
        <p className="text-muted-foreground">Stok saat ini: {product.stock}</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="restockQty">Jumlah Masuk</Label>
        <Input id="restockQty" name="quantity" type="number" min={1} step={1} inputMode="numeric" defaultValue={12} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="restockNote">Catatan supplier (opsional)</Label>
        <Input id="restockNote" name="note" placeholder="Contoh: kulakan pasar pagi" />
      </div>
      <StatusMessage result={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Menyimpan…" : "Tambah Stok"}
      </Button>
    </form>
  )
}

export function ProductManager({ products, adjustments, stockEntries, hppVisible }: Props) {
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<ProductDto | null>(null)
  const [adjusting, setAdjusting] = useState<ProductDto | null>(null)
  const [restocking, setRestocking] = useState<ProductDto | null>(null)
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<"all" | "active" | "low" | "po">("all")

  const dateFormatter = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  })

  const lowStockProducts = products.filter(
    (p) => p.isActive && p.stock <= LOW_STOCK_THRESHOLD && p.stockMode !== "FULL_PO"
  )

  const visible = products.filter((p) => {
    const q = query.trim().toLowerCase()
    const matchQ = !q || p.name.toLowerCase().includes(q) || (p.sku?.toLowerCase().includes(q) ?? false)
    const matchF =
      filter === "all" ? true :
      filter === "active" ? p.isActive :
      filter === "low" ? p.stock <= 5 && p.isActive :
      filter === "po" ? p.stockMode === "FULL_PO" || (p.stockMode === "AUTO_PO" && p.stock <= 0) :
      true
    return matchQ && matchF
  })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Produk &amp; Stok</h1>
          <p className="text-sm text-muted-foreground">
            {products.length} produk terdaftar. Kelola harga, stok fisik, dan mode pre-order.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <PlusIcon />
          Tambah Produk
        </Button>
      </div>

      {lowStockProducts.length > 0 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-50/70 px-4 py-3 text-sm dark:bg-amber-950/30"
          role="alert"
        >
          <span className="flex items-center gap-2 font-medium text-amber-800 dark:text-amber-200">
            <AlertTriangleIcon className="size-4 shrink-0" />
            {lowStockProducts.length} produk stok menipis (≤{LOW_STOCK_THRESHOLD})
          </span>
          <ul className="flex flex-wrap gap-1.5" aria-label="Produk stok menipis">
            {lowStockProducts.slice(0, 6).map((p) => (
              <Badge key={p.id} variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-300">
                {p.name} · {p.stock}
              </Badge>
            ))}
            {lowStockProducts.length > 6 ? (
              <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-300">
                +{lowStockProducts.length - 6} lainnya
              </Badge>
            ) : null}
          </ul>
          <Button variant="outline" size="sm" onClick={() => setFilter("low")}>
            Lihat yang Menipis
          </Button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama / SKU…"
          className="max-w-xs"
          aria-label="Cari produk"
        />
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
          className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Filter stok"
        >
          <option value="all">Semua</option>
          <option value="active">Aktif di etalase</option>
          <option value="low">Stok ≤5</option>
          <option value="po">Pre-Order</option>
        </select>
        <span className="text-xs text-muted-foreground">{visible.length} tampil</span>
      </div>

      {visible.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{products.length === 0 ? "Belum ada produk" : "Tidak ada hasil"}</CardTitle>
            <CardDescription>
              {products.length === 0
                ? "Tambahkan produk pertama Anda untuk mulai berjualan."
                : "Coba ubah kata kunci atau filter."}
            </CardDescription>
          </CardHeader>
          {products.length === 0 ? (
            <CardContent>
              <Button onClick={() => setCreating(true)}>
                <PlusIcon />
                Tambah Produk
              </Button>
            </CardContent>
          ) : null}
        </Card>
      ) : (
        <section className="grid gap-3 md:grid-cols-2">
          {visible.map((product) => (
            <article key={product.id} className="flex gap-3 rounded-xl border bg-card p-3">
              <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border bg-muted">
                {product.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="grid h-full place-items-center px-1 text-center text-[10px] text-muted-foreground">
                    Tanpa foto
                  </span>
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate font-medium">{product.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      {product.sku ? `SKU: ${product.sku} · ` : ""}{stockModeLabel(product.stockMode)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <StockBadge stock={product.stock} stockMode={product.stockMode} />
                    {!product.isActive ? <Badge variant="outline">Nonaktif</Badge> : null}
                  </div>
                </div>

                {product.description ? (
                  <p className="line-clamp-2 text-xs text-muted-foreground">{product.description}</p>
                ) : null}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-semibold">{formatIDR(product.sellPrice)}</span>
                  <span className="text-muted-foreground">Stok: {product.stock}</span>
                  {hppVisible && product.costPrice !== undefined ? (
                    <span className="text-xs text-muted-foreground">
                      HPP {formatIDR(product.costPrice)}
                    </span>
                  ) : null}
                </div>

                <div className="mt-1 flex flex-wrap gap-1">
                  <Button size="sm" variant="outline" onClick={() => setEditing(product)}>
                    <PencilIcon />
                    Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setAdjusting(product)}>
                    <PackageMinusIcon />
                    Sesuaikan Stok
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setRestocking(product)}>
                    <PackagePlusIcon />
                    Stok Masuk
                  </Button>
                  <DeleteButton product={product} />
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Riwayat Stok Masuk</CardTitle>
          <CardDescription>Audit restok dari supplier atau produksi sendiri.</CardDescription>
        </CardHeader>
        <CardContent>
          {!stockEntries || stockEntries.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada stok masuk tercatat.</p>
          ) : (
            <ul className="divide-y">
              {stockEntries.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{entry.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {dateFormatter.format(entry.createdAt)}
                      {entry.sku ? ` · SKU ${entry.sku}` : ""}
                      {entry.note ? ` · ${entry.note}` : ""}
                    </p>
                  </div>
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">+{entry.quantity}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Riwayat Penyesuaian Stok</CardTitle>
          <CardDescription>
            Pengurangan stok di luar penjualan beserta total kerugian tercatat.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {adjustments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada penyesuaian stok.</p>
          ) : (
            <ul className="divide-y">
              {adjustments.map((adjustment) => (
                <li
                  key={adjustment.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{adjustment.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {dateFormatter.format(adjustment.createdAt)}
                      {adjustment.note ? ` · ${adjustment.note}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{reasonLabel[adjustment.reason]}</Badge>
                    <span className="text-muted-foreground">−{adjustment.quantity}</span>
                    {hppVisible && adjustment.totalLoss !== undefined ? (
                      <span className="font-medium text-destructive">
                        {formatIDR(adjustment.totalLoss)}
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tambah Produk</DialogTitle>
            <DialogDescription>
              Lengkapi data produk. HPP disembunyikan bila diatur oleh pemilik.
            </DialogDescription>
          </DialogHeader>
          <ProductForm hppVisible={hppVisible} onDone={() => setCreating(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Produk</DialogTitle>
            <DialogDescription>Perbarui data produk dan stok fisik.</DialogDescription>
          </DialogHeader>
          {editing ? (
            <ProductForm
              key={editing.id}
              product={editing}
              hppVisible={hppVisible}
              onDone={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={restocking !== null} onOpenChange={(open) => !open && setRestocking(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Stok Masuk</DialogTitle>
            <DialogDescription>Tambah stok fisik tanpa memengaruhi HPP.</DialogDescription>
          </DialogHeader>
          {restocking ? (
            <RestockForm key={restocking.id} product={restocking} onDone={() => setRestocking(null)} />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={adjusting !== null} onOpenChange={(open) => !open && setAdjusting(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sesuaikan Stok (Hilang / Rusak)</DialogTitle>
            <DialogDescription>
              Stok fisik otomatis berkurang dan kerugian dicatat ke riwayat.
            </DialogDescription>
          </DialogHeader>
          {adjusting ? (
            <AdjustStockForm
              key={adjusting.id}
              product={adjusting}
              hppVisible={hppVisible}
              onDone={() => setAdjusting(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
