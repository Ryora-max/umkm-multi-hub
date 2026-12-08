import Link from "next/link"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { getSession } from "@/lib/auth"
import { AuthLoading, AuthShell } from "@/components/auth/auth-shell"
import { LoginForm } from "@/components/auth/login-form"

async function LoginContent() {
  if (await getSession()) redirect("/dashboard/admin")

  return (
    <AuthShell
      title="Masuk"
      description="Masuk untuk mengelola toko Anda."
      footer={
        <>
          Belum punya toko?{" "}
          <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/register">
            Daftar
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <LoginContent />
    </Suspense>
  )
}
