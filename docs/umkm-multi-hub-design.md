# Desain: UMKM Multi Hub by Ryora

Tanggal: 2026-12-08
Status: selesai (5 fase, commit terakhir `3b1af27`)

## Tujuan

Mengubah aplikasi 3 pintu menjadi **UMKM Multi Hub by Ryora**: platform multi-toko
dengan direktori etalase per daerah, tampilan warna yang terbaca di light/dark,
data demo lengkap, dan semua alur transaksi diluruskan.

## Non-tujuan

- Tidak menambah fitur AI di dalam aplikasi.
- Tidak mengubah aturan inti **1 user = 1 toko**.
- Tidak menambah dependensi baru bila stdlib/instalasi ada cukup.
- COD tetap tidak ada; pembayaran satu arah (transfer/QRIS).

## Keputusan yang sudah disepakati

| Hal | Keputusan |
|---|---|
| Nama | UMKM Multi Hub, dengan "by Ryora" di sebelah nama |
| Etalase | Direktori banyak toko per daerah + halaman per toko tetap ada |
| Wilayah | Field `province` + `city` pada `Store` |
| Warna | Audit kontras light/dark, palet violet dipertahankan |
| WhatsApp demo | `08872302983` untuk semua `sellerWhatsApp` seed |
| Data demo | 12 toko lintas daerah, banyak pembeli, pesanan & stok terisi |
| Flow | Semua diluruskan (checkout, bukti bayar, void/stok, offline/struk, keuangan, pengaturan) |
| Testing | Playwright CLI `--headed`, skenario multi-akun & multi-toko |
| Eksekusi | Bertahap per fase, tiap fase diverifikasi + commit |

## Fase

### Fase 1 — Rebrand + perbaikan kontras
- Ganti "UMKM Multi-Toko" menjadi "UMKM Multi Hub" + badge "by Ryora" di landing,
  layout dashboard, `README.md`, metadata, dan seed.
- Audit kontras: cari warna hardcoded yang hilang di dark mode (mis.
  `text-emerald-600`, `text-violet-100` di latar terang) dan ganti ke token atau
  tambahkan varian `dark:`.
- Palet violet dipertahankan.
- Verifikasi: `tsc`, `lint`, `build`; commit.

### Fase 2 — Direktori regional
- Prisma: tambah `province` dan `city` (String?) ke `Store`; `prisma db push`.
- Rute baru `/etalase`: daftar toko aktif, filter Provinsi + Kota, pencarian nama.
- Form Pengaturan: tambah isian Provinsi & Kota.
- Landing: CTA utama ke `/etalase`, tetap ada tautan per toko demo.
- Verifikasi + commit.

### Fase 3 — Seed 12 toko & akun
- 12 toko di provinsi/kota berbeda. Karena aturan 1 user = 1 toko, dibuat 12 akun
  owner (satu per toko) + beberapa manager untuk demo privasi HPP + 6 pembeli.
- Tiap toko: 5–8 produk, stok masuk, beberapa invoice lintas status
  (Menunggu Bayar, Lunas, Selesai, Kedaluwarsa, Dibatalkan), pengeluaran.
- Semua `sellerWhatsApp` = `08872302983`.
- Seed idempotent; verifikasi + commit.

### Fase 4 — Luruskan alur
- Checkout: validasi, instruksi bayar, kode unik.
- Halaman pesanan: countdown, upload bukti, konfirmasi WA.
- Admin pesanan: Konfirmasi Lunas (potong stok + fallback PO), Void (kembalikan
  stok + `StockEntry`), Selesai, struk, penjualan offline.
- Keuangan: rentang harian/mingguan/bulanan, pengeluaran, CSV.
- Pengaturan: profil, rekening, QRIS, target, manager & privasi HPP.
- Verifikasi + commit.

### Fase 5 — Retest Playwright headed
- Skenario multi-akun: owner login, buyer login, checkout anonim, upload bukti,
  Konfirmasi Lunas, Selesai, Void, penjualan offline, filter direktori regional.
- Cek console 0 error + kontras terbaca.
- Verifikasi + commit.

## Verifikasi tiap fase

`npx prisma validate` / `db push` → `npx next typegen` → `npx tsc --noEmit` →
`npm run lint` → `npm run build` → `npm run selfcheck`, lalu commit fase.

## Risiko

- Perubahan `Store` schema butuh `db push`; data lama tetap aman (field opsional).
- Seed besar bisa lambat; dibuat idempotent agar aman diulang.
- Rebrand menyentuh banyak file; dikerjakan per fase agar mudah dilacak.
