import { Suspense } from "react"
import type { Metadata } from "next"
import EtalaseContent, { type EtalaseSearchParams } from "./etalase-content"

export const metadata: Metadata = {
  title: "Etalase UMKM — UMKM Multi Hub by Ryora",
  description: "Direktori toko UMKM per daerah. Cari toko berdasarkan provinsi, kota, atau nama.",
}

export default function EtalasePage({ searchParams }: { searchParams: Promise<EtalaseSearchParams> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground text-center py-12">Memuat direktori toko…</p>}>
      <EtalaseContent searchParams={searchParams} />
    </Suspense>
  )
}