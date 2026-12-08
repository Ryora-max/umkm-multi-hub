"use client"

import { useActionState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { lookupInvoiceAction, type LookupResult } from "@/lib/invoice.actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function InvoiceLookupForm() {
  const [state, formAction, pending] = useActionState<LookupResult, FormData>(lookupInvoiceAction, undefined)
  const router = useRouter()
  const redirected = useRef(false)

  useEffect(() => {
    if (state?.token && !redirected.current) {
      redirected.current = true
      router.push(`/order/${state.token}`)
    }
  }, [state, router])

  return (
    <form action={formAction} className="mx-auto flex w-full max-w-md flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="lookupCode">Kode Invoice</Label>
        <Input id="lookupCode" name="code" required placeholder="INV123456" maxLength={20} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="lookupWhatsApp">4 Digit Terakhir WhatsApp</Label>
        <Input
          id="lookupWhatsApp"
          name="whatsapp"
          type="tel"
          inputMode="numeric"
          required
          placeholder="7890"
          maxLength={4}
        />
      </div>
      {state?.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Mencari…" : "Cari Pesanan"}
      </Button>
    </form>
  )
}
