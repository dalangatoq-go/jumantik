# Integrasi Supabase — PWA Kader dan Portal Koordinator

## Project

- Project: `jumantik 2027`
- Project ref: `wkldfxdehvqkxoyvwuzp`
- Region: `ap-southeast-1`
- URL: `https://wkldfxdehvqkxoyvwuzp.supabase.co`
- Frontend menggunakan publishable key. `service_role` dan secret key tidak pernah dimasukkan ke repository.

## 1. PWA Kader — UI dipertahankan

Tidak ada redesain atau perubahan alur tampilan Kader. Integrasi dilakukan di lapisan autentikasi dan sinkronisasi:

1. Login memakai `supabase.auth.signInWithPassword({email,password})`.
2. `kegiatan_saya()` memvalidasi bahwa sesi milik akun kader aktif dan mengembalikan konteks wilayah.
3. `profile_kader.status` diperiksa melalui RLS; akun dengan status `Nonaktif` ditolak dari login.
4. Aktivasi mempertahankan tahapan UI yang sudah ada: pemeriksaan NIK, profil, pembuatan akun email/password, verifikasi OTP, lalu aktivasi profil.
5. Backend yang dipakai: `kader_aktivasi_cek(p_nik)` dan `kader_aktivasi(p_nik,p_nama,p_hp,p_alamat,p_rw,p_rt)`.
6. UI aktivasi menerima kode 6 digit maupun tautan konfirmasi. Jika memakai kode, template email Supabase perlu memuat `{{ .Token }}`; jika memakai tautan, redirect diarahkan kembali ke URL PWA.
7. Log rumah dan tugas yang dikumpulkan `JWCore` dikirim melalui `sync_log(p_dev,p_items)`. Fungsi ini mengikat data ke `auth.uid()`, lalu memproses `house_add`, `house_edit`, `house_del`, `task_ulang`, `task_kasus`, `task_umum`, `task_kendala`, dan metadata foto.
8. Foto bukti JPEG diunggah ke bucket Storage privat `bukti-foto` pada folder UID kader; policy yang sudah ada membatasi unggah ke folder milik sendiri dan memberi koordinator terkait akses baca.

PWA Kader dan Portal Koordinator menggunakan storage key Auth yang berbeda agar sesi kedua aplikasi tidak saling menimpa.

## 2. Portal Koordinator

Portal tersedia pada `/coordinator/` dan menggunakan Supabase Auth terpisah.

### Login dan aktivasi

- Login: email + password; sesudah login `koor_saya()` memastikan akun adalah koordinator aktif.
- Aktivasi: Admin harus lebih dahulu mendaftarkan NIK pada `koordinator_wilayah` dengan status `Menunggu Aktivasi` dan rentang RW.
- Frontend memeriksa NIK melalui `koordinator_cek_nik(p_nik)`.
- Koordinator membuat akun email/password dan memverifikasi email.
- Supabase Auth Redirect URLs harus mengizinkan URL hosting PWA, termasuk root `/` dan path `/coordinator/`, agar tautan konfirmasi dapat kembali ke aplikasi. Jika template memakai kode OTP, portal juga menerima kode tersebut.
- Sesudah verifikasi, `koordinator_aktivasi(p_nik,p_nama,p_alamat,p_hp)` membuat profil dan menghubungkan akun ke penugasan wilayah yang sudah disiapkan Admin.
- Data aktivasi sementara di browser tidak menyimpan password dan kedaluwarsa setelah 30 menit.

### Operasional kader

| Aksi | RPC |
|---|---|
| Daftar kader | `koor_kader_list` |
| Daftarkan NIK | `koor_kader_daftar` |
| Detail | `koor_kader_detail` |
| Ubah status Aktif/Cuti/Nonaktif | `koor_kader_status` |
| Catatan pembinaan | `koor_kader_catatan` |
| Koreksi NIK pendaftaran belum aktif | `koor_kader_koreksi_nik` |
| Batalkan NIK yang belum aktif | `koor_kader_batal` |
| Edit kontak koordinator | `koor_ubah_profil` |

Tidak ada penghapusan permanen kader aktif dalam skema saat ini. `Nonaktif` dipakai untuk menonaktifkan akun tanpa menghilangkan jejak laporan. Fungsi pemindahan RW tidak dipasang pada UI karena validasi backend saat ini belum membatasi RW tujuan ke rentang wilayah koordinator, walaupun masih dalam kelurahan yang sama.

### Tugas dan pemantauan

- Dashboard wilayah membaca `koor_dashboard()`.
- Kinerja masing-masing kader membaca `koor_kinerja('bulan_ini')`.
- Temuan positif yang belum ditindaklanjuti, laporan demam, dugaan kasus, kendala, dan titik umum membaca `koor_tugas()`.
- Data laporan kader berasal dari `sync_log()` yang memproses log lokal menjadi `rumah_periksa` dan `tugas_lapor`.
- Perubahan dashboard koordinator tampil saat halaman dibuka atau dimuat ulang. Realtime diaktifkan hanya untuk tabel feed sosial (postingan, komentar, like, share, notifikasi); tabel tugas dan data sensitif lain tidak ditambahkan ke publication.

## 3. Batasan yang sengaja dipertahankan

- PWA Admin tetap berada di repository terpisah dan tidak diubah.
- UI dan alur Kader di luar Beranda/feed sosial, identitas profil, dan komponen notifikasi tetap dipertahankan.
- Feed sosial PWA Kader menggunakan adapter Supabase terpisah (`jw-social-feed.js`) dan skema/RLS pada migrasi `202612020002`–`202612020005`; lihat `FEED-SOSIAL-KADER.md`.
- Data yang tidak tersedia dari RPC tidak diganti dengan angka demo pada tampilan monitoring.
- Skema feed sosial baru ditambahkan melalui migrasi `202612020002`–`202612020005`. Migrasi tidak menghapus atau mengubah tabel tugas, laporan, dan penugasan kader.
- Supabase Auth email template dan daftar Redirect URLs belum diubah; pastikan redirect root dan `/coordinator/` masuk daftar allowlist sebelum uji aktivasi.
- RPC yang tersedia menghubungkan laporan kader dengan pemantauan koordinator, tetapi belum ditemukan fungsi/tabel khusus untuk koordinator membagikan tugas terjadwal kepada kader. Tugas yang terlihat sekarang adalah laporan lapangan dan tindak lanjut yang dihasilkan dari data tersebut.

## 4. Pemeriksaan backend dan catatan keamanan

- Fungsi `koor_ctx()` memeriksa `auth.uid()`, role `koordinator`, status profil aktif, dan status koordinator.
- Fungsi `kuasa_kader()` membatasi operasi kader ke wilayah koordinator yang sedang masuk.
- `sync_log()` memeriksa `auth.uid()` terhadap setiap event dan hanya menerima role `kader` aktif.
- Tabel `kader_pendaftaran` dan `koordinator_wilayah` memiliki RLS tanpa policy langsung; akses aplikasi dilakukan melalui RPC yang memeriksa otorisasi.
- Security Advisor masih memberi peringatan untuk fungsi pemeriksaan NIK publik (`kader_aktivasi_cek`, `koordinator_cek_nik`) karena SECURITY DEFINER dapat dipanggil `anon`. Keduanya memang digunakan sebelum login dan hanya mengembalikan status kelayakan/rentang wilayah; tetap perlu rate limiting dan evaluasi anti-enumeration.
- Security Advisor juga memberi peringatan karena beberapa RPC terautentikasi memakai SECURITY DEFINER. Fungsi-fungsi penting yang dipakai portal telah diperiksa: `search_path` dikunci kosong dan pemeriksaan identitas/wilayah dilakukan di dalam fungsi. Jangan mencabut grant atau mengubah SECURITY DEFINER secara massal karena akan memutus alur aplikasi.
- Leaked Password Protection Supabase saat pemeriksaan masih nonaktif. Ini perlu diputuskan/diaktifkan melalui pengaturan Auth project secara terpisah.

## 5. Verifikasi yang sudah dilakukan

- Struktur tabel, kolom, foreign key, dan status RLS dibaca dari project aktif. Enam tabel feed (`feed_posts`, `feed_comments`, `feed_reactions`, `feed_shares`, `feed_reports`, `feed_notifications`) terpasang dengan RLS aktif.
- Keberadaan signature dan hak eksekusi RPC yang dipakai diperiksa; seluruh fungsi autentikasi, aktivasi, pendaftaran kader, profil koordinator, dan sinkronisasi yang digunakan memberi `EXECUTE` kepada role `authenticated` sesuai kebutuhan.
- Definisi `koor_ctx`, `kuasa_kader`, `koordinator_aktivasi`, `kader_aktivasi`, `kegiatan_saya`, `koor_dashboard`, `koor_kader_*`, `koor_kinerja`, `koor_tugas`, dan `sync_log` ditinjau.
- Migration status kader nonaktif dan empat migration feed sosial telah diterapkan. Verifikasi memastikan mapping kader dan koordinator ke team_id yang sama, RLS aktif, tabel feed yang diperlukan terdaftar pada publication Realtime, bucket media bersifat privat, dan Security Advisor tidak melaporkan isu kritis.
- Uji transaksi feed dijalankan dalam transaksi yang di-rollback: pembuatan postingan, komentar, balasan, like, share, dan notifikasi; tidak ada data uji yang tertinggal di tabel produksi.
- Uji login/aktivasi end-to-end membutuhkan akun koordinator yang telah didaftarkan Admin dan email yang dapat menerima verifikasi.
