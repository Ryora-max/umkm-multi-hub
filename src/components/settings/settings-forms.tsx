"use client"

import { useActionState, useState } from "react"
import { LockIcon, Trash2Icon, UploadIcon } from "lucide-react"
import {
  addManagerAction,
  deleteQrisAction,
  removeManagerAction,
  toggleHideHppAction,
  updateBankAction,
  updateDailyTargetAction,
  updateStoreProfileAction,
  uploadQrisAction,
  type ActionResult,
} from "@/lib/settings.actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { waMeLink } from "@/lib/store"
import { formatIDR } from "@/lib/format"

type StoreData = {
  name: string
  slug: string
  sellerWhatsApp: string
  province: string | null
  city: string | null
  bankName: string | null
  bankAccountNumber: string | null
  bankAccountName: string | null
  qrisImageUrl: string | null
  hideHppFromManager: boolean
  dailyRevenueTarget: number | null
  manager: { id: string; name: string | null; email: string } | null
}

function StatusMessage({ result }: { result: ActionResult }) {
  if (!result) return null
  if (result.error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {result.error}
      </p>
    )
  }
  if (result.success) {
    return (
      <p className="text-sm text-emerald-600 dark:text-emerald-400" role="status">
        {result.success}
      </p>
    )
  }
  return null
}

function OwnerOnlyBadge({ locked }: { locked: boolean }) {
  if (!locked) return null
  return (
    <Badge variant="outline" className="gap-1">
      <LockIcon className="size-3" />
      Khusus Pemilik Utama
    </Badge>
  )
}

export function StoreProfileForm({ store }: { store: StoreData }) {
  const [slugPreview, setSlugPreview] = useState(store.slug)
  const [state, formAction, pending] = useActionState(updateStoreProfileAction, undefined)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profil Toko & Etalase</CardTitle>
        <CardDescription>Informasi utama toko dan URL etalase unik untuk pembeli.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Nama Toko</Label>
            <Input id="name" name="name" defaultValue={store.name} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="slug">Slug URL Etalase</Label>
            <p className="sr-only">Slug</p>
            <Input
              id="slug"
              name="slug"
              defaultValue={store.slug}
              onChange={(e) =>
                setSlugPreview(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9-]+/g, "-")
                    .replace(/^-+|-+$/g, "")
                )
              }
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              required
            />
            <p className="text-xs text-muted-foreground">
              Alamat etalase: <code className="font-mono">/toko/{slugPreview || "slug-toko"}</code>
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="sellerWhatsApp">Nomor WhatsApp Penjual</Label>
            <Input
              id="sellerWhatsApp"
              name="sellerWhatsApp"
              type="tel"
              defaultValue={store.sellerWhatsApp}
              placeholder="081234567890"
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="province">Provinsi</Label>
              <Input
                id="province"
                name="province"
                defaultValue={store.province ?? ""}
                placeholder="Contoh: Jawa Barat"
                maxLength={80}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="city">Kota / Kabupaten</Label>
              <Input
                id="city"
                name="city"
                defaultValue={store.city ?? ""}
                placeholder="Contoh: Bandung"
                maxLength={80}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Wilayah dipakai untuk filter direktori etalase di halaman <code className="font-mono">/etalase</code>.
          </p>
          <StatusMessage result={state} />
          <div>
            <Button type="submit" disabled={pending}>
              {pending ? "Menyimpan…" : "Simpan Profil Toko"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export function BankAccountForm({ store, isOwner }: { store: StoreData; isOwner: boolean }) {
  const [state, formAction, pending] = useActionState(updateBankAction, undefined)

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Rekening Bank Penjual</CardTitle>
            <CardDescription>Digunakan untuk pembayaran transfer bank di invoice.</CardDescription>
          </div>
          <OwnerOnlyBadge locked={!isOwner} />
        </div>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="bankName">Nama Bank</Label>
              <Input
                id="bankName"
                name="bankName"
                defaultValue={store.bankName ?? ""}
                placeholder="BCA / BRI / Mandiri"
                disabled={!isOwner}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="bankAccountNumber">Nomor Rekening</Label>
              <Input
                id="bankAccountNumber"
                name="bankAccountNumber"
                defaultValue={store.bankAccountNumber ?? ""}
                placeholder="1234567890"
                disabled={!isOwner}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="bankAccountName">Nama Pemilik Rekening</Label>
              <Input
                id="bankAccountName"
                name="bankAccountName"
                defaultValue={store.bankAccountName ?? ""}
                placeholder="Nama sesuai buku tabungan"
                disabled={!isOwner}
              />
            </div>
          </div>
          <StatusMessage result={state} />
          {isOwner ? (
            <div>
              <Button type="submit" disabled={pending}>
                {pending ? "Menyimpan…" : "Simpan Rekening"}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Perubahan rekening bank dikunci khusus untuk Pemilik Utama (OWNER).
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  )
}

export function QrisForm({ store, isOwner }: { store: StoreData; isOwner: boolean }) {
  const [uploadState, uploadAction, uploading] = useActionState(uploadQrisAction, undefined)
  const [deleteState, deleteAction, deleting] = useActionState(deleteQrisAction, undefined)

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>QRIS Statis</CardTitle>
            <CardDescription>
              Terima JPG, PNG, atau WebP maksimal 2MB. Disimpan aman di luar folder publik.
            </CardDescription>
          </div>
          <OwnerOnlyBadge locked={!isOwner} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {store.qrisImageUrl ? (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={store.qrisImageUrl}
              alt={`QRIS Statis ${store.name}`}
              className="size-44 rounded-lg border bg-white object-contain p-2"
            />
            {isOwner ? (
              <form action={deleteAction}>
                <Button type="submit" variant="destructive" size="sm" disabled={deleting}>
                  <Trash2Icon />
                  {deleting ? "Menghapus…" : "Hapus QRIS"}
                </Button>
              </form>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada gambar QRIS statis.</p>
        )}

        {isOwner ? (
          <form action={uploadAction} className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="qrisFile">Unggah Foto QRIS Baru</Label>
              <Input
                id="qrisFile"
                name="qrisFile"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
              />
            </div>
            <StatusMessage result={uploadState ?? deleteState} />
            <div>
              <Button type="submit" disabled={uploading}>
                <UploadIcon />
                {uploading ? "Mengunggah…" : "Simpan QRIS"}
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-xs text-muted-foreground">
            Upload dan penghapusan QRIS dikunci khusus untuk Pemilik Utama (OWNER).
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export function ManagerAndPrivacyCard({
  store,
  isOwner,
}: {
  store: StoreData
  isOwner: boolean
}) {
  const [privacyState, privacyAction, savingPrivacy] = useActionState(toggleHideHppAction, undefined)
  const [addState, addAction, adding] = useActionState(addManagerAction, undefined)
  const [removeState, removeAction, removing] = useActionState(removeManagerAction, undefined)

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Pengelola Bersama &amp; Privasi HPP</CardTitle>
            <CardDescription>
              Maksimal 1 akun Pengelola Bersama (MANAGER) per toko.
            </CardDescription>
          </div>
          <OwnerOnlyBadge locked={!isOwner} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <form action={privacyAction} className="flex flex-col gap-3 rounded-lg border p-4">
          <div className="flex items-start gap-3">
            <input
              id="hideHpp"
              type="checkbox"
              name="hideHppFromManager"
              value="true"
              defaultChecked={store.hideHppFromManager}
              className="mt-0.5 size-4 rounded border-input text-primary focus-visible:ring-ring focus-visible:ring-2"
            />
            <input type="hidden" name="hideHppFromManager" value="false" />
            <div className="flex flex-col gap-1">
              <Label htmlFor="hideHpp" className="cursor-pointer leading-snug">
                Sembunyikan Harga Modal (HPP) &amp; Laba Bersih dari Pengelola
              </Label>
              <p className="text-xs text-muted-foreground">
                Saat aktif, Pengelola Bersama tidak dapat melihat harga modal produk, snapshot HPP,
                total kerugian stok, maupun laba bersih.
              </p>
            </div>
          </div>
          <StatusMessage result={privacyState} />
          {isOwner ? (
            <div>
              <Button type="submit" size="sm" variant="secondary" disabled={savingPrivacy}>
                {savingPrivacy ? "Menyimpan…" : "Simpan Pengaturan Privasi"}
              </Button>
            </div>
          ) : null}
        </form>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">Akun Pengelola Bersama (Maks. 1)</h3>
          {store.manager ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
              <div>
                <div className="flex items-center gap-2 font-medium">
                  {store.manager.name || "Tanpa Nama"}
                  <Badge variant="secondary">MANAGER</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{store.manager.email}</p>
              </div>
              {isOwner ? (
                <form action={removeAction}>
                  <Button type="submit" variant="destructive" size="sm" disabled={removing}>
                    {removing ? "Mencabut…" : "Cabut Akses"}
                  </Button>
                </form>
              ) : null}
            </div>
          ) : isOwner ? (
            <form action={addAction} className="flex flex-col gap-3 rounded-lg border p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="managerName">Nama Pengelola</Label>
                  <Input id="managerName" name="managerName" placeholder="Budi" />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="managerEmail">Email Login</Label>
                  <Input
                    id="managerEmail"
                    name="managerEmail"
                    type="email"
                    placeholder="pengelola@contoh.com"
                    required
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="managerPassword">Password</Label>
                  <Input
                    id="managerPassword"
                    name="managerPassword"
                    type="password"
                    minLength={8}
                    required
                  />
                </div>
              </div>
              <StatusMessage result={addState ?? removeState} />
              <div>
                <Button type="submit" size="sm" disabled={adding}>
                  {adding ? "Menambahkan…" : "Tambah Pengelola Bersama"}
                </Button>
              </div>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada pengelola terdaftar.</p>
          )}
          {store.manager ? <StatusMessage result={removeState} /> : null}
        </div>
      </CardContent>
    </Card>
  )
}

export function DailyTargetForm({ store }: { store: StoreData }) {
  const [state, formAction, pending] = useActionState(updateDailyTargetAction, undefined)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Target Omzet Harian</CardTitle>
        <CardDescription>Progress bar di Ringkasan akan dibandingkan dengan omzet hari ini.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="dailyRevenueTarget">Target (Rp, kosong = nonaktif)</Label>
            <Input
              id="dailyRevenueTarget"
              name="dailyRevenueTarget"
              type="number"
              min={0}
              step={1000}
              inputMode="numeric"
              defaultValue={store.dailyRevenueTarget ?? ""}
              placeholder="Contoh: 500000"
            />
            {store.dailyRevenueTarget ? (
              <p className="text-xs text-muted-foreground">Saat ini: {formatIDR(store.dailyRevenueTarget)}</p>
            ) : null}
          </div>
          <StatusMessage result={state} />
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Menyimpan…" : "Simpan Target"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export function ShareStorefrontCard({ slug, storeName }: { slug: string; storeName: string }) {
  const [copied, setCopied] = useState(false)
  const url = typeof window !== "undefined" ? `${window.location.origin}/toko/${slug}` : `/toko/${slug}`
  const waText = `Halo! Kunjungi etalase ${storeName}: ${url}`

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bagikan Etalase</CardTitle>
        <CardDescription>Salin atau kirim link ke pelanggan via WhatsApp.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input readOnly value={url} className="min-w-[200px] flex-1 font-mono text-xs" />
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(url)
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            }}
          >
            {copied ? "Tersalin ✓" : "Salin Link"}
          </Button>
          <Button size="sm" render={<a href={waMeLink("", waText)} target="_blank" rel="noreferrer" />}>
            Bagikan via WA
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Setiap invoice otomatis membawa link pesanan rahasia — pelanggan bisa melacak tanpa login.
        </p>
      </CardContent>
    </Card>
  )
}
