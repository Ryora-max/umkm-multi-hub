import Link from "next/link"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { getBuyerSession } from "@/lib/auth"
import { AuthLoading, AuthShell } from "@/components/auth/auth-shell"
import { LoginForm } from "@/components/auth/login-form"
import { loginBuyerAction } from "@/lib/auth.actions"

async function BuyerLoginContent() {
  if (await getBuyerSession()) redirect("/dashboard/pembeli")

  return (
    <AuthShell
      title="Masuk Pembeli"
      description="Masuk untuk melihat riwayat pesanan lintas toko."
      footer={
        <>
          Belum punya akun?{" "}
          <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/dashboard/pembeli/daftar">
            Daftar
          </Link>
        </>
      }
    >
      <LoginForm action={loginBuyerAction} submitLabel="Masuk" />
    </AuthShell>
  )
}

export default function BuyerLoginPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <BuyerLoginContent />
    </Suspense>
  )
}