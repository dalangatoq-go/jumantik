# TWA — Navigation Bar Hitam dan Splash

Konfigurasi TWA pada `twa/twa-manifest.json` sudah diubah:

- `themeColor`: `#6665d3` (warna tema/status bar aplikasi)
- `navigationColor`: `#000000`
- `navigationColorDark`: `#000000`
- `navigationDividerColor`: `#000000`
- `backgroundColor`: `#6665d3`

Manifest PWA memakai `background_color: #6665d3` dan `theme_color: #6665d3`.

## Terapkan ke APK/AAB

Konfigurasi `twa-manifest.json` tidak mengubah APK yang sudah terpasang. Build ulang TWA setelah konfigurasi ini dipakai.

```bash
npm i -g @bubblewrap/cli
cd twa
bubblewrap update
bubblewrap build
```

Jika direktori TWA belum memiliki proyek Android hasil inisialisasi, jalankan `bubblewrap init --manifest=https://DOMAIN/manifest.webmanifest` sesuai domain produksi, lalu pastikan konfigurasi `twa-manifest.json` hasil inisialisasi mempertahankan warna di atas.

## Batasan fullscreen splash

Splash HTML memenuhi viewport web dan memakai latar indigo `#6665d3` (tema aplikasi). System navigation bar Android berada di luar viewport web. Untuk menyembunyikan bar sistem hanya selama splash, diperlukan implementasi native Android di proyek hasil build, misalnya kontrol window/system UI pada Activity. TWA/PWA manifest tidak menyediakan sakelar lintas-perangkat untuk menyembunyikannya hanya selama splash.

Target yang dapat dikonfigurasi dari paket ini adalah navigation bar Android berwarna hitam selama aplikasi berjalan di TWA dan latar splash indigo. PWA standalone biasa tidak memiliki properti web standar untuk mengatur navigation bar secara terpisah dari browser/OS. Jangan menganggap bar sistem telah tersembunyi hanya karena elemen HTML menutupi viewport.
