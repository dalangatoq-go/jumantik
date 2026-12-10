# Audit Integrasi HTML Pemantauan Jentik Interaktif — v31

## Sumber antarmuka
- Sumber utama alur adalah `Pemantauan_Jentik_Interaktif (1)(1).html` yang diunggah pengguna.
- File produksi `pemantauan-jentik-interaktif.html` mempertahankan CSS, maskot, animasi, pertanyaan, pilihan kontainer, ringkasan, dan interaksi sumber tersebut.
- Alur lama JUMANTIK QUEST tidak lagi dirender ketika kader memilih **Periksa Rumah Baru**. UI baru dijalankan dalam iframe same-origin agar CSS dan JavaScript mandiri sumber tidak merusak shell PWA.
- Langkah input nama kader dihilangkan dari urutan aktif. Nama kader diturunkan dari profil akun dan ditampilkan pada sapaan panduan. Nama kepala keluarga/tempat dan alamat tetap diisi kader.

## Penyimpanan dan sinkronisasi
- Tidak menggunakan localStorage demo untuk laporan, alamat, atau nama kader. LocalStorage pada halaman sumber hanya menyimpan preferensi suara.
- Submit dari iframe diverifikasi same-origin dan hanya diterima dari iframe aktif.
- Aplikasi induk memvalidasi akun, nama rumah, alamat, duplikasi, dan kewajiban foto untuk laporan positif. Akun Developer tetap hanya untuk uji tampilan dan diblokir dari penyimpanan laporan produksi; gunakan akun kader aktif untuk submit produksi.
- Jawaban dipetakan ke record aplikasi: `nama`, `alamat`, `st`, `total`, `pos`, `posCount`, `m3`, `tmp`, `aksi`, `cek`, `foto`, `demam`, `ket`, dan `meta.chk`.
- Record dibuat dengan ID numerik 19 digit yang kompatibel dengan kolom bigint, dimasukkan ke daftar lokal akun, lalu dicatat sebagai event `house_add` melalui `JWCore.rec`; sinkronisasi dipicu melalui `JWCore.sync()`.
- Identitas kader dan wilayah tidak dipercaya dari iframe. Backend tetap menggunakan profil akun terautentikasi sesuai mekanisme yang sudah ada.

## Foto bukti
- Foto dari halaman sumber dikompresi sebelum dikirim ke aplikasi induk.
- Timestamp file diperiksa (maksimum selisih 3 menit) sebelum diterima.
- Foto diproses ulang oleh `JWPhoto.importDataUrl`, diberi timestamp/GPS/hash, disimpan di IndexedDB dan dimasukkan ke antrean Storage yang sama dengan foto aplikasi.
- Foto positif wajib; foto negatif opsional.

## Offline dan perangkat rendah
- Pencatatan memakai antrean event `JWCore` yang sudah ada; proses sinkronisasi tetap dapat berjalan ketika koneksi kembali.
- Foto masuk antrean IndexedDB dan unggah ulang memakai worker foto yang sudah ada.
- Tidak ada perubahan skema database, RLS, RPC, atau Edge Function.
- Service worker cache dinaikkan ke `jw-cache-social-v31` dan file HTML baru masuk daftar precache.

## Pemeriksaan yang dilakukan
- `node --check` lulus untuk seluruh script inline aktif pada `index.html` dan HTML interaktif, serta `jw-photo.js` dan `sw.js`.
- Seluruh 66 entri precache yang dirujuk service worker tersedia di paket.
- Pemeriksaan statis memastikan sumber tidak lagi menyimpan laporan melalui `jw-demo-houses`, `jw-demo-alamat`, atau `jw-demo-who`.
- Integritas ZIP dan struktur root diperiksa setelah paket dibuat.

## Batas verifikasi
- Belum ada pengujian login Supabase nyata, kamera fisik Android, unggah Storage nyata, sinkronisasi lintas beberapa perangkat, atau uji serentak banyak kader pada perangkat produksi.
- Tidak ada data produksi yang ditulis selama pembuatan dan audit paket ini.
