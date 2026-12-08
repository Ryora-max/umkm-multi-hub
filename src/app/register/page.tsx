import Link from "next/link"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { getSession } from "@/lib/auth"
import { AuthLoading, AuthShell } from "@/components/auth/auth-shell"
import { RegisterForm } from "@/components/auth/register-form"
import { registerAction } from "@/lib/auth.actions"

async function RegisterContent() {
  if (await getSession()) redirect("/dashboard/admin")

  return (
    <AuthShell
      title="Daftar Penjual"
      description="Buat akun pemilik dan toko pertama Anda."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/login">
            Masuk
          </Link>
        </>
      }
    >
      <RegisterForm action={registerAction} sellerMode={true} />
    </AuthShell>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <RegisterContent />
    </Suspense>
  )
}
