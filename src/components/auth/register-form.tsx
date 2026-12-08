"use client"

import { useActionState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export type RegisterFormProps = {
  action: typeof import("@/lib/auth.actions").registerAction
  submitLabel?: string
  sellerMode?: boolean
}

export function RegisterForm({ action, submitLabel = "Daftar", sellerMode = true }: RegisterFormProps) {
  const [state, formAction, pending] = useActionState(action, undefined)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nama Anda</Label>
        <Input id="name" name="name" autoComplete="name" placeholder="Nama lengkap" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="nama@contoh.com"
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
        <p className="text-xs text-muted-foreground">Minimal 8 karakter.</p>
      </div>
      {sellerMode && (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="storeName">Nama Toko</Label>
            <Input id="storeName" name="storeName" placeholder="Toko Sinar Jaya" required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="whatsapp">Nomor WhatsApp Penjual</Label>
            <Input
              id="whatsapp"
              name="whatsapp"
              type="tel"
              autoComplete="tel"
              placeholder="081234567890"
              required
            />
          </div>
        </>
      )}
      {state?.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Mendaftar…" : submitLabel}
      </Button>
    </form>
  )
}
