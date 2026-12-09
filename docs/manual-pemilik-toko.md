# Manual Pemilik Toko

Panduan singkat memakai aplikasi TOKO untuk pemilik dan pengelola toko. Semua nama tombol dan menu di dokumen ini mengikuti tulisan yang muncul di aplikasi.

## 1. Mengenal tiga pintu aplikasi

Aplikasi mempunyai tiga bagian utama:

1. **Etalase toko** di alamat `/toko/[slug]` — tempat pelanggan melihat produk dan memesan tanpa login.
2. **Dashboard pembeli** di `/dashboard/pembeli` — tempat pembeli yang mempunyai akun melihat riwayat pesanannya.
3. **Dashboard admin** di `/dashboard/admin` — tempat pemilik atau pengelola mengatur toko.

Setelah masuk sebagai penjual, menu admin yang tersedia adalah:

- **Produk & Stok**
- **Ringkasan**
- **Pesanan**
- **Pengaturan**
- **Keluar**

Angka pada menu **Pesanan** menunjukkan pesanan yang masih menunggu tindakan.

## 2. Pengaturan awal toko

Buka menu **Pengaturan** untuk melengkapi toko sebelum link etalase dibagikan.

### Bagikan Etalase

Pada kartu **Bagikan Etalase**, aplikasi menampilkan link toko Anda. Gunakan:

- **Salin Link** untuk menyalin alamat etalase.
- **Bagikan via WA** untuk mengirim link melalui WhatsApp.

Simpan link ini untuk ditempatkan di bio media sosial, katalog, atau pesan promosi.

### Diretori Etalase (`/etalase`)

Selain link toko sendiri (`/toko/[slug]`), aplikasi menyediakan halaman direktori toko aktif di `/etalase`. Pelanggan dapat:
- Memfilter toko berdasarkan **Provinsi** dan **Kota**
- Mencari nama toko
- Melihat daftar toko yang sudah lengkapi **Nama**, **Provinsi**, **Kota**, dan **Slug**

Pastikan **Profil Toko** di atas (termasuk Provinsi & Kota) sudah diisi agar toko Anda muncul di direktori ini.

### Profil Toko & Etalase

Isi data berikut:

- **Nama Toko**
- **Provinsi** & **Kota** — wilayah toko. Dipakai untuk menampilkan toko di direktori `/etalase` agar pelanggan dapat mencari dan menyaring toko berdasarkan daerah.
- **Slug URL Etalase** — bagian akhir alamat toko, misalnya `sinar-jaya` menghasilkan alamat `/toko/sinar-jaya`.
- **Nomor WhatsApp Penjual**

Setelah selesai, klik **Simpan Profil Toko**.

Hati-hati bila mengubah slug: alamat etalase lama tidak lagi menjadi alamat toko yang aktif, dan link yang sudah dibagikan perlu diperbarui.

### Rekening Bank Penjual

Isi:

- **Nama Bank**
- **Nomor Rekening**
- **Nama Pemilik Rekening**

Klik **Simpan Rekening**. Pengaturan ini hanya dapat diubah oleh **Pemilik Utama (OWNER)**.

Data rekening akan tampil pada etalase dan halaman pesanan pelanggan.

### QRIS Statis

Pemilik dapat mengunggah gambar QRIS melalui **Unggah Foto QRIS Baru**, lalu klik **Simpan QRIS**.

Format yang diterima adalah JPG, PNG, atau WebP dengan ukuran maksimal 2MB. Jika QRIS perlu diganti, unggah gambar baru. Tombol **Hapus QRIS** tersedia untuk menghapus gambar yang sedang aktif.

Pengaturan QRIS hanya dapat diubah oleh Pemilik Utama.

### Target Omzet Harian

Pada kartu **Target Omzet Harian**, isi target dalam rupiah pada kolom **Target (Rp, kosong = nonaktif)**, misalnya `500000`, lalu klik **Simpan Target**.

Target yang aktif akan dipakai oleh progress bar **Target Omzet Hari Ini** pada halaman Ringkasan. Kolom target boleh dikosongkan bila tidak ingin memakai target harian.

## 3. Mengelola produk dan stok

Buka menu **Produk & Stok**, lalu klik **Tambah Produk** untuk membuat produk baru.

### Mengisi produk baru

Lengkapi data berikut:

- **Nama Produk**
- **SKU (opsional)** — kode internal toko, misalnya `SNK-001`.
- **Deskripsi Singkat** — bahan, ukuran, atau catatan produk.
- **Harga Modal (HPP)** — hanya tampil untuk pemilik atau ketika privasi HPP untuk pengelola dimatikan.
- **Harga Jual**
- **Stok Fisik**
- **Mode Stok**
- **Foto Produk** — unggah file JPG/PNG/WebP maksimal 2MB atau isi URL foto.

Klik **Tambah Produk** untuk menyimpan. Bila file foto diunggah, file tersebut diprioritaskan dibanding URL.

### Memilih mode stok

Pilih mode sesuai cara Anda berjualan:

- **Ready Stock Ketat** — produk hanya dijual bila stok fisik tersedia.
- **Auto-PO saat Stok Habis** — produk menjadi Pre-Order secara otomatis ketika stok habis.
- **Full PO** — semua pesanan produk selalu berstatus Pre-Order.

Pada etalase, pelanggan dapat melihat label **Ready Stock**, **Stok Menipis**, **Stok Habis**, atau **Pre-Order (PO)**.

### Mengedit, menonaktifkan, dan menghapus produk

Setiap produk mempunyai tombol:

- **Edit** untuk mengubah nama, harga, stok, mode stok, foto, dan deskripsi.
- **Sesuaikan Stok** untuk mencatat barang hilang atau rusak.
- **Stok Masuk** untuk menambah stok dari supplier.
- **Hapus** untuk menghapus produk setelah konfirmasi.

Saat mengedit produk, centang atau kosongkan **Produk aktif (tampil di etalase)** untuk mengatur apakah produk boleh tampil dan dibeli pelanggan. Centang **Hapus foto produk saat ini** bila foto lama perlu dihapus.

Gunakan pencarian nama/SKU dan filter pada halaman Produk & Stok untuk menemukan produk dengan cepat.

### Menambah stok masuk

Klik **Stok Masuk** pada produk yang bersangkutan, isi **Jumlah Masuk**, dan bila perlu isi **Catatan supplier (opsional)**. Klik **Tambah Stok**.

Aktivitas ini tersimpan sebagai audit trail pada kartu **Riwayat Stok Masuk**.

### Mencatat stok hilang atau rusak

Klik **Sesuaikan Stok**, pilih alasan **Hilang** atau **Rusak**, isi **Jumlah Dikurangi**, dan bila perlu isi catatan. Klik **Catat Pengurangan Stok**.

Pengurangan ini tercatat pada kartu **Riwayat Penyesuaian Stok**. Pemilik juga dapat melihat total kerugian berdasarkan HPP bila HPP memang ditampilkan untuk akun tersebut.

## 4. Alur pesanan pelanggan

Alur normalnya adalah:

1. Pelanggan membuka etalase `/toko/[slug]`.
2. Pelanggan memasukkan produk ke keranjang.
3. Pelanggan mengisi **Nama**, **Nomor WhatsApp**, dan **Alamat / Catatan** pada checkout.
4. Pelanggan memilih **Transfer Bank** atau **QRIS Statis**.
5. Pelanggan menekan **Buat Pesanan**.
6. Pelanggan membayar total tagihan termasuk 3 digit kode unik.
7. Pelanggan dapat mengunggah bukti pembayaran dan menekan **Kirim Bukti** pada halaman pesanan.
8. Penjual memeriksa mutasi, lalu menekan **Konfirmasi Lunas** pada dashboard admin.
9. Setelah barang dikirim atau diambil, penjual menekan **Selesai**.

Pembayaran hanya melalui Transfer Bank atau QRIS Statis. Tidak tersedia COD, dan pesanan yang sudah dibayar bersifat satu arah sehingga tidak dapat dibatalkan atau direfund melalui alur normal aplikasi.

### Masa berlaku pesanan

Pesanan yang belum dibayar berstatus **Menunggu Bayar** dan mempunyai batas waktu 2 jam. Setelah melewati batas tersebut, statusnya berubah menjadi **Kedaluwarsa**.

Pelanggan dapat melacak pesanan tanpa login melalui menu **Cari Pesanan** dengan memakai Kode Invoice dan 4 digit terakhir nomor WhatsApp.

## 5. Mengelola pesanan di dashboard

Buka menu **Pesanan**. Anda dapat memfilter berdasarkan status, mencari berdasarkan kode invoice atau nomor WhatsApp, lalu klik **Terapkan**.

Status pesanan yang dipakai pada dashboard:

- **Menunggu Bayar**
- **Lunas & Diproses**
- **Selesai**
- **Kedaluwarsa**
- **Dibatalkan**

### Tombol tindakan pesanan

Tindakan yang muncul bergantung pada status pesanan:

- **Konfirmasi Lunas** — muncul untuk pesanan Menunggu Bayar. Periksa dulu mutasi rekening/QRIS dan pastikan total termasuk kode unik benar-benar sudah masuk. Klik **Ya, Konfirmasi Lunas** hanya bila pembayaran sudah pasti diterima. Stok produk akan terpotong saat konfirmasi dilakukan; bila stok tidak mencukupi, item dapat tercatat sebagai antrean PO.
- **Bukti** — muncul bila pelanggan sudah mengunggah bukti pembayaran. Klik untuk melihat gambar bukti.
- **Selesai** — muncul untuk pesanan Lunas & Diproses. Klik bila barang sudah dikirim atau diambil pembeli, lalu konfirmasi dengan **Tandai Selesai**.
- **Void** — muncul untuk pesanan Lunas & Diproses atau Selesai. Gunakan hanya untuk koreksi salah klik. Pesanan akan berubah menjadi Dibatalkan dan stok yang sempat terpotong dikembalikan. Konfirmasinya memakai tombol **Ya, Void & Kembalikan Stok**.
- **Update WA** — membuka WhatsApp pelanggan dengan pesan pembaruan status yang sudah disusun otomatis.
- **Struk** — membuka tampilan struk untuk dicetak. Bila browser memblokir cetakan, izinkan pop-up lalu coba lagi.

### Menyalin link pesanan untuk pelanggan

Setiap invoice mempunyai link pesanan khusus. Pada halaman pesanan pelanggan tersedia **Salin Link Pesanan**. Link ini memudahkan pelanggan melihat detail, instruksi pembayaran, dan mengunggah bukti tanpa membuat akun pembeli.

### Mencatat penjualan offline

Klik **Catat Penjualan Offline** untuk transaksi tunai atau langsung di tempat. Isi **Nama Pembeli**, **Nomor WhatsApp**, pilih **Item Produk**, tentukan jumlah, dan bila perlu isi **Catatan (opsional)**.

Gunakan **Tambah Item** bila pelanggan membeli lebih dari satu produk. Periksa **Total Tunai**, lalu klik **Simpan Penjualan**. Stok langsung terpotong dan omzetnya menyatu dengan penjualan online pada laporan.

### Ekspor pesanan

Klik **Ekspor CSV** untuk mengunduh rekap pesanan 30 hari terakhir dengan nama file `pesanan-30-hari.csv`. Format file disiapkan agar mudah dibuka di Excel Indonesia.

## 6. Membaca Ringkasan keuangan

Buka menu **Ringkasan** atau alamat `/dashboard/admin`. Pilih periode **Harian**, **Mingguan**, atau **Bulanan**.

Kartu utama membantu membaca:

- **Omzet Kotor**
- **Total Modal (HPP)**
- **Laba Bersih**
- pengeluaran operasional
- kerugian stok
- **Grafik Omzet**

Secara sederhana, rumus Laba Bersih yang ditampilkan aplikasi adalah omzet dikurangi modal, kerugian stok, dan operasional.

Panel **Produk Terlaris** menunjukkan produk yang paling banyak terjual pada periode aktif. Panel **Perlu Restok & Tagging Ulang** membantu menemukan produk yang stoknya menipis atau perlu perhatian.

### Mengunduh dan membagikan laporan

Pada halaman Ringkasan tersedia:

- **Salin Rekap** untuk menyalin rekap teks.
- **Kirim WA** untuk membagikan rekap melalui WhatsApp.
- **Unduh CSV** untuk mengunduh laporan periode aktif.

### Mencatat pengeluaran

Pada kartu **Catat Pengeluaran Harian**, isi **Kategori**, **Nominal (Rp)**, dan bila perlu **Tanggal (opsional)** serta **Catatan (opsional)**. Contoh kategori yang dipakai aplikasi adalah kulakan, kemasan, dan ongkir.

Klik **Simpan Pengeluaran** setelah data benar.

## 7. Pengelola bersama dan privasi HPP

Pengaturan ini berada pada kartu **Pengelola Bersama & Privasi HPP** di menu Pengaturan.

Setiap toko hanya dapat mempunyai maksimal 1 akun Pengelola Bersama (**MANAGER**). Pemilik dapat menambahkannya dengan mengisi **Nama Pengelola**, **Email Login**, dan **Password**, lalu klik **Tambah Pengelola Bersama**. Untuk menghentikan aksesnya, klik **Cabut Akses**.

Bila checkbox **Sembunyikan Harga Modal (HPP) & Laba Bersih dari Pengelola** aktif, pengelola tidak dapat melihat harga modal produk, snapshot HPP, total kerugian stok, maupun laba bersih. Setelah mengubahnya, klik **Simpan Pengaturan Privasi**.

Perubahan rekening bank, QRIS, pengelola, dan privasi HPP dikunci khusus untuk Pemilik Utama.

## 8. Checklist harian pemilik toko

1. Pastikan menu **Pesanan** tidak menyisakan pesanan Menunggu Bayar yang bukti bayarnya sudah masuk.
2. Periksa tombol **Bukti** sebelum menekan **Konfirmasi Lunas**.
3. Tandai **Selesai** untuk barang yang sudah dikirim atau diambil.
4. Periksa peringatan stok menipis pada **Produk & Stok** dan panel restok di **Ringkasan**.
5. Catat stok masuk dari supplier melalui **Stok Masuk**.
6. Catat pengeluaran harian pada **Ringkasan**.
7. Bila selesai berjualan, klik **Keluar** pada dashboard admin.

## 9. Mengatasi masalah umum

### Link etalase tidak ditemukan

Periksa kembali slug pada **Profil Toko & Etalase** dan gunakan link terbaru dari kartu **Bagikan Etalase**.

### Pelanggan belum dapat membayar dengan QRIS

Pastikan Pemilik Utama sudah mengunggah gambar pada kartu **QRIS Statis**. Bila rekening bank juga belum diisi, etalase akan mengarahkan pelanggan menghubungi penjual via WhatsApp untuk instruksi pembayaran.

### Tidak ada tombol Bukti pada pesanan

Tombol **Bukti** hanya muncul setelah pelanggan mengunggah bukti pembayaran pada halaman pesanannya.

### Pesanan yang dicari tidak muncul

Pastikan filter status benar atau pilih Semua status. Pencarian memakai kode invoice atau nomor WhatsApp pelanggan.

### CSV sulit dibuka di Excel

Gunakan file hasil **Ekspor CSV** dari menu Pesanan atau **Unduh CSV** dari Ringkasan. Formatnya sudah disiapkan untuk Excel Indonesia, termasuk pemisah kolom dan penanda teks.

### Struk tidak tercetak

Izinkan pop-up pada browser, lalu klik **Struk** sekali lagi.
