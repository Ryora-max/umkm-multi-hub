import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { Metadata } from "next"
import { prisma } from "@/lib/prisma"
import { expireInvoicesForStore } from "@/lib/invoice.actions"
import { getStockStatus } from "@/lib/product"
import { formatIDR } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AddToCartButton, OrderHistory, StoreCart, type CartProduct } from "@/components/cart/cart-client"
import type { StockMode } from "@prisma/client"
import { SearchIcon, PackageIcon, CreditCardIcon, StoreIcon, ArrowRightIcon } from "lucide-react"

async function getStoreMetadata(slug: string): Promise<Metadata> {
  const store = await prisma.store.findUnique({
    where: { slug },
    select: {
      name: true,
      sellerWhatsApp: true,
      products: {
        where: { isActive: true },
        select: { imageUrl: true },
        take: 1,
        orderBy: { createdAt: "desc" },
      },
    },
  })
  if (!store) return { title: "Toko tidak ditemukan" }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
  const storeUrl = `${baseUrl}/toko/${slug}`
  const ogImage = store.products[0]?.imageUrl ? `${baseUrl}${store.products[0].imageUrl}` : undefined

  return {
    title: `${store.name} | UMKM Multi Hub by Ryora`,
    description: `Etalase ${store.name} — belanja langsung, bayar transfer/QRIS, tanpa COD. Hubungi via WhatsApp ${store.sellerWhatsApp}.`,
    openGraph: {
      type: "website",
      url: storeUrl,
      title: `${store.name} | UMKM Multi Hub`,
      description: `Etalase ${store.name} — belanja langsung, bayar transfer/QRIS, tanpa COD.`,
      siteName: "UMKM Multi Hub by Ryora",
      images: ogImage ? [{ url: ogImage, width: 800, height: 600, alt: store.name }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${store.name} | UMKM Multi Hub`,
      description: `Etalase ${store.name} — belanja langsung, bayar transfer/QRIS, tanpa COD.`,
      images: ogImage ? [ogImage] : [],
    },
  }
}

function waLink(number: string, storeName: string) {
  const digits = number.replace(/\D/g, "").replace(/^0/, "62")
  return `https://wa.me/${digits}?text=${encodeURIComponent(`Halo ${storeName}, saya ingin bertanya.`)}`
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
  if (status.tone === "out") return <Badge variant="destructive">{status.label}</Badge>
  return <Badge variant="secondary">{status.label}</Badge>
}

type ProductCard = {
  id: string
  name: string
  sku: string | null
  description: string | null
  imageUrl: string | null
  sellPrice: number
  stock: number
  stockMode: StockMode
}

async function StorefrontContent({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams?: Promise<{ q?: string }> }) {
  const { slug } = await params
  const qRaw = searchParams ? (await searchParams).q ?? "" : ""
  const q = qRaw.trim()

  const store = await prisma.store.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      sellerWhatsApp: true,
      bankName: true,
      bankAccountNumber: true,
      bankAccountName: true,
      qrisImageUrl: true,
    },
  })
  if (!store) notFound()

  // Lazy expiry: setiap etalase dibuka, invoice UNPAID yang lewat 2 jam jadi EXPIRED.
  await expireInvoicesForStore(store.id)

  // Pencarian server-side: cocok ke nama, SKU, atau deskripsi (case-insensitive SQLite LIKE).
  const products: ProductCard[] = await prisma.product.findMany({
    where: {
      storeId: store.id,
      isActive: true,
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { sku: { contains: q } },
              { description: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: {
      id: true,
      name: true,
      sku: true,
      description: true,
      imageUrl: true,
      sellPrice: true,
      stock: true,
      stockMode: true,
    },
  })

  const cartProducts: CartProduct[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    sellPrice: product.sellPrice,
    stock: product.stock,
    stockMode: product.stockMode,
    imageUrl: product.imageUrl,
  }))

  return (
    <div className="flex flex-col gap-10">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 px-6 py-10 lg:px-10 text-white">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-20 -right-20 size-64 rounded-full bg-white/5 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 size-64 rounded-full bg-yellow-400/10 blur-3xl" />
        </div>
        <div className="relative flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex items-center gap-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/20">
                  <StoreIcon className="size-5" />
                </span>
                <div>
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{store.name}</h1>
                  <p className="text-sm text-violet-100">Etalase resmi · /toko/{slug}</p>
                </div>
              </div>
              <a
                className="w-fit text-sm font-medium underline underline-offset-4 text-white hover:text-yellow-200 transition-colors"
                href={waLink(store.sellerWhatsApp, store.name)}
                target="_blank"
                rel="noreferrer"
              >
                Hubungi penjual via WhatsApp ({store.sellerWhatsApp})
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StoreCart slug={slug} products={cartProducts} />
              <OrderHistory />
              <Button variant="ghost" size="sm" render={<Link href="/etalase" />} className="bg-white/10 border-white/20 text-white hover:bg-white/20 gap-2">
                Semua Toko
                <ArrowRightIcon className="size-3.5" />
              </Button>
              <Button variant="ghost" size="sm" render={<Link href="/cek-pesanan" />} className="bg-white/10 border-white/20 text-white hover:bg-white/20">
                Cari Pesanan
              </Button>
            </div>
          </div>
          <p className="text-xs text-violet-100/90 max-w-xl">
            Tidak ada COD. Pembayaran hanya Transfer Bank atau QRIS Statis. Pesanan yang sudah
            dibayar bersifat satu arah (tidak dapat dibatalkan/refund).
          </p>
        </div>
      </header>

      <form method="get" className="flex flex-wrap items-center gap-2" role="search">
        <div className="relative flex-1 min-w-[220px]">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Cari produk, SKU, atau kata kunci…"
            aria-label="Cari produk"
            className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3 text-sm outline-none shadow-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 placeholder:text-muted-foreground"
          />
        </div>
        <Button type="submit" variant="outline" size="lg" className="h-11">Cari</Button>
        {q ? (
          <Button variant="ghost" size="lg" className="h-11" render={<Link href={`/toko/${slug}`} />}>
            Hapus
          </Button>
        ) : null}
      </form>
      {q ? (
        <p className="-mt-6 text-sm text-muted-foreground">
          Hasil untuk “{q}” — {products.length} produk ditemukan.
        </p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.length === 0 ? (
          <div className="sm:col-span-2 lg:col-span-3 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <PackageIcon className="size-6" />
            </span>
            <p className="text-sm text-muted-foreground max-w-md">
              {q ? `Tidak ditemukan produk untuk “${q}”. Coba kata kunci lain.` : "Belum ada produk aktif di etalase ini."}
            </p>
            {q ? (
              <Button variant="outline" size="sm" render={<Link href={`/toko/${slug}`} />}>Hapus Pencarian</Button>
            ) : null}
          </div>
        ) : (
          products.map((product) => (
            <article key={product.id} className="group relative flex flex-col gap-3 rounded-2xl border bg-card p-3 transition-all hover:shadow-md hover:border-primary/20 hover:-translate-y-0.5">
              <div className="aspect-video w-full overflow-hidden rounded-xl border bg-muted">
                {product.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="size-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <span className="grid h-full place-items-center text-xs text-muted-foreground">
                    <span className="flex flex-col items-center gap-2">
                      <PackageIcon className="size-6 text-muted-foreground/70" />
                      Tanpa foto
                    </span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-start justify-between gap-2 px-1">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-medium" title={product.name}>{product.name}</h2>
                  {product.sku ? (
                    <p className="text-xs text-muted-foreground font-mono">SKU: {product.sku}</p>
                  ) : null}
                </div>
                <StockBadge stock={product.stock} stockMode={product.stockMode} />
              </div>
              {product.description ? (
                <p className="line-clamp-2 text-xs text-muted-foreground px-1">{product.description}</p>
              ) : null}
              <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3 px-1">
                <span className="font-semibold">{formatIDR(product.sellPrice)}</span>
                <AddToCartButton slug={slug} product={cartProducts.find((p) => p.id === product.id)!} />
              </div>
            </article>
          ))
        )}
      </section>

      <section className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <CreditCardIcon className="size-5 text-primary" />
          <h2 className="text-lg font-semibold">Pembayaran</h2>
        </div>
        {store.bankAccountNumber ? (
          <div className="text-sm">
            <p className="font-medium text-lg">
              {store.bankName} · {store.bankAccountNumber}
            </p>
            <p className="text-muted-foreground">a.n. {store.bankAccountName}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Rekening bank belum diatur. Hubungi penjual via WhatsApp untuk instruksi pembayaran.</p>
        )}
        {store.qrisImageUrl ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">QRIS Statis</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={store.qrisImageUrl}
              alt={`QRIS ${store.name}`}
              className="size-48 rounded-xl border bg-white object-contain p-2 shadow-sm"
            />
          </div>
        ) : null}
      </section>
    </div>
  )
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  return getStoreMetadata(slug)
}

export default function StorefrontPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ q?: string }>
}) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Memuat etalase…</p>}>
        <StorefrontContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  )
}
