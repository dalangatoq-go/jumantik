# Integrasi Identitas Profil Kader

## Prinsip sumber data

`public.profiles` menjadi sumber identitas akun yang utama. Untuk menjaga kompatibilitas modul administrasi yang masih membaca tabel role, perubahan profil disinkronkan ke `profile_kader`, `kader_rw`, atau `koordinator_wilayah` melalui trigger dan RPC.

### Data yang boleh diubah pemilik akun
- Foto profil: JPG, PNG, atau WEBP, maksimum 5 MB.
- Nomor HP.
- Alamat.
- Bio.

### Data administrasi yang dikunci
- Nama resmi.
- Role.
- NIK.
- Koordinator penanggung jawab.
- Wilayah kerja koordinator.
- RW dan RT kader.
- Status administrasi kader.

Wilayah dan koordinator dibaca dari `profile_kader.koordinator_wilayah_id`, `profile_kader.rw_id`, dan `profile_kader.rt`. Data tersebut tidak diambil dari input profil atau local storage yang dapat diedit.

## Foto profil

- Bucket Storage: `foto-profil` (public read untuk menampilkan avatar; upload/update/delete hanya pada folder UUID pemilik yang sedang login).
- Path file: `<auth.uid()>/avatar-<timestamp>.jpg`.
- URL disimpan pada `profiles.foto_url` dan disalin ke `profile_kader.foto_url` untuk kompatibilitas PWA Admin/Koordinator.
- `profil_foto_set` hanya menerima URL dari bucket `foto-profil` pada folder milik pengguna yang sedang login.
- Nama file baru pada setiap upload menghindari cache foto lama.

## RPC

- `profil_saya()` — identitas akun aktif beserta wilayah dan koordinator dari relasi administrasi.
- `profil_perbarui_pribadi(p_hp,p_alamat,p_bio)` — memperbarui kontak dan bio tanpa mengubah nama atau penugasan.
- `profil_foto_set(p_foto_url)` — menetapkan avatar pemilik akun.
- `profil_pengguna(p_uid)` — profil publik anggota yang hanya dapat dilihat oleh pemilik akun, koordinatornya, atau anggota dalam tim koordinator yang sama.
- `profil_daftar_anggota()` — direktori anggota satu tim koordinasi.

Seluruh RPC profil hanya dapat dieksekusi oleh role `authenticated`; akses `anon` dicabut.

## Konsistensi lintas tampilan

- Profil sendiri: kartu profil, menu akun, detail postingan, dan identitas tugas mengambil data dari objek profil akun yang sama.
- Profil anggota lain: direktori dan halaman profil memuat ulang data melalui `profil_pengguna`.
- Feed dan komentar akan memuat identitas berdasarkan UUID pengguna ketika ada konten dari backend.
- Form data kegiatan menampilkan RT/RW, nama kader, kelurahan, dan koordinator dalam mode terkunci.
- Data tugas lokal dipisahkan berdasarkan UUID akun (`jw_tugas_v2_<uid>`), sehingga pergantian akun pada perangkat yang sama tidak mencampur data.

## Catatan status fitur sosial

Pada sumber PWA Kader yang menjadi dasar revisi ini, adapter postingan/komentar dan obrolan masih berupa adapter lokal, bukan tabel sosial bersama di Supabase. Data akun contoh dan percakapan contoh dihilangkan agar tidak menyamar sebagai pengguna nyata. Identitas profil dan direktori anggota sudah menggunakan Supabase; penyimpanan postingan, komentar, reaksi, dan pesan lintas akun memerlukan integrasi backend sosial tersendiri dan tidak diklaim sudah aktif oleh paket ini.

## Migrasi

Migrasi live telah diterapkan pada proyek Supabase `wkldfxdehvqkxoyvwuzp`. File `supabase/migrations/202612020001_profile_identity.sql` disertakan sebagai salinan skema untuk audit/deployment pada lingkungan lain. Jalankan hanya pada database dengan skema Jumantik yang sama.
