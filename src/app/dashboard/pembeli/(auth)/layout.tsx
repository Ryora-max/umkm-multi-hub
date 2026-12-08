// src/app/dashboard/pembeli/(auth)/layout.tsx
import Link from "next/link"
import { redirect } from "next/navigation"
import { Suspense, type ReactNode } from "react"
import { getBuyerSession } from "@/lib/auth"
import { logoutBuyerAction } from "@/lib/auth.actions"
import { Button } from "@/components/ui/button"
import { PackageIcon, StoreIcon, SearchIcon } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"

async function PembeliHeader() {
  const buyer = await getBuyerSession()
  if (!buyer) redirect("/dashboard/pembeli/login")

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <StoreIcon className="size-4.5" />
        </span>
        <Link href="/dashboard/pembeli" className="text-base font-semibold tracking-tight">
          Halo, {buyer.name ?? buyer.email}
        </Link>
      </div>
      <nav className="flex items-center gap-1">
        <Button variant="ghost" size="sm" className="gap-1.5" render={<Link href="/dashboard/pembeli" />}>
          <PackageIcon className="size-4" />
          <span className="hidden sm:inline">Pesanan Saya</span>
        </Button>
        <Button variant="ghost" size="sm" className="gap-1.5" render={<Link href="/cek-pesanan" />}>
          <SearchIcon className="size-4" />
          <span className="hidden sm:inline">Lacak Anonim</span>
        </Button>
        <form action={logoutBuyerAction}>
          <Button type="submit" variant="outline" size="sm">
            Keluar
          </Button>
        </form>
        <ThemeToggle />
      </nav>
    </div>
  )
}

export default function PembeliAuthLayout({ children }: { children: ReactNode }) {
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
          <PembeliHeader />
        </Suspense>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-8">{children}</main>
    </div>
  )
}