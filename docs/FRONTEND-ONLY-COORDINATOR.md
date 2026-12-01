# Catatan Paket Frontend Koordinator + Kader

## Keputusan ruang lingkup

- Repository ini tetap menjadi satu repository untuk pengalaman Kader dan Koordinator.
- PWA Kader yang sudah ada di root (`index.html`, `jw-*.js`, `pwa.*`, `manifest.webmanifest`, aset dan konfigurasi terkait) dipertahankan tanpa perubahan pada paket ini.
- Portal Koordinator baru ditambahkan di folder `coordinator/` dan dapat dibuka melalui `/coordinator/`.
- Repository Admin adalah repository terpisah dan tidak termasuk dalam paket ini.
- Tidak ada perubahan skema Supabase, SQL, Edge Function, Auth provider, Storage, atau RLS.

## Perubahan yang dibuat

1. **Baru:** login koordinator dengan validasi demo.
2. **Baru:** layar aktivasi kode undangan (mock; bukan aktivasi akun produksi).
3. **Baru:** dashboard ringkasan wilayah.
4. **Baru:** daftar, filter, pencarian, detail, dan pendaftaran NIK kader.
5. **Baru:** monitoring aktivitas dan ringkasan laporan.
6. **Baru:** halaman profil koordinator; nama dan wilayah dibuat read-only pada UI.
7. **Baru:** service layer dengan mock adapter dan kerangka REST adapter.
8. **Baru:** manifest dan service worker khusus route Koordinator.
9. **Dipertahankan:** seluruh halaman dan aset PWA Kader asli tanpa pengubahan.

## Batasan demo

Data kader, statistik, aktivitas, dan profil yang terlihat pada portal merupakan data contoh. Pendaftaran NIK hanya memengaruhi localStorage browser. Login hanya menerima akun demo. Tidak ada data yang dikirim ke Supabase atau backend lain. UI tidak dapat menjadi kontrol akses; seluruh validasi otorisasi harus ditegakkan backend.

## Pemeriksaan yang dilakukan

- Memeriksa arsip sumber dan file utama PWA Kader.
- Menambahkan portal sebagai route/folder terisolasi.
- Memastikan modul JavaScript dapat diparse.
- Memastikan manifest dan service worker portal Koordinator terpisah.

## Belum termasuk

- Integrasi Supabase Auth dan session role.
- Pengambilan data live dari database.
- Validasi NIK ke database nasional/registrasi internal.
- Undangan koordinator yang benar-benar diterbitkan Admin.
- RLS dan otorisasi wilayah pada backend.
- Realtime, upload foto, dan histori audit dari server.
