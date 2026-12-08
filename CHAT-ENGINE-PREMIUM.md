# Mesin Pesan Premium — Jumantik

Pembaruan ini mempertahankan desain ruang obrolan yang ada dan mengganti jalur data chat frontend agar menggunakan API pesan yang sudah tersedia pada proyek Supabase.

## Kemampuan yang diaktifkan

- **Kirim optimistis:** pesan langsung tampil di percakapan tanpa menunggu round-trip server.
- **Antrean offline per akun:** pesan tertahan disimpan di local storage dengan namespace UID, lalu dikirim ulang ketika koneksi pulih.
- **Anti-duplikasi:** setiap pesan memakai `client_id` unik dan RPC `pesan_kirim` yang sudah idempoten di backend.
- **Realtime pesan dan tanda terima:** berlangganan perubahan tabel `public.pesan`; status terkirim, diterima, dan dibaca diperbarui dari nilai server.
- **Pagination cursor:** riwayat diambil per 60 pesan melalui `pesan_riwayat`, bukan menarik ratusan pesan sekaligus.
- **Tanda baca yang benar:** membuka percakapan memanggil `pesan_baca`; pesan tidak lagi otomatis dianggap dibaca hanya karena dimuat.
- **Status online dan terakhir dilihat:** Presence channel `um:online`, didukung heartbeat `pesan_ping`.
- **Indikator sedang mengetik:** Broadcast privat `um:ketik:<uid-terurut>` mengikuti kebijakan Realtime yang sudah ada.
- **Preferensi per akun:** sematan, bisukan, draf, penanda belum dibaca, dan obrolan tersembunyi tersimpan terpisah berdasarkan UID.
- **Sembunyikan obrolan secara jujur:** tindakan hapus dari daftar hanya menyembunyikan obrolan di perangkat; riwayat server tidak dihapus karena backend belum menyediakan penghapusan percakapan untuk pengguna.
- **Pemulihan koneksi:** jika Realtime tidak tersambung, daftar dan percakapan aktif tetap diperbarui secara berkala.

## RPC Supabase yang digunakan

Frontend memakai RPC yang sudah ada di database:

- `pesan_kontak()`
- `pesan_kirim(p_ke, p_teks, p_client_id)`
- `pesan_riwayat(p_id, p_sebelum, p_batas)`
- `pesan_baca(p_dari)`
- `pesan_diterima()`
- `pesan_ping()`

Tabel `public.pesan` pada database terhubung sudah memiliki `client_id`, `diterima_at`, `dibaca_at`, indeks yang diperlukan, serta sudah masuk ke publication `supabase_realtime`. Kebijakan `realtime.messages` untuk `um:online` dan `um:ketik:` juga sudah tersedia. Karena itu, paket ini **tidak menambahkan migrasi SQL duplikat** dan tidak mengubah database produksi.

## Batasan yang masih ada

Pembaruan ini memaksimalkan pengalaman inti chat pribadi berbasis teks. Pesan suara, pengiriman file/foto di dalam chat, grup, balasan/quote, edit/hapus pesan, dan pencarian server-side belum diaktifkan karena belum tersedia sebagai alur lengkap pada frontend/backend yang diperiksa. Tombol atau fitur yang belum punya jalur backend tidak diaktifkan secara palsu.

## Verifikasi

- Sintaks JavaScript inline: diperiksa dengan `node --check`.
- RPC, kolom tabel, indeks, publication Realtime, dan kebijakan Realtime: diperiksa pada proyek Supabase yang terhubung.
- Uji dua akun/perangkat nyata, jaringan offline sungguhan, dan penerimaan push pada perangkat: belum dilakukan dari sesi ini.
