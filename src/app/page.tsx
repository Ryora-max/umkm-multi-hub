import Link from "next/link"
import type { Metadata } from "next"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  PackageIcon,
  ShoppingBagIcon,
  SearchIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ZapIcon,
  UsersIcon,
  ExternalLinkIcon,
} from "lucide-react"
import { CopyButton } from "@/components/copy-button"
import { ThemeToggle } from "@/components/theme-toggle"

type PortalAccent = {
  iconBg: string
  iconText: string
  badge: string
}

const ACCENTS: Record<string, PortalAccent> = {
  etalase: {
    iconBg: "bg-emerald-500/10 dark:bg-emerald-500/20",
    iconText: "text-emerald-700 dark:text-emerald-300",
    badge: "border-emerald-500/30 text-emerald-700 dark:text-emerald-300",
  },
  pembeli: {
    iconBg: "bg-blue-500/10 dark:bg-blue-500/20",
    iconText: "text-blue-700 dark:text-blue-300",
    badge: "border-blue-500/30 text-blue-700 dark:text-blue-300",
  },
  admin: {
    iconBg: "bg-violet-500/10 dark:bg-violet-500/20",
    iconText: "text-violet-700 dark:text-violet-300",
    badge: "border-violet-500/30 text-violet-700 dark:text-violet-300",
  },
}

const portals = [
  {
    key: "etalase",
    icon: ShoppingBagIcon,
    badge: "Tanpa login",
    accent: ACCENTS.etalase,
    title: "Etalase Anonim",
    description:
      "Pembeli melihat produk, menambah ke keranjang, checkout, dan melacak pesanan lewat kode invoice — tanpa akun.",
    href: "/etalase",
    cta: "Jelajahi Direktori",
    extra: { label: "Cari Pesanan", href: "/cek-pesanan" },
    features: ["Keranjang persisten (localStorage)", "Checkout transfer/QRIS", "Pelacakan via kode invoice"],
  },
  {
    key: "pembeli",
    icon: SearchIcon,
    badge: "Login pembeli",
    accent: ACCENTS.pembeli,
    title: "Dashboard Pembeli",
    description:
      "Pembeli yang punya akun melihat riwayat pesanan lintas toko dan mengunggah bukti pembayaran.",
    href: "/dashboard/pembeli/login",
    cta: "Masuk / Daftar Pembeli",
    extra: { label: "Daftar Akun", href: "/dashboard/pembeli/daftar" },
    features: ["Riwayat lintas toko", "Upload bukti bayar", "Detail & status realtime"],
  },
  {
    key: "admin",
    icon: ShieldCheckIcon,
    badge: "Login penjual",
    accent: ACCENTS.admin,
    title: "Dashboard Admin Toko",
    description:
      "Penjual mengelola produk, stok, pesanan, laporan keuangan, pengaturan toko, dan bukti bayar masuk.",
    href: "/login",
    cta: "Masuk Penjual",
    extra: { label: "Daftar Toko", href: "/register" },
    features: ["Produk & stok (READY/PO)", "Pesanan + badge realtime", "Laporan harian/mingguan/bulanan"],
  },
]

const steps = [
  {
    number: "01",
    icon: ZapIcon,
    title: "Buka Etalase",
    description: "Pelanggan mengunjungi /toko/[slug], cari produk, tambah ke keranjang, checkout.",
  },
  {
    number: "02",
    icon: UsersIcon,
    title: "Bayar & Upload",
    description: "Transfer ke rekening/QRIS toko, lalu upload bukti bayar di halaman detail pesanan.",
  },
  {
    number: "03",
    icon: CheckCircle2Icon,
    title: "Diproses & Selesai",
    description: "Penjual verifikasi → status PAID → COMPLETED. Badge realtime di dashboard admin.",
  },
]

const demoAccounts = [
  {
    role: "Penjual (Owner)",
    email: "owner@demo.local",
    password: "demo1234",
    href: "/login",
    label: "Masuk Dashboard Admin",
    icon: ShieldCheckIcon,
    accent: ACCENTS.admin,
  },
  {
    role: "Pembeli",
    email: "buyer@demo.local",
    password: "demo1234",
    href: "/dashboard/pembeli/login",
    label: "Masuk Dashboard Pembeli",
    icon: SearchIcon,
    accent: ACCENTS.pembeli,
  },
]

const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/$/, "")

export const metadata: Metadata = {
  title: "UMKM Multi Hub by Ryora — Etalase & Manajemen Toko UMKM",
  description: "Platform UMKM dengan etalase anonim, checkout transfer/QRIS, dashboard pembeli, dan dashboard admin untuk produk, stok, pesanan, serta laporan keuangan.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "UMKM Multi Hub by Ryora",
    title: "UMKM Multi Hub by Ryora — Etalase & Manajemen Toko UMKM",
    description: "Satu aplikasi untuk etalase anonim, dashboard pembeli, dan operasional admin UMKM.",
  },
  twitter: {
    card: "summary",
    title: "UMKM Multi Hub by Ryora — Etalase & Manajemen Toko UMKM",
    description: "Satu aplikasi untuk etalase anonim, dashboard pembeli, dan operasional admin UMKM.",
  },
}

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "UMKM Multi Hub by Ryora",
  url: baseUrl,
  inLanguage: "id-ID",
  description: "Platform multi-toko UMKM dengan etalase anonim, dashboard pembeli, dan dashboard admin.",
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-800 px-6 py-20 lg:px-12 lg:py-28 text-white">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-violet-100 mb-6">
            <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white/10">
              <ZapIcon className="size-3.5" />
            </span>
            <span className="font-semibold text-white">UMKM Multi Hub</span>
            <Badge className="border-white/25 bg-white/10 text-violet-100">by Ryora</Badge>
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl mb-6">
            Satu aplikasi, <span className="text-yellow-200">tiga pintu masuk</span> yang jelas.
          </h1>
          <p className="text-xl text-violet-100 mb-8 max-w-2xl">
            Etalase anonim untuk pembeli, dashboard pembeli untuk riwayat & bukti bayar, dan dashboard admin
            untuk operasional toko harian. Siap pakai, tidak perlu konfigurasi rumit.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Button size="lg" render={<Link href="/etalase" />} className="gap-2">
              <ShoppingBagIcon className="size-4" />
              Jelajahi Direktori Toko
              <ArrowRightIcon className="size-4" />
            </Button>
            <Button variant="outline" size="lg" render={<Link href="/toko/sinar-jaya" />} className="bg-white/10 border-white/20 text-white hover:bg-white/20 gap-2">
              <PackageIcon className="size-4" />
              Etalase Demo
            </Button>
            <Button variant="outline" size="lg" render={<Link href="/login" />} className="bg-white/10 border-white/20 text-white hover:bg-white/20 gap-2">
              <ShieldCheckIcon className="size-4" />
              Masuk Penjual
            </Button>
            <ThemeToggle />
          </div>
        </div>
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-40 -right-40 size-96 rounded-full bg-white/5 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 size-96 rounded-full bg-yellow-400/10 blur-3xl" />
        </div>
      </section>

      {/* Cara Kerja */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-12 lg:py-24">
        <div className="text-center mb-16">
          <Badge variant="outline" className="mb-3 text-sm">
            <ZapIcon className="size-3 mr-1" /> Cara Kerja
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl mb-4">
            Dari browsing sampai selesai dalam <span className="text-primary">3 langkah</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            Alur yang sengaja disederhanakan: tanpa COD, tanpa kerumitan, fokus pada kecepatan transaksi UMKM.
          </p>
        </div>
        <div className="grid gap-8 md:grid-cols-3">
          {steps.map((step) => (
            <Card key={step.number} className="relative overflow-hidden transition-all hover:shadow-lg hover:-translate-y-1">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/50 to-primary" />
              <CardHeader>
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <step.icon className="size-6" />
                  </div>
                  <div>
                    <span className="text-xs font-mono text-muted-foreground">{step.number}</span>
                    <CardTitle className="mt-1">{step.title}</CardTitle>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-base">{step.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 3 Pintu Masuk */}
      <section className="mx-auto max-w-7xl px-6 pb-16 lg:px-12 lg:pb-24">
        <div className="text-center mb-12">
          <Badge variant="outline" className="mb-3 text-sm">
            <PackageIcon className="size-3 mr-1" /> Titik Masuk
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl mb-4">
            Pilih pintu yang sesuai peran Anda
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            Setiap pintu punya tugas berbeda, tapi data tetap terhubung di satu backend yang sama.
          </p>
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          {portals.map((portal) => {
            const Icon = portal.icon
            const { iconBg, iconText, badge } = portal.accent
            return (
              <Card
                key={portal.key}
                className="relative flex flex-col group overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-primary/20"
              >
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/50 via-transparent to-primary/50 opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconBg} ${iconText}`}>
                        <Icon className="size-5" />
                      </span>
                      <Badge variant="outline" className={badge}>
                        {portal.badge}
                      </Badge>
                    </div>
                    <ArrowRightIcon className="size-5 text-muted-foreground/50 group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0 mt-1" />
                  </div>
                  <CardTitle className="mt-4">{portal.title}</CardTitle>
                  <CardDescription>{portal.description}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto space-y-3">
                  <ul className="space-y-2" role="list">
                    {portal.features.map((feature, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle2Icon className="size-4 shrink-0 text-primary mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter className="flex flex-col gap-2 pt-4 border-t">
                  <Button className="w-full justify-center gap-2" render={<Link href={portal.href} />}>
                    {portal.cta}
                    <ArrowRightIcon className="size-3.5" />
                  </Button>
                  <Button variant="ghost" className="w-full justify-center" render={<Link href={portal.extra.href} />}>
                    {portal.extra.label}
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Demo Accounts */}
      <section className="mx-auto max-w-7xl px-6 pb-16 lg:px-12 lg:pb-24">
        <div className="grid gap-6 lg:grid-cols-2">
          {demoAccounts.map((account) => {
            const Icon = account.icon
            const { iconBg, iconText } = account.accent
            return (
              <Card key={account.role} className="relative overflow-hidden border-primary/10">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/50 to-primary" />
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconBg} ${iconText}`}>
                      <Icon className="size-5" />
                    </span>
                    <div>
                      <Badge variant="outline" className={account.accent.badge}>
                        {account.role}
                      </Badge>
                      <CardTitle className="mt-2">Akun Demo Siap Pakai</CardTitle>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg bg-muted p-3 font-mono text-sm">
                      <div className="text-xs text-muted-foreground mb-1">Email</div>
                      <div className="flex items-center justify-between">
                        <code>{account.email}</code>
                        <CopyButton value={account.email} label="email" />
                      </div>
                    </div>
                    <div className="rounded-lg bg-muted p-3 font-mono text-sm">
                      <div className="text-xs text-muted-foreground mb-1">Password</div>
                      <div className="flex items-center justify-between">
                        <code>{account.password}</code>
                        <CopyButton value={account.password} label="password" />
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Jalankan <code className="bg-muted px-1.5 py-0.5 rounded">npm run seed</code> jika akun belum ada.
                  </p>
                </CardContent>
                <CardFooter className="pt-4">
                  <Button className="w-full justify-center gap-2" render={<Link href={account.href} />}>
                    {account.label}
                    <ExternalLinkIcon className="size-3.5" />
                  </Button>
                  <Button variant="ghost" className="w-full justify-center" render={<Link href="/toko/sinar-jaya" />}>
                    Buka Etalase Demo
                    <ArrowRightIcon className="size-3.5" />
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-muted/30 py-12">
        <div className="mx-auto max-w-7xl px-6 lg:px-12">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="font-medium">UMKM Multi Hub</span>
              <Badge variant="outline" className="text-xs">by Ryora</Badge>
              <span className="text-xs">— Dibangun dengan Next.js 16, Prisma, SQLite, dan shadcn/ui (Base UI).</span>
            </p>
            <div className="flex items-center gap-4">
              <Link href="/toko/sinar-jaya" className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">Etalase Demo</Link>
              <Link href="/login" className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">Login Penjual</Link>
              <Link href="/dashboard/pembeli/login" className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">Login Pembeli</Link>
              <Link href="/cek-pesanan" className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">Cari Pesanan</Link>
            </div>
          </div>
        </div>
      </footer>
    </main>
  )
}
