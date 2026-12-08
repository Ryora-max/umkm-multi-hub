import Link from "next/link"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { InvoiceLookupForm } from "@/components/order/lookup-form"
import { SearchIcon, PackageIcon } from "lucide-react"

export default function CekPesananPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-6 py-10">
      <Card className="w-full shadow-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <SearchIcon className="size-6" />
          </div>
          <CardTitle className="text-2xl">Cari Pesanan</CardTitle>
          <CardDescription>
            Lacak status pesanan dari perangkat mana pun dengan Kode Invoice dan 4 digit terakhir nomor WhatsApp Anda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InvoiceLookupForm />
        </CardContent>
        <CardFooter className="flex flex-col gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <PackageIcon className="size-3.5" />
            <span>Memerlukan Kode Invoice dari halaman konfirmasi atau pesan WhatsApp.</span>
          </div>
          <div>
            Kembali ke <Link href="/" className="ml-1 underline font-medium text-foreground">beranda</Link>.
          </div>
        </CardFooter>
      </Card>
    </main>
  )
}
