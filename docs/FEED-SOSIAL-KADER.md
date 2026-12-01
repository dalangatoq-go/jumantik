# Feed Sosial Kader — versi 1.7.0

## Fitur
- Membuat postingan teks dan satu foto (JPG/PNG/WEBP, maksimum 8 MB setelah kompresi).
- Feed tim dengan pagination dan urutan terbaru.
- Like/unlike yang persisten per akun.
- Komentar, balasan komentar, dan hapus komentar milik sendiri.
- Bagikan melalui Web Share API atau salin tautan; jumlah share dicatat di database.
- Edit dan hapus postingan milik sendiri.
- Pelaporan konten.
- Pembaruan feed melalui Supabase Realtime.
- Empty state informatif untuk pengguna yang pertama kali membuka Beranda.

## Batas akses
Feed dibatasi ke satu tim koordinator/wilayah. Kader menggunakan `profile_kader.koordinator_wilayah_id`; koordinator menggunakan `koordinator_wilayah.id`. Nilai `author_id`, `user_id`, dan `team_id` ditetapkan ulang oleh trigger database, bukan dipercaya dari payload browser. Semua tabel sosial memakai RLS.

## Database
Migrasi `supabase/migrations/202612020002_kader_social_feed.sql` telah diterapkan pada proyek Supabase Jumantik. Bucket `feed-media` bersifat private. Gambar diberikan melalui signed URL 24 jam setelah hak akses tim diperiksa; upload dan penghapusan hanya diizinkan pada folder UUID pemilik. Jangan pernah memasukkan service-role key ke PWA.

## Batasan versi ini
Ini adalah fitur sosial untuk komunitas tim Jumantik, bukan salinan penuh seluruh layanan Facebook. Fitur seperti Stories, Messenger, live video, algoritma rekomendasi lintas wilayah, dan notifikasi push khusus interaksi belum termasuk. Bagikan mencatat event ketika native share berhasil atau tautan berhasil disalin; tautan mengarah ke postingan yang dipilih.

Migrasi tambahan `202612020003_private_team_scoped_feed_media.sql` mengunci akses foto agar tidak bisa dibuka publik hanya dengan URL permanen.

- Notifikasi dalam aplikasi untuk like, komentar, dan balasan pada postingan/komentar pengguna; jumlah belum dibaca diperbarui melalui Realtime dan dapat ditandai sudah dibaca satu per satu atau sekaligus.
- Media feed berada di bucket privat dan hanya dapat dibuat signed URL-nya oleh anggota tim yang berhak.

Migrasi notifikasi: `202612020004_kader_social_feed_notifications.sql`; penyempurnaan trigger: `202612020005_fix_feed_notification_trigger.sql`.
