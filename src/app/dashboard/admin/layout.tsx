import Link from "next/link"
import { redirect } from "next/navigation"
import { Suspense, type ReactNode } from "react"
import { getSession } from "@/lib/auth"
import { logoutAction } from "@/lib/auth.actions"
import { getSessionStore } from "@/lib/store"
import { getOrderBadgeCounts } from "@/lib/order.actions"
import { OrderBadge } from "@/components/orders/order-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { PackageIcon, LayoutDashboardIcon, ReceiptTextIcon, SettingsIcon, StoreIcon } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"

async function DashboardHeader() {
  const session = await getSession()
  if (!session) redirect("/login")

  const store = await getSessionStore(session)
  if (!store) redirect("/login")

  const badge = await getOrderBadgeCounts(store.id)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <StoreIcon className="size-4.5" />
        </span>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/admin" className="text-base font-semibold tracking-tight">
            {store.name}
          </Link>
          <Badge variant={session.role === "OWNER" ? "default" : "secondary"}>
            {session.role === "OWNER" ? "Pemilik" : "Pengelola"}
          </Badge>
        </div>
      </div>
      <nav className="flex items-center gap-1">
        <Button variant="ghost" size="sm" className="gap-1.5" render={<Link href="/dashboard/admin/produk" />}>
          <PackageIcon className="size-4" />
          <span className="hidden sm:inline">Produk &amp; Stok</span>
        </Button>
        <Button variant="ghost" size="sm" className="gap-1.5" render={<Link href="/dashboard/admin" />}>
          <LayoutDashboardIcon className="size-4" />
          <span className="hidden sm:inline">Ringkasan</span>
        </Button>
        <Button variant="ghost" size="sm" className="gap-1.5" render={<Link href="/dashboard/admin/pesanan" />}>
          <ReceiptTextIcon className="size-4" />
          <span className="hidden sm:inline">Pesanan</span>
          <OrderBadge storeId={store.id} initial={badge.totalPending} />
        </Button>
        <Button variant="ghost" size="sm" className="gap-1.5" render={<Link href="/dashboard/admin/pengaturan" />}>
          <SettingsIcon className="size-4" />
          <span className="hidden sm:inline">Pengaturan</span>
        </Button>
        <form action={logoutAction}>
          <Button type="submit" variant="outline" size="sm">
            Keluar
          </Button>
        </form>
        <ThemeToggle />
      </nav>
    </div>
  )
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <Suspense
          fallback={
            <div className="mx-auto flex h-13 w-full max-w-6xl items-center gap-2 px-6 text-sm text-muted-foreground">
              <div className="size-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              Memuat sesi…
            </div>
          }
        >
          <DashboardHeader />
        </Suspense>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-8">
        {children}
      </main>
    </div>
  )
}
