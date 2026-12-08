import { redirect } from "next/navigation"
import { Suspense } from "react"
import { getSession } from "@/lib/auth"
import { getSessionStore } from "@/lib/store"
import {
  BankAccountForm,
  DailyTargetForm,
  ManagerAndPrivacyCard,
  QrisForm,
  ShareStorefrontCard,
  StoreProfileForm,
} from "@/components/settings/settings-forms"

async function PengaturanContent() {
  const session = await getSession()
  if (!session) redirect("/login")

  const store = await getSessionStore(session)
  if (!store) redirect("/login")

  const isOwner = session.role === "OWNER"

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pengaturan Toko</h1>
        <p className="text-sm text-muted-foreground">
          Profil etalase, rekening pembayaran, QRIS, dan pengelola bersama.
        </p>
      </div>
      <ShareStorefrontCard slug={store.slug} storeName={store.name} />
      <StoreProfileForm store={store} />
      <BankAccountForm store={store} isOwner={isOwner} />
      <QrisForm store={store} isOwner={isOwner} />
      <DailyTargetForm store={store} />
      <ManagerAndPrivacyCard store={store} isOwner={isOwner} />
    </div>
  )
}

export default function PengaturanPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Memuat pengaturan…</p>}>
      <PengaturanContent />
    </Suspense>
  )
}