"use client"

import { useEffect, useState } from "react"
import { useRef } from "react"
import type { ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useActionState } from "react"
import { CheckCircle2Icon, DownloadIcon, MessageCircleIcon, PlusIcon, TrendingDownIcon, TrendingUpIcon, WalletIcon } from "lucide-react"
import { createExpenseAction, type FinancialReport, type OrderResult, type ReportRange, type StoreInsights } from "@/lib/order.actions"
import { formatIDR } from "@/lib/format"
import { waMeLink } from "@/lib/store"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const RANGES: { value: ReportRange; label: string }[] = [
  { value: "day", label: "Harian" },
  { value: "week", label: "Mingguan" },
  { value: "month", label: "Bulanan" },
]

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

function MetricCard({
  title,
  value,
  hint,
  icon,
  hidden,
}: {
  title: string
  value: number
  hint: string
  icon: ReactNode
  hidden?: boolean
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
          {icon}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <span className="text-2xl font-bold tracking-tight">
          {hidden ? "—" : formatIDR(value)}
        </span>
        <span className="text-xs text-muted-foreground">
          {hidden ? "Disembunyikan (privasi HPP)" : hint}
        </span>
      </CardContent>
    </Card>
  )
}

function RevenueChart({ series }: { series: FinancialReport["series"] }) {
  const max = Math.max(...series.map((point) => point.revenue), 1)
  const step = Math.max(1, Math.ceil(series.length / 6))

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-44 items-end gap-1" role="img" aria-label="Grafik omzet per periode">
        {series.map((point, index) => {
          const height = Math.max((point.revenue / max) * 100, point.revenue > 0 ? 2 : 0)
          return (
            <div key={`${point.date}-${index}`} className="flex h-full flex-1 items-end">
              <div
                className="w-full rounded-t bg-primary/80 transition-all hover:bg-primary"
                style={{ height: `${height}%` }}
                title={`${point.date}: ${formatIDR(point.revenue)}`}
              />
            </div>
          )
        })}
      </div>
      <div className="flex gap-1">
        {series.map((point, index) => (
          <div key={`${point.date}-label-${index}`} className="flex-1 overflow-hidden text-center">
            {index % step === 0 ? (
              <span className="block truncate text-[9px] text-muted-foreground">{point.date}</span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}

function downloadCsv(storeName: string, range: ReportRange, report: FinancialReport) {
  // Excel Indonesia memakai ";" sebagai pemisah kolom (koma=koma desimal) + BOM agar UTF-8 terbaca benar.
  const header = ["Tanggal/Periode", "Omzet (Rp)"]
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
  const num = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v))
  const lines = [
    `${storeName} — Laporan (${range})`,
    `Total Omzet;${num(report.revenue)}`,
    `Total Modal HPP;${num(report.cogs)}`,
    `Kerugian Stok;${num(report.stockLoss)}`,
    `Operasional;${num(report.opex)}`,
    `Laba Bersih;${num(report.netProfit)}`,
    "",
    header.join(";"),
    ...report.series.map((p) => [esc(p.date), num(p.revenue)].join(";")),
  ]
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `laporan-${storeName.toLowerCase().replace(/\s+/g, "-")}-${range}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function buildRecap(report: FinancialReport, range: ReportRange, storeName: string, insights: StoreInsights) {
  const lines = [
    `📊 Rekap ${storeName} (${range === "day" ? "Harian" : range === "week" ? "Mingguan" : "Bulanan"})`,
    `Omzet: ${formatIDR(report.revenue)}`,
  ]
  if (report.netProfit !== null) lines.push(`Laba bersih: ${formatIDR(report.netProfit)}`)
  lines.push(`Transaksi hari ini: ${insights.invoiceCount}, Omzet hari ini: ${formatIDR(insights.todayRevenue)}`)
  if (insights.avgBasket > 0) lines.push(`Rata-rata belanja: ${formatIDR(insights.avgBasket)}`)
  if (insights.topProducts.length > 0) {
    lines.push("Produk terlaris:")
    insights.topProducts.forEach((p) => lines.push(`- ${p.name} (${p.quantity} pcs)`))
  }
  if (insights.lowStock.length > 0) lines.push(`⚠️ Stok menipis: ${insights.lowStock.length} produk`)
  if (insights.pendingUnpaid.length > 0) lines.push(`⏳ Belum dibayar: ${insights.pendingUnpaid.length} invoice`)
  return lines.join("\n")
}

function InsightsPanel({ insights, range }: { insights: StoreInsights; range: ReportRange }) {
  const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" })
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Produk Terlaris ({range === "day" ? "Hari ini" : range === "week" ? "7 hari terakhir" : "30 hari terakhir"})</CardTitle>
          <CardDescription>Ranking berdasarkan jumlah terjual.</CardDescription>
        </CardHeader>
        <CardContent>
          {insights.topProducts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada penjualan pada periode ini.</p>
          ) : (
            <ul className="divide-y">
              {insights.topProducts.map((p, i) => (
                <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-medium">
                    {i + 1}. {p.name}
                  </span>
                  <span>
                    {p.quantity} pcs · {formatIDR(p.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Perlu Restok &amp; Taging Ulang</CardTitle>
          <CardDescription>Stok ≤5 atau FULL_PO, plus invoice UNPAID yang belum kedaluwarsa.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {insights.lowStock.length > 0 ? (
            <ul className="divide-y">
              {insights.lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-1.5">
                  <span>{p.name} — stok {p.stock} {p.stockMode === "FULL_PO" ? "(PO)" : ""}</span>
                  <span className="text-muted-foreground">{formatIDR(p.sellPrice)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">Stok aman.</p>
          )}

          {insights.pendingUnpaid.length > 0 ? (
            <div className="rounded-lg border border-amber-500/40 bg-amber-50/50 p-3 dark:bg-amber-950/20">
              <p className="font-medium text-amber-700 dark:text-amber-300">
                {insights.pendingUnpaid.length} invoice menunggu pembayaran
              </p>
              <ul className="mt-1 space-y-1 text-xs">
                {insights.pendingUnpaid.map((inv) => (
                  <li key={inv.code} className="flex flex-wrap items-center gap-2">
                    <span>
                      {inv.code} · {formatIDR(inv.total)} · berakhir {timeFmt.format(inv.expiresAt)}
                    </span>
                    <a
                      href={waMeLink(
                        inv.buyerWhatsApp,
                        `Halo ${inv.buyerName}, pesanan ${inv.code} sebesar ${formatIDR(inv.total)} belum dibayar dan akan kedaluwarsa pukul ${timeFmt.format(inv.expiresAt)}. Cek detail: ${typeof window !== "undefined" ? window.location.origin : ""}/order/${inv.trackingToken}`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      Ingatkan via WA
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="text-xs text-muted-foreground">
            Rata-rata belanja hari ini: {formatIDR(insights.avgBasket)} · {insights.invoiceCount} transaksi
          </p>
        </CardContent>
      </Card>
    </section>
  )
}

function ExpenseForm() {
  const [state, formAction, pending] = useActionState(createExpenseAction, undefined)
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const handled = useRef(false)

  useEffect(() => {
    if (state?.success && !handled.current) {
      handled.current = true
      formRef.current?.reset()
      router.refresh()
      const timer = setTimeout(() => {
        handled.current = false
      }, 500)
      return () => clearTimeout(timer)
    }
  }, [state, router])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <PlusIcon className="size-4" />
          Catat Pengeluaran Harian
        </CardTitle>
        <CardDescription>Kulakan, kemasan, ongkir, dan biaya operasional lain.</CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} action={formAction} className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="expenseCategory">Kategori</Label>
              <Input id="expenseCategory" name="category" required placeholder="kulakan / kemasan / ongkir" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="expenseAmount">Nominal (Rp)</Label>
              <Input id="expenseAmount" name="amount" type="number" min={1} step={1} inputMode="numeric" required placeholder="50000" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="expenseDate">Tanggal (opsional)</Label>
              <Input id="expenseDate" name="date" type="date" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="expenseNote">Catatan (opsional)</Label>
              <Input id="expenseNote" name="note" placeholder="keterangan singkat" />
            </div>
          </div>
          <StatusMessage result={state} />
          <Button type="submit" disabled={pending}>
            {pending ? "Menyimpan…" : "Simpan Pengeluaran"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export function FinancialDashboard({
  report,
  range,
  storeName,
  insights,
  dailyTarget,
}: {
  report: FinancialReport
  range: ReportRange
  storeName: string
  insights: StoreInsights
  dailyTarget: number | null
}) {
  const losses = (report.stockLoss ?? 0) + report.opex
  const [copied, setCopied] = useState(false)
  const targetPct = dailyTarget && dailyTarget > 0 ? Math.min(100, Math.round((insights.todayRevenue / dailyTarget) * 100)) : 0

  const recap = buildRecap(report, range, storeName, insights)
  const waShare = waMeLink("", recap)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Laporan Keuangan</h1>
          <p className="text-sm text-muted-foreground">
            {storeName} · omzet, modal, kerugian, dan laba bersih.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border bg-background p-1">
            {RANGES.map((option) => (
              <Button
                key={option.value}
                size="sm"
                variant={range === option.value ? "default" : "ghost"}
                render={<Link href={`/dashboard/admin?range=${option.value}`} />}
              >
                {option.label}
              </Button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(recap)
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            }}
          >
            {copied ? "Tersalin ✓" : "Salin Rekap"}
          </Button>

          <Button size="sm" variant="outline" render={<a href={waShare} target="_blank" rel="noreferrer" />}>
            <MessageCircleIcon />
            Kirim WA
          </Button>

          <Button size="sm" variant="outline" onClick={() => downloadCsv(storeName, range, report)}>
            <DownloadIcon />
            Unduh CSV
          </Button>
        </div>
      </div>

      {dailyTarget && dailyTarget > 0 ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Target Omzet Hari Ini</CardTitle>
              <span className="text-sm font-medium">
                {formatIDR(insights.todayRevenue)} / {formatIDR(dailyTarget)} ({targetPct}%)
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-3 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={targetPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${targetPct}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {targetPct >= 100 ? "🎉 Target tercapai!" : `Kurang ${formatIDR(dailyTarget - insights.todayRevenue)} lagi.`}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {!report.hppVisible ? (
        <Badge variant="outline" className="w-fit">
          HPP &amp; laba bersih disembunyikan sesuai pengaturan privasi pemilik
        </Badge>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Omzet Kotor"
          value={report.revenue}
          hint="Total invoice lunas & selesai"
          icon={<TrendingUpIcon className="size-4 text-emerald-600 dark:text-emerald-400" />}
        />
        <MetricCard
          title="Total Modal (HPP)"
          value={report.cogs ?? 0}
          hint="Harga pokok penjualan"
          icon={<WalletIcon className="size-4 text-muted-foreground" />}
          hidden={report.cogs === null}
        />
        <MetricCard
          title="Kerugian + Operasional"
          value={losses}
          hint={
            report.stockLoss === null
              ? "Pengeluaran operasional (kerugian stok disembunyikan)"
              : "Stok hilang/rusak + pengeluaran"
          }
          icon={<TrendingDownIcon className="size-4 text-destructive" />}
        />
        <MetricCard
          title="Laba Bersih"
          value={report.netProfit ?? 0}
          hint="Omzet − modal − kerugian − operasional"
          icon={<TrendingUpIcon className="size-4 text-primary" />}
          hidden={report.netProfit === null}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Grafik Omzet</CardTitle>
            <CardDescription>
              {range === "day" ? "Per jam hari ini" : range === "week" ? "7 hari terakhir" : "30 hari terakhir"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RevenueChart series={report.series} />
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>
                Kerugian stok:{report.stockLoss === null ? " —" : ` ${formatIDR(report.stockLoss)}`}
              </span>
              <span>Pengeluaran: {formatIDR(report.opex)}</span>
            </div>
          </CardContent>
        </Card>

        <ExpenseForm />
      </section>

      <InsightsPanel insights={insights} range={range} />

      {!report.hppVisible ? (
        <Badge variant="outline" className="w-fit">
          HPP &amp; laba bersih disembunyikan sesuai pengaturan privasi pemilik
        </Badge>
      ) : null}
    </div>
  )
}
