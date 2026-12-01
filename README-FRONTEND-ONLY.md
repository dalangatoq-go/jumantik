# Jumantik — Integrasi Supabase (PWA Kader + Portal Koordinator)

Repository ini berisi dua jalur aplikasi frontend dalam satu repo:

- PWA Kader: tetap memakai UI dan alur halaman yang sudah ada; integrasi ditambahkan pada autentikasi, aktivasi, dan sinkronisasi laporan lapangan.
- Portal Koordinator: berada di `/coordinator/` dengan login dan aktivasi khusus koordinator.
- PWA Admin berada di repository terpisah dan tidak disentuh.

Backend bersama: project Supabase `jumantik 2027` (`wkldfxdehvqkxoyvwuzp`, region `ap-southeast-1`).

Baca `docs/SUPABASE-INTEGRATION.md` untuk alur autentikasi, RPC yang digunakan, batas CRUD, monitoring, keamanan, dan catatan pengujian.
