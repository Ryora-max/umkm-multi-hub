import type { ReactNode } from "react"
import Link from "next/link"
import { PackageIcon } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

type AuthShellProps = {
  title: string
  description: string
  children: ReactNode
  footer: ReactNode
}

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <main className="flex min-h-screen flex-1 items-center justify-center bg-muted/40 px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <PackageIcon className="size-6" />
          </div>
          <CardTitle className="text-2xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
        <CardFooter className="flex flex-col gap-3 text-sm text-muted-foreground">
          {footer}
          <div className="pt-2 border-t">
            <Link href="/" className="text-primary underline-offset-4 hover:underline text-sm">
              ← Kembali ke beranda
            </Link>
          </div>
        </CardFooter>
      </Card>
    </main>
  )
}

export function AuthLoading() {
  return (
    <main className="flex min-h-screen flex-1 items-center justify-center bg-muted/40 px-4">
      <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
        <div className="size-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span>Memuat…</span>
      </div>
    </main>
  )
}
