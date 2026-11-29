# Jumantik Warakas — PWA siap TWA

## Isi
- `index.html` — aplikasi (file asli Anda, tidak diubah)
- `manifest.webmanifest`, `sw.js`, `offline.html`, `pwa.js`, `pwa.css`, `config.js`, `icons/` — lapisan PWA
- `.well-known/assetlinks.json` — verifikasi Digital Asset Links (WAJIB; BERKAS INI TIDAK ADA di paket ini, buat dan deploy sendiri, lihat langkah 5)
- `vercel.json` — header yang benar untuk sw.js, manifest, assetlinks
- `twa/twa-manifest.json` — konfigurasi Bubblewrap

## Langkah
1. **Deploy ke HTTPS di root domain** (mis. Vercel). PWA harus terbuka di `https://DOMAIN/` (bukan subfolder).
2. Cek di Chrome DevTools → Application: manifest valid, service worker aktif, ikon tampil. Lighthouse → PWA.
3. Ganti `GANTI-DOMAIN-ANDA.vercel.app` di `twa/twa-manifest.json`.
4. Buat APK/AAB:
   ```
   npm i -g @bubblewrap/cli
   cd twa
   bubblewrap init --manifest=https://DOMAIN/manifest.webmanifest   # atau pakai twa-manifest.json
   bubblewrap build
   ```
   Bubblewrap membuat keystore dan menampilkan **SHA-256 fingerprint**.
5. Tempel fingerprint itu ke `.well-known/assetlinks.json` (ganti `package_name` jika Anda ubah `packageId`), deploy ulang.
   Jika upload ke Play Store dengan Play App Signing, tambahkan juga fingerprint dari Play Console → App integrity.
6. Pastikan `https://DOMAIN/.well-known/assetlinks.json` terbuka (200, JSON). Tanpa ini TWA tampil dengan bar alamat.
   Alternatif tanpa CLI: https://www.pwabuilder.com

## Catatan
- `APP_CONFIG` (BACKEND_MODE, API_BASE_URL) ada di dalam `index.html`; saat ini `mock`.
- Setiap rilis: naikkan `VERSION` di `sw.js`.
- Login memakai `credentials:"include"`; bila API di domain lain, aktifkan CORS + cookie `SameSite=None; Secure`.

## Status build (PWABuilder)
- Package: `app.vercel.jumantikwarakas.twa`, host `jumantikwarakas.vercel.app`
- SHA-256 keystore harus ada di `.well-known/assetlinks.json` (berkas ini tidak ikut di zip; pastikan sudah ter-deploy di Vercel).
- Jika upload ke Play Console memakai Play App Signing, TAMBAHKAN fingerprint dari Play Console → App integrity → App signing ke array `sha256_cert_fingerprints` (biarkan yang lama).
- Simpan `signing.keystore` + `signing-key-info.txt` dengan aman; tanpa itu update app tidak bisa diunggah.

## UX dan warna system navigation bar
- `twa/twa-manifest.json` sudah diarahkan ke `navigationColor: #000000` dan `navigationColorDark: #000000`.
- Latar peluncuran TWA, `manifest.webmanifest`, dan splash HTML sama-sama indigo `#6665d3` (v1.6.0).
- `themeColor` tetap indigo untuk identitas/status bar aplikasi.
- Setelah perubahan konfigurasi TWA, APK/AAB perlu dibuild ulang; file manifest tidak mengubah APK yang sudah terpasang.
- Splash HTML memenuhi viewport web. Menyembunyikan system navigation bar Android hanya selama splash memerlukan implementasi native Android dan tidak dapat dijamin oleh HTML/CSS/manifest saja. Lihat `TWA-NAVIGATION-BAR.md`.
- Rincian perubahan navigasi, scroll, keyboard, dan batasan pengujian ada di `AUDIT-UI-UX-IMPLEMENTASI.md`.
