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
