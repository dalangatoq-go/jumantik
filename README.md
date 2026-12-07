# PWA Kader Jumantik — pembaruan identitas profil

Paket ini merupakan pembaruan dari `jumantik-supabase-integrated.zip` dengan integrasi profil Kader terpusat.

## Perubahan utama
- Identitas akun dimuat dari Supabase melalui `profil_saya()`; tidak lagi memakai nama/foto/wilayah contoh.
- Nama resmi, role, NIK, wilayah, RT/RW, status, dan koordinator mengikuti data administrasi.
- Pemilik akun dapat mengubah foto, nomor HP, alamat, dan bio.
- Foto disimpan di Supabase Storage dan disinkronkan ke `profiles.foto_url` serta `profile_kader.foto_url`.
- Direktori anggota dan halaman profil pengguna lain membaca profil dari RPC dengan pembatasan satu tim koordinasi.
- Data tugas lokal dipisahkan per UUID akun; RT/RW dan identitas tugas dikunci dari data penugasan.
- Cache service worker dinaikkan agar versi PWA terbaru terpasang.

## Persyaratan
- Proyek Supabase Jumantik yang sama / skema kompatibel.
- Login Supabase Auth aktif.
- Bucket `foto-profil` dan RPC profil dibuat melalui migrasi.

## Instalasi
1. Deploy isi folder ini ke hosting PWA Kader (pertahankan root path dan folder `icons/`, `coordinator/`, dan `twa/`).
2. Untuk lingkungan Supabase yang sama, migrasi profil sudah diterapkan. Untuk lingkungan lain, audit lalu jalankan `supabase/migrations/202612020001_profile_identity.sql` pada skema Jumantik yang sesuai.
3. Buka PWA online dan login. Identitas profil akan dimuat dari server.
4. Uji ubah foto, ubah kontak/bio, buka direktori anggota, lalu buka profil anggota dalam tim yang sama.

Lihat [docs/INTEGRASI-IDENTITAS-PROFIL.md](docs/INTEGRASI-IDENTITAS-PROFIL.md) untuk rincian aturan data, Storage, RPC, dan batasan fitur sosial saat ini.


## Versi 1.7.0 — Feed Sosial Kader

Beranda kini menggunakan adapter sosial Supabase (`jw-social-feed.js`) dengan postingan, foto, edit/hapus, komentar dan balasan, like, bagikan, laporan konten, serta pembaruan realtime. Tabel dan kebijakan database disiapkan melalui `supabase/migrations/202612020002_kader_social_feed.sql`. Konten feed dibatasi pada tim koordinator/wilayah yang sama; akun tidak dapat mengubah identitas penulis atau team_id dari browser.


## Versi 1.7.1

- Perbaikan `profil_saya()` (alias `kw` bentrok dengan variabel PL/pgSQL) yang menyebabkan login PWA Kader ditolak: `supabase/migrations/202612020006_fix_profil_saya_ambiguous_kw.sql`.
- Foto pada kartu penulis Beranda kini mengikuti foto profil akun (inisial bila belum ada foto).
- Avatar daftar dan layar Obrolan memakai foto profil lawan bicara bila tersedia.
- Cache service worker dinaikkan ke `jw-cache-social-v8`.


## Versi 1.8.1 — Aktivasi kader tahan gagal

- Akun login kini dibuat hanya setelah `kader_aktivasi_validasi` lolos; percobaan ulang memakai kembali akun yang sudah dibuat. Galat "User already registered" tidak lagi muncul ke kader.
- Penolakan NIK ditampilkan sesuai alasannya (belum terdaftar, sudah aktif, koordinator nonaktif).
- `kader_aktivasi` idempoten; akun login yatim dibersihkan otomatis (cron). Lihat `supabase/migrations/202612070001_aktivasi_kader_tahan_gagal.sql`.
- Cache service worker dinaikkan ke `jw-cache-social-v12`. **Deploy ulang seluruh isi folder ini**; versi lama di HP kader (alur OTP) akan terganti saat PWA dibuka dalam keadaan online.


## Integrasi lintas-PWA (2026-12-07)
- Obrolan memakai RPC chat bersama; kontak ditentukan server dari role dan wilayah aktif.
- Penugasan koordinator ditampilkan di halaman Tugas dan status dapat diterima, dimulai, atau diselesaikan.
- Sinkronisasi log hanya memajukan cursor jika seluruh batch dikonfirmasi diterima atau duplikat yang telah berhasil. Catatan gagal tetap antre untuk dicoba ulang.
