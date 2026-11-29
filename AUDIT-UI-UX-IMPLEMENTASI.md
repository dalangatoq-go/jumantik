# Audit dan Implementasi Native UX — Jumantik Warakas

## Ringkasan

Pembaruan ini menambahkan lapisan UX progresif pada aplikasi yang sudah ada. Struktur halaman, komponen bisnis, autentikasi, model data, dan integrasi backend tidak sengaja diubah.

## Perubahan yang diterapkan

### 1. Navigasi tab dan tombol Back
- Navigasi tab utama menggunakan satu entri akar: berpindah antartab utama mengganti entri tab, bukan menumpuk banyak entri riwayat.
- Ketika pengguna berada di halaman detail dan memilih tab utama lain, riwayat detail dilewati sebelum tab tujuan diaktifkan.
- Tombol Back Android tetap dapat mengembalikan pengguna dari detail ke halaman induk, lalu dari tab utama ke Beranda.
- Halaman menu `#sh` mendaftarkan entri riwayat saat dibuka. Back menutup menu terlebih dahulu.
- Profil pengguna lain `#upv` mendaftarkan entri riwayat. Back menutup profil tersebut terlebih dahulu.
- Transisi dari menu ke profil pengguna mengganti entri overlay, agar tidak meninggalkan langkah Back kosong.
- Aksi “Kirim Pesan” dari profil pengguna mengganti entri overlay dengan akar percakapan sebelum membuka ruang chat.
- Overlay edukasi `#dv` dan wizard aktivasi `#act` tetap memakai mekanisme riwayat internal yang sudah ada.

### 2. Keyboard dan Backspace
- Pengelolaan keyboard yang sudah ada melalui `visualViewport` dipertahankan.
- Bottom navigation disembunyikan ketika keyboard terbuka pada layar mobile untuk memberi ruang input.
- Backspace tidak dipakai sebagai perintah navigasi aplikasi. Backspace tetap untuk menghapus teks pada elemen input.
- Zoom pinch tidak lagi diblokir secara global; pembesaran tetap tersedia untuk aksesibilitas.

### 3. Scroll
- Scroll dokumen utama tetap menjadi scroll utama halaman tab.
- Menu penuh `#sh`, profil pengguna `#upv`, ruang chat, dan panel percakapan mempertahankan area scroll masing-masing.
- Overscroll dikendalikan agar gesture di dalam panel tidak mudah diteruskan ke halaman di belakangnya.
- Header chat dan composer dipertahankan sebagai kontrol tetap pada ruang percakapan.
- Penyimpanan posisi scroll antartab yang sudah ada tetap digunakan.

### 4. Splash screen
- Splash HTML dipastikan mengisi viewport dengan `position: fixed`, `inset: 0`, dan tinggi viewport dinamis.
- Latar splash mengikuti tema aplikasi: indigo `#6665d3` (diperbarui v1.6.0; sebelumnya putih).
- Area safe-area atas dan bawah diperhitungkan.
- Teks, bar loading, dan logo splash disesuaikan agar terbaca di latar indigo.

### 5. Android system navigation bar
- Konfigurasi TWA diubah agar `navigationColor` dan `navigationColorDark` hitam.
- `navigationDividerColor` hitam.
- `backgroundColor` TWA dan `background_color` PWA menjadi indigo `#6665d3` agar splash bawaan Android (sebelum halaman termuat) sama dengan splash HTML.
- Warna tema/status bar aplikasi tetap indigo `#6665d3`.

### 6. Aksesibilitas dan sentuhan
- Pembesaran halaman tidak lagi dikunci melalui meta viewport.
- Ukuran font input minimal 16px pada lapisan PWA untuk mengurangi auto-zoom iOS.
- Focus-visible, reduced motion, safe-area, dan touch-action diselaraskan.

## Perilaku yang dipertahankan dari aplikasi sumber

- Rute berbasis hash dan fungsi route halaman utama.
- Penyimpanan posisi scroll tab.
- Pengelolaan keyboard `KBX` dan `visualViewport`.
- Mekanisme detail percakapan yang sudah ada.
- Wizard aktivasi dan modal edukasi yang memiliki popstate sendiri.
- Backend, konfigurasi API, skema data, serta alur autentikasi.
- Service worker network-first dan fallback offline; hanya nama cache yang dinaikkan agar shell baru menggantikan cache lama.

## Batasan penting: splash fullscreen dan system navigation bar

HTML PWA dapat membuat splash memenuhi seluruh viewport web, tetapi tidak dapat memerintahkan Android menyembunyikan system navigation bar yang berada di luar viewport. Warna navigation bar TWA dapat ditetapkan hitam melalui konfigurasi Bubblewrap/TWA, dan itu sudah diterapkan. Untuk PWA standalone biasa, web manifest tidak menyediakan properti navigation bar terpisah; browser dan versi Android tetap dapat menentukan tampilannya sendiri.

Jika system navigation bar harus benar-benar menghilang hanya selama splash lalu muncul kembali setelah aplikasi siap, diperlukan perubahan native Android pada Activity/window flags di proyek Android hasil build. Perubahan itu tidak dapat dijamin hanya dengan HTML, CSS, manifest PWA, atau `twa-manifest.json`. Tidak ada klaim bahwa bar sistem sudah disembunyikan pada semua perangkat.

## Pengujian yang dilakukan

- Sintaks semua inline JavaScript diperiksa dengan Node.js.
- JSON manifest PWA dan TWA divalidasi.
- Pemeriksaan struktur dilakukan pada file HTML dan konfigurasi.

## Pengujian perangkat yang masih wajib

Perangkat Android fisik diperlukan untuk memverifikasi:
- Back sistem saat keyboard terbuka.
- Back saat menu/profil/edukasi/wizard terbuka.
- Gestur scroll pada tiap halaman dan area percakapan.
- Perilaku system navigation bar hitam pada TWA dan PWA standalone.
- Splash OS/TWA pada Android versi berbeda.

Pemeriksaan lokal tidak dapat menggantikan uji sentuhan dan system UI Android fisik.
