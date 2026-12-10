# Penguatan kesiapan penggunaan bersamaan

## Batas perubahan

Perubahan hanya menyentuh lima file berikut:

- `jw-photo.js`
- `jw-social-feed.js`
- `jw-core.js`
- `index.html` (hanya adapter Chat/Realtime dan antrean pesan)
- `sw.js` (menaikkan versi cache agar browser mengambil skrip yang diperbarui)

Tidak ada perubahan pada desain/tampilan, alur halaman, fitur bisnis lain, skema database, migrasi, RLS, RPC, Edge Function, kredensial, maupun konfigurasi proyek Supabase.

## Penguatan yang diterapkan

### 1. Penyimpanan foto

- Antrean foto tetap persisten di IndexedDB `jw_photos` dan tidak dihapus ketika unggah gagal.
- Klaim tiap foto dilakukan dalam transaksi IndexedDB agar dua tab tidak mengambil pekerjaan foto yang sama.
- Dua slot unggah lintas-tab memakai database lease terpisah `jw_photo_locks`; batas dua unggahan berlaku bersama untuk tab-tab pada browser/profil dan origin yang sama.
- Lease memiliki masa berlaku dan diperbarui selama unggah; jika tab tertutup/crash, slot dapat dipakai kembali setelah lease kedaluwarsa.
- Kegagalan diberi `retryAt` dengan exponential backoff, bukan langsung diputar berulang tanpa jeda.
- Unggah yang sukses tetapi responsnya terputus diverifikasi melalui daftar objek sebelum ditandai selesai, mengurangi risiko duplikasi objek.
- Database foto lama tetap versi 1; lock memakai database baru sehingga tidak memaksa upgrade DB foto yang mungkin masih terbuka di tab versi lama.

### 2. Chat Realtime

- Koneksi Realtime yang gagal/timeout/tertutup dijadwalkan tersambung ulang dengan exponential backoff dan batas maksimum jeda.
- Event pesan yang datang ulang tidak menambah unread count dua kali.
- Antrean kirim pesan memakai Web Locks per akun agar dua tab tidak memproses antrean yang sama secara bersamaan pada browser yang mendukung Web Locks.
- Penambahan antrean pesan juga diserialisasi dengan lock yang sama dan perubahan antrean dari tab lain disegarkan melalui event `storage`.
- Pengiriman tetap menggunakan `clientId` yang sudah dipakai sebelumnya; kontrak RPC dan skema server tidak diubah.

### 3. Feed Realtime

- Banyak event Postgres dalam waktu singkat digabung menjadi satu refresh tertunda.
- Refresh dibuat single-flight; ketika feed masih memuat, permintaan ditahan dan dicoba kembali setelah jeda, bukan memanggil `refresh()` secara rekursif.
- Refresh tidak dijalankan ketika tab tersembunyi atau pengguna tidak berada di halaman Beranda.
- Kanal Realtime dipulihkan dengan exponential backoff saat error, timeout, atau tertutup; `stop()` membersihkan timer dan kanal.

### 4. Banyak tab

- Append log sinkronisasi memakai Web Locks per device agar alokasi nomor urut dan penulisan log diserialisasi antar-tab pada browser yang mendukung Web Locks.
- Pengiriman batch `sync_log` juga diserialisasi per device; tab lain tidak mengirim batch yang sama pada waktu bersamaan.
- Perubahan log/sync dan antrean chat dari tab lain memicu pembaruan/sinkronisasi tab aktif.
- Perilaku fallback lama tetap dipertahankan pada browser tanpa Web Locks; proteksi lintas-tab penuh memerlukan dukungan Web Locks.

## Pemeriksaan yang dilakukan

- `node --check` berhasil untuk `jw-core.js`, `jw-photo.js`, `jw-social-feed.js`, dan `sw.js`.
- Seluruh 13 blok JavaScript inline di `index.html` lolos pemeriksaan sintaks Node.js.
- Perbandingan terhadap paket dasar `jumantik-lowend-supabase-audit.zip` menunjukkan hanya lima file di atas yang berubah.
- Tidak ada file migrasi/database atau aset UI yang berubah.
- Versi cache Service Worker dinaikkan dari `jw-cache-social-v25` menjadi `jw-cache-social-v26` agar skrip baru tidak tertahan cache lama.

## Batas verifikasi

Pemeriksaan ini adalah pemeriksaan statis/sintaks dan audit perubahan kode. Belum dilakukan load test terhadap Supabase produksi, pengujian perangkat Android fisik, uji dua tab browser nyata, atau simulasi banyak pengguna bersamaan. Karena itu, hasil ini mengurangi race condition dan lonjakan request yang ditemukan, tetapi **tidak menjadi bukti kapasitas tertentu** (misalnya 100 atau 500 pengguna serentak). Uji beban harus dilakukan di staging/lingkungan terisolasi agar tidak membuat data uji di sistem kader aktif.
