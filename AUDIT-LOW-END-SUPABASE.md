# Audit Performa Low-End Android & Integrasi Supabase

Tanggal audit: 11 Desember 2026  
Target: PWA Kader Jumantik Warakas  
Supabase project: `jumantik 2027` (`wkldfxdehvqkxoyvwuzp`)  

## Ringkasan perubahan frontend

1. Memindahkan 23 gambar WebP yang sebelumnya ditanam sebagai Base64 di `index.html` ke `assets/embedded/`. Total data gambar yang dipindahkan: 728.290 byte. Ini mengurangi pekerjaan parsing HTML dan duplikasi string Base64 di memori; file gambar tetap tersedia offline melalui precache.
2. Mengubah strategi Service Worker: navigasi tetap network-first dengan fallback offline; aset statis lokal menjadi cache-first agar halaman, JavaScript, CSS, ikon, dan gambar dapat dibaca langsung dari cache tanpa menunggu jaringan.
3. Mengubah precache menjadi kelompok maksimal lima request bersamaan. Ini menghindari lonjakan puluhan request saat instalasi pada perangkat dan jaringan terbatas.
4. Menaikkan cache Service Worker ke `jw-cache-social-v25` agar aset baru tidak tertahan cache lama.
5. Membatasi unggahan foto bukti menjadi maksimal dua unggahan bersamaan dan menggunakan satu pemeriksaan sesi untuk satu siklus unggah. Foto yang gagal tetap berada di IndexedDB untuk dicoba kembali.
6. Memperbaiki pelepasan Object URL foto pada alur kamera/file dan penanganan kegagalan kompresi foto.
7. Mengurangi polling pembaruan badge navigasi dari setiap 4 detik menjadi 15 detik dan melewati polling saat dokumen tersembunyi.

## Pemeriksaan integrasi Supabase

Status proyek terhubung: `ACTIVE_HEALTHY`, PostgreSQL 17.12, region `ap-southeast-1`.

Semua RPC yang dipanggil oleh frontend PWA pada alur berikut ditemukan di database aktif dan memiliki hak EXECUTE untuk role `authenticated`:

- Login/identitas/aktivasi: `profil_saya`, `kegiatan_saya`, `kader_aktivasi`, `kader_aktivasi_cek`, `kader_aktivasi_validasi`.
- Profil dan direktori: `profil_pengguna`, `profil_daftar_anggota`, `profil_perbarui_pribadi`, `profil_foto_set`.
- Sinkronisasi data lokal: `sync_log`.
- Alarm dan kegiatan: `kegiatan_ack`.
- Inbox/notifikasi: `inbox_saya`, `inbox_hitung`, `inbox_baca`, `inbox_baca_semua`.
- Chat: `pesan_kontak`, `pesan_riwayat`, `pesan_baca`, `pesan_diterima`, `pesan_ping`, `pesan_kirim`.
- Penugasan: `tugas_penugasan_saya`, `tugas_penugasan_status`.

`kader_aktivasi_cek` dan `kader_aktivasi_validasi` juga dapat dipanggil role `anon`, sesuai kebutuhan pemeriksaan awal sebelum login. Fungsi lain pada daftar ini tidak memberikan EXECUTE kepada `anon`.

Edge Functions aktif yang ditemukan: `push-kirim`, `push-pengguna`, `admin-ext`, `admin-extra`, `api`, `aktivasi-koordinator`, dan `aktivasi-kader`. Endpoint aktivasi lama mengembalikan HTTP 410 dan kode frontend saat ini menggunakan RPC aktivasi.

Bucket Storage yang diperiksa: `bukti-foto` (private, 2 MiB, JPEG), `feed-media` (private, 50 MiB), `foto-profil` (public, 5 MiB), `maskot` (public, 1 MiB), dan `suara` (public, 1.5 MiB). Policy Storage yang relevan untuk upload dan baca bukti foto, foto profil, serta media feed ditemukan. `bukti-foto` memakai INSERT dan SELECT milik sendiri/otorisasi wilayah; `foto-profil` memakai jalur folder UID dan upload tidak menggunakan upsert.

Tabel realtime yang diperlukan tersedia pada publikasi `supabase_realtime`, termasuk `pesan`, `feed_posts`, `feed_comments`, `feed_reactions`, `feed_shares`, `feed_notifications`, dan `inbox`.

## Temuan Supabase yang perlu ditindaklanjuti terpisah

- Advisor keamanan mendeteksi 3 fungsi `SECURITY DEFINER` yang dapat dieksekusi `anon`: `kader_aktivasi_cek`, `kader_aktivasi_validasi`, dan `koordinator_cek_nik`. Dua fungsi pertama memang dipakai pada pra-login, tetapi pemeriksaan NIK publik dapat membuka risiko enumerasi NIK. Pertimbangkan rate-limit server-side, CAPTCHA/challenge, dan respons yang tidak membocorkan status NIK. Perubahan ini membutuhkan keputusan backend dan tidak dilakukan pada paket frontend ini.
- Advisor mendeteksi 59 fungsi `SECURITY DEFINER` yang dapat dieksekusi `authenticated`. Keberadaan `SECURITY DEFINER` bukan otomatis celah, tetapi setiap fungsi perlu ditinjau untuk pemeriksaan `auth.uid()`, otorisasi objek/wilayah, `search_path` yang dikunci, serta privilege minimal. RPC yang dipakai PWA dan diperiksa pada audit ini menggunakan `SET search_path TO ''` serta pemeriksaan autentikasi/otorisasi pada definisi yang ditinjau.
- Perlindungan kata sandi bocor Supabase Auth masih nonaktif.
- Ada 4 temuan multiple permissive policies pada `jadwal_kegiatan`, `maskot`, `nada_sistem`, dan `toast_preset`; tinjau penggabungan policy agar evaluasi RLS lebih efisien tanpa mengubah akses.
- Ada 14 temuan RLS-enabled-no-policy pada tabel privat/internal atau tabel yang memang tidak memiliki policy langsung. Ini perlu ditinjau terhadap penggunaan service-role/SECURITY DEFINER; jangan menambahkan policy generik tanpa model akses yang benar.
- File migrasi di ZIP belum mencerminkan migrasi terbaru yang tercatat di proyek aktif: database sudah memiliki `20261210163919_sync_log_tahan_bersamaan_dan_karantina`, sementara file lokal pada ZIP berhenti pada migrasi 9 Desember. Ini tidak mengubah database aktif, tetapi perlu disinkronkan sebelum proyek dipakai untuk membuat ulang backend dari nol.
- Edge Function `push-pengguna` memakai `verify_jwt=false`, tetapi kode aktif memvalidasi Bearer token dengan `auth.getUser()` dan memeriksa profil aktif. `push-kirim` juga memvalidasi secret internal. Jangan menghapus validasi internal ini.

## Batas verifikasi

Audit berhasil memeriksa katalog RPC, signature, privilege EXECUTE, definisi RPC terpilih, status Edge Functions, bucket Storage, policy Storage, tabel RLS, publikasi Realtime, dan advisor Supabase. Ini adalah verifikasi struktur dan konfigurasi backend, bukan uji transaksi dengan akun kader sungguhan.

Belum dilakukan: login dengan kredensial kader produksi, tulis/baca laporan end-to-end, unggah foto dengan perangkat fisik, uji push ke perangkat nyata, simulasi kehilangan jaringan di Android, uji screen reader, dan pengukuran FPS/RAM pada HP kelas bawah. Karena itu, aplikasi tidak diklaim sudah lulus seluruh uji lapangan.

Tidak ada perubahan database, tabel, policy, RPC, Edge Function, secret, format data, business logic, atau aturan operasional dalam revisi ini.
