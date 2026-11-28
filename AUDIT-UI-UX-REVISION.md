# Catatan Revisi UI/UX Jumantik

## Cakupan
Revisi ini hanya menyentuh lapisan presentasi HTML/CSS. Tidak ada perubahan pada JavaScript aplikasi, alur autentikasi, routing, integrasi backend, database, maupun struktur data.

## Penyempurnaan
- Menambahkan design-token dasar untuk spacing, radius, border, shadow, dan focus state.
- Menormalkan skala `--u` agar proporsional pada rentang layar mobile yang didukung.
- Memperkuat safe-area dan perilaku bottom navigation.
- Memperjelas ukuran area sentuh navigasi dan kontrol percakapan.
- Menambahkan fokus keyboard yang terlihat dan mengurangi motion bila perangkat meminta reduced motion.
- Menjaga area scroll percakapan dan overlay agar tidak mudah memicu overscroll halaman.
- Membatasi ukuran launcher bantuan agar tidak mendominasi viewport.

## Batasan verifikasi
Pemeriksaan dilakukan pada struktur sumber dan konsistensi markup. Belum dilakukan pengujian visual interaktif pada perangkat Android fisik, sehingga hasil akhir tetap perlu diuji pada beberapa ukuran layar, kondisi keyboard terbuka, dan navigasi antarhalaman.
