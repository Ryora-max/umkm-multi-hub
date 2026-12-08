import Link from "next/link"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { getBuyerSession } from "@/lib/auth"
import { AuthLoading, AuthShell } from "@/components/auth/auth-shell"
import { RegisterForm } from "@/components/auth/register-form"
import { registerBuyerAction } from "@/lib/auth.actions"

async function BuyerRegisterContent() {
  if (await getBuyerSession()) redirect("/dashboard/pembeli")

  return (
    <AuthShell
      title="Daftar Pembeli"
      description="Buat akun pembeli untuk melihat riwayat pesanan."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/dashboard/pembeli/login">
            Masuk
          </Link>
        </>
      }
    >
      <RegisterForm action={registerBuyerAction} submitLabel="Daftar" sellerMode={false} />
    </AuthShell>
  )
}

export default function BuyerRegisterPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <BuyerRegisterContent />
    </Suspense>
  )
}