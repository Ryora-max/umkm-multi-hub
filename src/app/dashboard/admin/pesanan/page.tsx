import { redirect } from "next/navigation"
import { Suspense } from "react"
import { getSession } from "@/lib/auth"
import { getSessionStore } from "@/lib/store"
import { getOrders, getOfflineSaleProducts } from "@/lib/order.actions"
import type { InvoiceStatus } from "@prisma/client"
import { OrderManager } from "@/components/orders/order-manager"

async function PesananContent({ searchParams }: { searchParams: Promise<{ status?: string; search?: string }> }) {
  const { status: rawStatus, search } = await searchParams
  const session = await getSession()
  if (!session) redirect("/login")

  const store = await getSessionStore(session)
  if (!store) redirect("/login")

  const filterStatus = rawStatus ? (rawStatus as InvoiceStatus) : undefined

  const [orders, saleProducts] = await Promise.all([
    getOrders(store.id, { status: filterStatus, search }),
    getOfflineSaleProducts(store.id),
  ])

  return (
    <OrderManager
      orders={orders}
      storeName={store.name}
      saleProducts={saleProducts}
      filter={{ status: rawStatus ?? "", search: search ?? "" }}
    />
  )
}

export default function PesananPage({ searchParams }: { searchParams: Promise<{ status?: string; search?: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Memuat pesanan…</p>}>
      <PesananContent searchParams={searchParams} />
    </Suspense>
  )
}