# UMKM Multi Hub by Ryora

Platform web manajemen toko UMKM dengan **tiga pintu masuk** yang jelas:

1. **Etalase anonim** (`/toko/[slug]`) — pembeli melihat produk, menambah ke keranjang, checkout, dan melacak pesanan lewat kode invoice tanpa akun.
2. **Dashboard Pembeli** (`/dashboard/pembeli/*`) — pembeli yang punya akun melihat riwayat pesanan lintas toko dan mengunggah bukti pembayaran.
3. **Dashboard Admin / Penjual** (`/dashboard/admin/*`) — penjual mengelola produk, stok, pesanan, pengeluaran, laporan keuangan, pengaturan toko, dan bukti bayar masuk.

Pembayaran bersifat **satu arah tanpa COD**: Transfer Bank atau QRIS Statis. Pesanan yang sudah dibayar tidak dapat dibatalkan/refund.

Fokus saat ini: **1 user = 1 toko** (multi-store pernah dicoba lalu di-revert).

## Stack

- **Next.js 16.5** (App Router, `src/`) + React 19, `cacheComponents: true`, `partialPrefetching: true`, Turbopack CSS
- **shadcn/ui** style `base-nova` di atas `@base-ui/react` (pakai prop `render`, bukan `asChild`)
- **Prisma v6** (`@prisma/client@^6.19.3`) + SQLite untuk lokal (`DATABASE_URL="file:./dev.db"`) atau PostgreSQL untuk deployment gratis seperti Neon + Vercel/Render
- **Tailwind CSS 4**, font Geist

## Menjalankan

```powershell
Copy-Item .env.example .env   # DATABASE_URL="file:./dev.db", SESSION_SECRET >= 16 karakter
npm install
npx prisma db push
npm run seed                  # data demo (idempotent): 12 toko lintas daerah, 12 owner,
                              # 3 manager, 6 pembeli, 5–6 produk/toko, 5 status invoice
npm run dev                   # http://localhost:3000  (atau npm run start setelah build)
```

Akun demo (password sama `demo1234`, ganti setelah login pertama):

| Peran | Email | Pintu masuk |
|---|---|---|
| Penjual (Owner) | `owner@demo.local` (+ 12 owner `*@demo.local` per toko) | `/login` → `/dashboard/admin` |
| Manager | `manager1-3@demo.local` | `/login` → `/dashboard/admin` |
| Pembeli (Buyer) | `buyer@demo.local` (+ `siti/andi/rina/dewi/joko@demo.local`) | `/dashboard/pembeli/login` |

## Rute

| Rute | Keterangan |
|---|---|
| `/` | Landing 3 pintu + akun demo (copy-able) |
| `/toko/[slug]` | Etalase anonim (pencarian server-side `?q=`) |
| `/etalase` | Direktori toko aktif (filter Provinsi + Kota + pencarian) |
| `/checkout?store=[slug]` | Checkout (keranjang di localStorage) |
| `/order/[token]` | Detail pesanan + upload bukti bayar |
| `/cek-pesanan` | Lacak pesanan anonim (kode invoice + 4 digit WA terakhir) |
| `/login`, `/register`, `/daftar` | Auth penjual (`/daftar` = alias `/register`) |
| `/dashboard/admin` | Ringkasan keuangan (range harian/mingguan/bulanan) |
| `/dashboard/admin/produk` | Produk, stok, riwayat stok masuk (`StockEntry`), penyesuaian stok |
| `/dashboard/admin/pesanan` | Pesanan + badge realtime (poll 30s), tombol "Bukti" untuk bukti bayar |
| `/dashboard/admin/pengaturan` | Profil toko, rekening, QRIS, target harian, manager & privasi HPP |
| `/dashboard/pembeli` | Riwayat pesanan lintas toko (route group `(auth)`) |
| `/dashboard/pembeli/login`, `/dashboard/pembeli/daftar` | Auth pembeli |

Upload file disimpan sebagai binary di database (`UploadFile`) dan dilayani route privat: `/api/uploads/products/[filename]`, `/api/uploads/qris/[filename]`, `/api/uploads/payment-proof/[filename]`. Karena itu deployment gratis tidak membutuhkan persistent disk terpisah.

## Panduan pengguna

Panduan non-teknis untuk pemilik/pengelola toko tersedia di [`docs/manual-pemilik-toko.md`](docs/manual-pemilik-toko.md): pengaturan awal, produk & stok, pesanan/bukti bayar, ringkasan keuangan, pengeluaran, pengelola bersama, privasi HPP, dan troubleshooting.

## Deploy dengan Docker

Di VPS yang sudah memiliki Docker + Docker Compose:

```bash
cp .env.example .env
# isi SESSION_SECRET acak >=16 karakter, DOMAIN, CADDY_EMAIL,
# dan NEXT_PUBLIC_BASE_URL="https://domain-final.example"
docker compose --profile proxy up -d --build
```

Compose selalu memakai `DATABASE_URL="file:/data/dev.db"` di dalam container meskipun `.env` lokal memakai `file:./dev.db`, dan build Compose memakai `DATABASE_PROVIDER=sqlite`. Saat container start, `docker-entrypoint.sh` menjalankan `npx prisma db push --skip-generate` sebelum `next start`, jadi schema SQLite dibuat/diselaraskan otomatis di volume `/data`. Tanpa domain/proxy, aplikasi tetap bisa dijalankan dengan `docker compose up -d --build`; service mem-publish port host `APP_PORT` (default `3000`) ke port container `3000`, sehingga bisa diakses langsung atau dipasang di belakang reverse proxy lain.

Untuk deployment gratis berbasis PostgreSQL (Vercel/Render + Neon), upload produk/QRIS/bukti bayar disimpan di database sehingga tidak perlu persistent disk berbayar. `npm run build` menjalankan `scripts/prisma-generate.mjs`: script memilih `prisma/schema.postgres.prisma` otomatis bila `DATABASE_URL` berawal `postgres`, atau bila `DATABASE_PROVIDER=postgresql` diisi eksplisit. Environment produksi yang diperlukan:

```bash
DATABASE_URL="postgresql://..."
SESSION_SECRET="rahasia-acak-minimal-16-karakter"
NEXT_PUBLIC_BASE_URL="https://nama-app.vercel.app"   # atau domain final/Render
```

Khusus Docker/Render, Dockerfile default memakai `DATABASE_PROVIDER=postgresql`; `SEED_DEMO="true"` opsional untuk mengisi data demo saat container start. Khusus Vercel, schema sudah dipush sekali ke Neon dengan `npx prisma db push --schema prisma/schema.postgres.prisma`; data demo juga bisa diisi sekali dari lokal memakai `DATABASE_URL` Neon + `npm run seed`.

CI menjalankan build Docker dan smoke test halaman utama plus `/api/health`. Untuk deploy otomatis, isi secrets `SSH_HOST`, `SSH_USER`, `SSH_KEY` dan variable `DEPLOY_DIR` di GitHub repository.

## Verifikasi

Jalankan berurutan saat rute/skema berubah (assistant harus membaca `node_modules/next/dist/docs/` sebelum menulis kode Next.js):

```powershell
npx prisma validate
npx next typegen          # wajib setelah route/layout berubah / di workspace bersih (butuh .next/types)
npx tsc --noEmit
npm run lint
npm run build
```

Perintah lain: `npm run seed` (data demo idempotent), `npm run selfcheck` (cek fungsi lib), `npm run smoke` (smoke test route terhadap server yang berjalan; set `$env:PORT` bila bukan 3002), `npm run test:logic` (unit test invoice state machine + stok, tanpa DB), `npm run backup` (arsip SQLite + uploads), `npx prisma studio` (inspeksi SQLite di `prisma/dev.db`).

## Catatan desain

- **Isolasi tenant:** semua model transaksi/master mencantumkan `storeId` (termasuk denormalisasi di `InvoiceItem`); setiap query dan mutasi di server dibatasi `storeId` dari sesi terverifikasi. Import singleton dari `@/lib/prisma`.
- **Sesi terpisah:** penjual memakai cookie `toko_session`, pembeli memakai `toko_buyer_session` (`src/lib/auth.ts`). Password PBKDF2; cookie ditandatangani HMAC dan diverifikasi ulang ke DB pada setiap akses sehingga perubahan peran/penghapusan pengelola langsung berlaku.
- **Peran & privasi HPP:** `UserRole` = `OWNER` | `MANAGER` | `BUYER`. Satu `Store` punya satu `ownerId` dan maksimal satu `managerId`. Bila `Store.hideHppFromManager` aktif (default `true`), `costPrice`, `unitCost`, `totalLoss`, dan laba bersih **dihapus dari DTO server-side** untuk MANAGER — bukan hanya disembunyikan di UI.
- **Uang & snapshot:** semua kolom moneter (`costPrice`, `sellPrice`, `unitPrice`, `unitCost`, `totalLoss`, `subtotal`, `total`, `amount`) adalah IDR integer (`Int`). Snapshot waktu transaksi disimpan (`StockAdjustment.unitCost`/`totalLoss`, `InvoiceItem.productName`/`unitCost`). `InvoiceItem` punya `@@unique([invoiceId, productId, itemStatus])` sehingga satu produk dapat terbagi baris `READY` dan `PO` pada invoice yang sama.
- **Alur invoice:** `UNPAID` → `PAID` → `COMPLETED` (dengan `paidAt`/`completedAt`), `EXPIRED` otomatis setelah 2 jam (lazy-expire saat etalase/detail dibuka), `VOID`. Bukti bayar disimpan di `Invoice.paymentProofUrl`; pesanan pembeli terdaftar tercatat di `Invoice.buyerUserId` (relasi `BuyerInvoices`).
- **Stok:** mode `READY_STRICT` | `AUTO_PO` | `FULL_PO`. Restok tercatat di `StockEntry` sebagai audit stok masuk.
