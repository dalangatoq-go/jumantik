# Aset ikon dan tema (v1.6.0)

Sumber warna tunggal: indigo `#6665d3` (`--jw-primary`), aksen mint `#8fe0b9`, bar navigasi Android hitam `#000000`.

| Berkas | Isi |
|---|---|
| `icons/icon-192.png`, `icon-512.png` | purpose `any`: kotak membulat indigo, lingkaran putih berisi logo, cincin mint |
| `icons/maskable-192.png`, `maskable-512.png` | purpose `maskable`: indigo penuh, logo di zona aman (lingkaran 80%) |
| `icons/apple-touch-icon.png` | 180x180 tanpa transparansi (iOS) |
| `icons/favicon-32.png` | favicon tab, dipakai `<link rel="icon">` di index.html |
| `icons/badge-96.png` | siluet putih monokrom untuk badge notifikasi Android |

## Pembaruan v1.6.1
Ikon dibuat ulang dari emblem rumah-J (tanpa tulisan "org"/"UMANTIK") di lingkaran putih di atas indigo, agar terbaca di ukuran launcher. Ditambah `favicon-48.png` dan `monochrome-512.png` (ikon bertema Android 13+, terdaftar di manifest dan `twa-manifest.json` sebagai `monochromeIconUrl`). Logo splash memakai emblem yang sama. Bug sintaks notifikasi push di `sw.js` diperbaiki, cache `jw-cache-brand-v4`. Warna indigo/mint di `index.html` dan `jw-install.js` dipetakan ke token `#6665d3`, `#5352c0`, `#403fa8`, `#4fc994`, `#8fe0b9`; aksen kuning layar sambutan diganti mint.

Ikon lama berlatar hijau polos `#1b9b2d` dengan logo lebar tanpa ruang; sudah diganti.

Konsistensi warna: `theme_color`, `background_color`, `twa-manifest.json` (themeColor, backgroundColor), `<meta name="theme-color">`, `offline.html`, dan CSS splash (`#sp`) memakai `#6665d3`.

Catatan: CSS splash juga disuntikkan lewat JavaScript di akhir `index.html` (blok `#sp{... !important}`). Ubah warna splash di sana, bukan hanya di blok `<style>`.

Setelah perubahan: naikkan versi cache (`sw.js`, kini `jw-cache-brand-v3`), deploy ulang ke Vercel, lalu build ulang APK/AAB (`bubblewrap update && bubblewrap build`) dan pasang ulang. Ikon dan warna bar navigasi pada aplikasi yang sudah terpasang tidak berubah sebelum itu.
