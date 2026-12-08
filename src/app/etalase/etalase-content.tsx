import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { SearchIcon, PackageIcon } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

interface EtalaseSearchParams {
  q?: string
  province?: string
  city?: string
}

export type { EtalaseSearchParams }

export default async function EtalaseContent({
  searchParams,
}: {
  searchParams: Promise<EtalaseSearchParams>
}) {
  const { q = "", province: provinceFilter = "", city: cityFilter = "" } = await searchParams

  // Filter options for dropdowns (distinct values)
  const provinces = await prisma.store.findMany({
    where: { province: { not: null } },
    select: { province: true },
    distinct: ["province"],
    orderBy: { province: "asc" },
  })

  const cities = await prisma.store.findMany({
    where: { city: { not: null } },
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  })

  // Main query: active stores with province/city set
  const stores = await prisma.store.findMany({
    where: {
      province: { not: null },
      ...(q ? { name: { contains: q } } : {}),
      ...(provinceFilter ? { province: provinceFilter } : {}),
      ...(cityFilter ? { city: cityFilter } : {}),
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      province: true,
      city: true,
      sellerWhatsApp: true,
      _count: { select: { products: { where: { isActive: true } } } },
    },
  })

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 lg:px-12 lg:py-12">
      {/* Header */}
      <header className="mb-8 text-center">
        <Badge variant="secondary" className="mb-3 text-sm">
          <PackageIcon className="size-3 mr-1" /> Direktori Toko
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl mb-3">
          Temukan Toko UMKM di Sekitar Anda
        </h1>
        <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
          Jelajahi etalase produk dari berbagai daerah. Filter berdasarkan provinsi, kota, atau cari nama toko.
        </p>
      </header>

      {/* Search & Filter */}
      <form action="" method="get" className="flex flex-wrap sm:flex-row gap-3 mb-8" role="search">
        <div className="relative flex-1 min-w-[200px]">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Cari nama toko…"
            className="pl-10"
            aria-label="Cari nama toko"
          />
        </div>
        <select
          name="province"
          defaultValue={provinceFilter}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Semua Provinsi</option>
          {provinces.map((p) => (
            <option key={p.province} value={p.province ?? ""}>
              {p.province}
            </option>
          ))}
        </select>
        <select
          name="city"
          defaultValue={cityFilter}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Semua Kota/Kabupaten</option>
          {cities.map((c) => (
            <option key={c.city} value={c.city ?? ""}>
              {c.city}
            </option>
          ))}
        </select>
        <Button type="submit">Tampilkan</Button>
      </form>

      {/* Results */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
        <span>{stores.length} toko</span>
        {(q || provinceFilter || cityFilter) && (
          <>
            <span className="font-medium">—</span>
            <span className="underline">reset filter</span>
          </>
        )}
      </div>

      {stores.length === 0 ? (
        <div className="text-center py-16">
          <PackageIcon className="mx-auto size-12 text-muted-foreground/50 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Toko tidak ditemukan</h2>
          <p className="text-muted-foreground">
            Coba ubah kata kunci atau hapus filter provinsi/kota.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stores.map((store) => (
            <Card key={store.id} className="overflow-hidden">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base font-semibold">{store.name}</CardTitle>
                  <Badge variant="secondary" className="text-xs">
                    {store.city || "—"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{store.province}</p>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {store._count.products} produk aktif
                </p>
                <a
                  href={`https://wa.me/${store.sellerWhatsApp.replace(/\D/g, "").replace(/^0/, "62")}?text=${encodeURIComponent(`Halo ${store.name}, saya ingin bertanya produk Anda.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Hubungi via WhatsApp
                </a>
              </CardContent>
              <CardFooter>
                <Link href={`/toko/${store.slug}`}>
                  <Button variant="outline" className="w-full gap-2">
                    Buka Etalase
                    <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" className="size-3.5">
                      <path d="M9 5l7 7-7 7" />
                    </svg>
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}