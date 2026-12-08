import { notFound, redirect } from "next/navigation"
import { Suspense } from "react"
import { prisma } from "@/lib/prisma"
import { CheckoutForm } from "@/components/checkout/checkout-form"
import { SearchIcon, PackageIcon, CreditCardIcon, TruckIcon } from "lucide-react"

async function CheckoutContent({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store: storeSlug } = await searchParams
  if (!storeSlug) redirect("/")

  const targetStore = await prisma.store.findUnique({
    where: { slug: storeSlug },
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
  if (!targetStore) notFound()

  // Keranjang ada di localStorage; kirim katalog aktif agar form klien bisa memetakannya.
  const products = await prisma.product.findMany({
    where: { storeId: targetStore.id, isActive: true },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, name: true, sellPrice: true, stock: true, stockMode: true },
  })

  const bankLabel = targetStore.bankAccountNumber
    ? `${targetStore.bankName ?? "Bank"} · ${targetStore.bankAccountNumber}`
    : null

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-8">
      <header className="mb-8 flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <PackageIcon className="size-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Checkout</h1>
            <p className="text-sm text-muted-foreground">Etalase {targetStore.name} · Checkout satu arah tanpa COD</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <SearchIcon className="size-3.5" />
            Invoice dikirim ke WhatsApp & email setelah submit
          </span>
          <span className="flex items-center gap-1">
            <CreditCardIcon className="size-3.5" />
            Transfer Bank / QRIS
          </span>
          <span className="flex items-center gap-1">
            <TruckIcon className="size-3.5" />
            Diproses 1-2 hari kerja
          </span>
        </div>
      </header>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Memuat checkout…</p>}>
        <CheckoutForm
          storeSlug={storeSlug}
          storeName={targetStore.name}
          bankLabel={bankLabel}
          qrisImageUrl={targetStore.qrisImageUrl}
          products={products}
        />
      </Suspense>
    </div>
  )
}

export default function CheckoutPage({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-5xl px-6 py-8">
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-muted-foreground">
            <div className="size-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span>Memuat checkout…</span>
          </div>
        </main>
      }
    >
      <CheckoutContent searchParams={searchParams} />
    </Suspense>
  )
}
