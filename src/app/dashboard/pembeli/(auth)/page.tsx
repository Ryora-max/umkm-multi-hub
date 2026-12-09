import { redirect } from "next/navigation"
import { Suspense } from "react"
import { getBuyerSession } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { expireInvoicesForStore } from "@/lib/invoice.actions"
import { formatIDR } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"

const STATUS_BADGE: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  UNPAID: { label: "Menunggu Bayar", variant: "outline" },
  PAID: { label: "Lunas & Diproses", variant: "secondary" },
  COMPLETED: { label: "Selesai", variant: "default" },
  EXPIRED: { label: "Kedaluwarsa", variant: "destructive" },
  VOID: { label: "Dibatalkan", variant: "destructive" },
}

async function CashierOrdersContent() {
  const buyer = await getBuyerSession()
  if (!buyer) redirect("/dashboard/pembeli/login")

  // Lazy-expire UNPAID order milik buyer ini.
  const storeIds = await prisma.invoice.findMany({
    where: { buyerUserId: buyer.userId, status: "UNPAID" },
    select: { storeId: true },
    distinct: ["storeId"],
  })
  for (const { storeId } of storeIds) await expireInvoicesForStore(storeId)

  const invoices = await prisma.invoice.findMany({
    where: { buyerUserId: buyer.userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      items: { select: { productName: true, quantity: true, unitPrice: true } },
      store: { select: { name: true, slug: true } },
    },
  })

  if (invoices.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Belum ada pesanan</CardTitle>
          <CardDescription>
            Pesanan yang dibuat saat Anda masuk akan muncul di sini. Checkout anonim tetap bisa dilacak via fitur Cari Pesanan.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button render={<Link href="/etalase" />}>Jelajahi Direktori Toko</Button>
          <Button variant="outline" render={<Link href="/cek-pesanan" />}>
            Lacak Pesanan Anonim
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <section className="flex flex-col gap-4" aria-label="Daftar pesanan saya">
      {invoices.map((inv) => {
        const meta = STATUS_BADGE[inv.status] ?? { label: inv.status, variant: "secondary" as const }
        return (
          <Card key={inv.id}>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{inv.code}</CardTitle>
                  <CardDescription>
                    {inv.store.name} · {inv.createdAt.toLocaleDateString("id-ID")} · {inv.items.length} item
                  </CardDescription>
                </div>
                <Badge variant={meta.variant}>{meta.label}</Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col items-start gap-3">
              <ul className="w-full divide-y text-sm">
                {inv.items.map((item) => (
                  <li key={item.productName} className="flex items-center justify-between py-1.5">
                    <span>
                      {item.quantity}× {item.productName}
                    </span>
                    <span className="font-medium">{formatIDR(item.unitPrice * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t pt-2 text-sm">
                <span className="font-semibold">Total {formatIDR(inv.total)}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" render={<Link href={`/toko/${inv.store.slug}`} />}>
                    Kunjungi Toko
                  </Button>
                  <Button size="sm" render={<Link href={`/order/${inv.trackingToken}`} />}>
                    Detail
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </section>
  )
}

export default function PembeliDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pesanan Saya</h1>
        <p className="text-sm text-muted-foreground">Semua pesanan dari akun pembeli ini, lintas toko.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Memuat pesanan…</p>}>
        <CashierOrdersContent />
      </Suspense>
    </div>
  )
}