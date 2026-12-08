import { notFound } from "next/navigation"
import { Suspense } from "react"
import { expireInvoicesForStore, getInvoiceByToken } from "@/lib/invoice.actions"
import OrderCard from "@/components/order/order-card"

async function OrderContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const invoice = await getInvoiceByToken(token)
  if (!invoice) notFound()

  await expireInvoicesForStore(invoice.store.id)
  const fresh = await getInvoiceByToken(token)
  if (!fresh) notFound()

  const initialRemainingMs = Math.max(0, fresh.expiresAt.getTime() - Date.now())

  return <OrderCard order={fresh} token={token} initialRemainingMs={initialRemainingMs} />
}

export default function OrderDetailPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-4xl px-6 py-8">
          <p className="text-sm text-muted-foreground">Memuat detail pesanan…</p>
        </main>
      }
    >
      <OrderContent params={params} />
    </Suspense>
  )
}
