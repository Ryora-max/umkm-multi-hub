import { redirect } from "next/navigation"
import { Suspense } from "react"
import { getSession } from "@/lib/auth"
import { getSessionStore } from "@/lib/store"
import { getFinancialReport, getStoreInsights, type ReportRange } from "@/lib/order.actions"
import { FinancialDashboard } from "@/components/report/financial-dashboard"

function parseRange(value: string | string[] | undefined): ReportRange {
  return value === "day" || value === "month" ? value : "week"
}

async function DashboardContent({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range: rawRange } = await searchParams
  const session = await getSession()
  if (!session) redirect("/login")

  const store = await getSessionStore(session)
  if (!store) redirect("/login")

  const range = parseRange(rawRange)
  const since = new Date()
  if (range === "day") since.setHours(0, 0, 0, 0)
  else if (range === "week") since.setDate(since.getDate() - 6)
  else since.setDate(since.getDate() - 29)

  const [report, insights] = await Promise.all([
    getFinancialReport(store.id, range),
    getStoreInsights(store.id, since),
  ])

  return (
    <FinancialDashboard
      report={report}
      range={range}
      storeName={store.name}
      insights={insights}
      dailyTarget={store.dailyRevenueTarget}
    />
  )
}

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Memuat laporan keuangan…</p>}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  )
}