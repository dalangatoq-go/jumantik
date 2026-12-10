# Implementasi UX Maskot Jumantik

## Cakupan revisi
- Menambahkan 11 pose maskot transparan WebP dari paket aset resmi yang diberikan.
- Memperbarui `jw-mascot.js` agar menyediakan pose kontekstual dengan proporsi asli dan pemuatan lazy.
- Menambahkan maskot pendamping pada Beranda, halaman Profil, tampilan kosong, pusat/menu Tugas, formulir laporan, pemeriksaan rumah, ringkasan, dan penugasan koordinator.
- Memusatkan tampilan Toast aplikasi pada satu renderer untuk notifikasi umum. Kategori otomatis dipetakan ke pose senang, berpikir, cemas, serius/stop, atau mempersilakan. Isi pesan asli tetap ditampilkan sebagai teks.
- Toast aktivasi/login yang mempunyai layout tersendiri juga diberi maskot dan pemetaan pose yang sama.
- Toast umum menggunakan status/alert live region, safe-area bawah, dan transisi ringan yang menghormati `prefers-reduced-motion`.
- Memperbarui versi cache service worker dan menambahkan seluruh pose yang dipakai ke precache offline.

## File yang diubah
- `index.html`
- `jw-mascot.js`
- `jw-tasks.js`
- `jw-assignments.js`
- `sw.js`

## Aset baru
`assets/maskot/poses/` berisi 11 WebP transparan: `welcome`, `checklist`, `magnifier`, `thinking`, `thumbs`, `education`, `anxious`, `stop`, `larvae`, `working`, dan `clean`.

## Optimasi perangkat kelas bawah (revisi lanjutan)
- 23 gambar WebP Base64 dipindahkan ke `assets/embedded/` (728.290 byte) agar HTML lebih kecil dan parsing awal lebih ringan.
- Service Worker menggunakan cache-first untuk aset statis dan network-first untuk navigasi.
- Precache dijalankan per kelompok maksimal lima aset agar tidak membanjiri koneksi saat instalasi.
- Unggahan foto bukti dibatasi maksimal dua proses bersamaan; kegagalan tetap disimpan di IndexedDB.
- Polling badge navigasi diperlambat dari 4 detik menjadi 15 detik dan tidak berjalan saat tab tersembunyi.
- Cache Service Worker dinaikkan ke `jw-cache-social-v25`; versi aplikasi dinaikkan ke 1.8.4.

- `index.html` turun dari 1.412.073 byte menjadi 441.227 byte (sekitar 68,8% lebih kecil); gambar dipindahkan ke aset WebP lokal.

## Pemeriksaan yang dilakukan
- Pemeriksaan sintaks JavaScript seluruh inline script pada `index.html` dengan `node --check`.
- Pemeriksaan sintaks seluruh file JavaScript proyek dan `sw.js` dengan `node --check`.
- Verifikasi bahwa seluruh 11 aset maskot yang dirujuk helper tersedia, berformat WebP, dan mempertahankan kanal alpha.
- Verifikasi 66 URL pada daftar precache service worker: tidak ada file lokal yang hilang.
- Verifikasi aset pose baru tercantum pada precache dan cache version dinaikkan dari `jw-cache-social-v23` ke `jw-cache-social-v24`.

## Belum dapat diklaim / perlu diuji di perangkat
- Pengujian visual langsung pada perangkat Android kecil/besar belum dilakukan. Percobaan browser headless lokal terhalang kebijakan lingkungan (ERR_BLOCKED_BY_ADMINISTRATOR), sehingga tidak dihitung sebagai uji visual yang lulus.
- Alur login/aktivasi, Supabase, penyimpanan, sinkronisasi, push, dan operasi offline end-to-end belum dijalankan terhadap backend aktif.
- Pengujian screen reader dan pengukuran RAM/FPS pada perangkat Android kelas bawah belum dilakukan.

Tidak ada perubahan pada skema/database, RPC, Edge Functions, format data, autentikasi, antrean sinkronisasi, perhitungan laporan, atau aturan operasional.


Audit backend Supabase, temuan keamanan, daftar RPC, Storage, dan batas verifikasi dijelaskan pada `AUDIT-LOW-END-SUPABASE.md`.
