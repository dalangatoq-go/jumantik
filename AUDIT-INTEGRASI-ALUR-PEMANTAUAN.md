# Audit Integrasi Alur Pemantauan Jentik

## Ringkasan

Alur wizard pemantauan disesuaikan mengikuti urutan dan logika `Pemantauan_Jentik_Interaktif (1).html`, tetapi tetap menggunakan shell, navigasi, penyimpanan lokal, antrean sinkronisasi, kamera, dan backend PWA Jumantik yang sudah ada.

## Identitas otomatis dari akun

- Nama kader diambil dari `profil_saya()` melalui `JWApplyKaderProfile()` dan `JWSetTaskIdentity()`.
- RT/RW, kelurahan, kecamatan, kota, serta koordinator berasal dari objek `wilayah` dan `koordinator` pada profil akun.
- Form tidak meminta kader mengetik nama sendiri atau memilih wilayah.
- Jika identitas/penugasan belum lengkap, aplikasi menampilkan instruksi untuk meminta koreksi kepada koordinator/admin; tidak ada input manual sebagai pengganti.
- Nama kepala keluarga/nama tempat dan alamat rumah tetap diminta karena merupakan identitas objek yang diperiksa, bukan identitas kader.

## Urutan alur

1. Nama kepala keluarga/tempat.
2. Alamat rumah.
3. Kondisi kunjungan: diperiksa, kosong, atau menolak.
4. Pertanyaan warga demam dalam 7 hari terakhir.
5. Kebiasaan 3M.
6. Pemeriksaan kontainer dalam rumah.
7. Pemeriksaan kontainer halaman/luar rumah.
8. Foto bukti jika ditemukan jentik; foto negatif opsional bila langkah foto muncul.
9. Jumlah kontainer diperiksa.
10. Jumlah kontainer positif jika ditemukan jentik.
11. Tindakan yang benar-benar dilakukan.
12. Keterangan tambahan.
13. Review dan simpan.

Pada setiap jenis kontainer, kader memilih `Tidak ada`, `Bersih`, atau `Ada jentik`. Sistem menurunkan data `cek` (kontainer yang ada) dan `tmp` (kontainer positif) dari jawaban ini. Rincian status per jenis kontainer disimpan pada `rumah_periksa.meta.chk` agar bisa dipulihkan saat membuka/edit catatan.

## Pemetaan database

| Input / metadata | Tujuan database | Sumber nilai |
|---|---|---|
| Kader | `rumah_periksa.kader_id` | `auth.uid()` / profil server |
| RT/RW | `rumah_periksa.rt`, `rumah_periksa.rw_id` | profil akun server, bukan input browser |
| Nama kepala keluarga/tempat | `rumah_periksa.nama` | input rumah |
| Alamat rumah | `rumah_periksa.alamat` | input rumah |
| Status kunjungan | `rumah_periksa.st` | pilihan status |
| Jumlah kontainer | `rumah_periksa.total` | input angka tervalidasi |
| Positif/tidak | `rumah_periksa.pos` | hasil turunan dari status kontainer |
| Jumlah kontainer positif | `rumah_periksa.pos_count` | input angka tervalidasi |
| 3M dan demam | `rumah_periksa.m3`, `rumah_periksa.demam` | jawaban Ya/Tidak |
| Jenis kontainer yang ada | `rumah_periksa.cek` | turunan status Bersih/Jentik |
| Jenis kontainer positif | `rumah_periksa.tmp` | turunan status Jentik |
| Tindakan | `rumah_periksa.aksi` | pilihan tindakan |
| Keterangan | `rumah_periksa.ket` | teks opsional |
| Rincian status per jenis kontainer | `rumah_periksa.meta` JSONB (`chk`) | jawaban tiga status |
| Metadata foto | `rumah_periksa.foto` JSONB | ID/hash/waktu/GPS/ukuran foto |
| Metadata perangkat/waktu/GPS | `rumah_periksa.dev`, `meta` | `JWCore` |
| Berkas foto | Storage bucket `bukti-foto` | `JWPhoto` unggah foto terkompresi |
| Indeks metadata foto | `foto_bukti` | event `photo` melalui `sync_log` |

Penyimpanan rumah menggunakan event `house_add` / `house_edit` melalui RPC `sync_log`, lalu fungsi server `private.simpan_rumah`. Fungsi server menetapkan kader dan wilayah dari profil autentikasi, bukan mempercayai nilai wilayah dari browser. Tanggal dan minggu diturunkan dari timestamp metadata server/client yang divalidasi oleh fungsi.

Foto tetap memakai `JWPhoto.capture()`: kamera langsung, kompresi JPEG, hash, antrean IndexedDB, upload ke `bukti-foto`, dan event metadata `photo` melalui `sync_log`. Foto di rumah menyimpan referensi metadata, bukan Base64/blob.

## Penguatan tambahan

- ID rumah baru dibuat sebagai string numerik 19 digit (timestamp + suffix acak) agar tetap kompatibel dengan kolom PostgreSQL `bigint` sekaligus mengurangi risiko tabrakan ID antar-tab.
- Status kontainer divalidasi lengkap sebelum lanjut.
- Jumlah kontainer minimal mengikuti jumlah jenis tempat yang ditemukan; jumlah positif minimal mengikuti jumlah jenis tempat positif dan tidak boleh melebihi total.
- Foto diwajibkan untuk rumah positif, tetapi dapat dilewati untuk rumah negatif.
- Cache Service Worker dinaikkan dari `jw-cache-social-v26` ke `jw-cache-social-v27` agar shell terbaru menggantikan cache lama.

## Verifikasi yang dilakukan

- JavaScript seluruh blok inline pada `index.html`: pemeriksaan sintaks Node.js lulus.
- `sw.js`: pemeriksaan sintaks Node.js lulus.
- Uji logika terisolasi: alur positif, alur negatif, kewajiban foto positif, foto negatif opsional, validasi jumlah, dan status rumah kosong/menolak lulus.
- Pemeriksaan database read-only: struktur `rumah_periksa`, `foto_bukti`, fungsi `sync_log`, dan `private.simpan_rumah` cocok dengan pemetaan di atas.
- Konsistensi RT/RW antara `profiles` dan `profile_kader`: 89 dari 89 kader aktif cocok.
- Tidak ada migrasi, perubahan tabel, RLS, RPC, Edge Function, atau data produksi yang ditulis.

## Batas pengujian

Belum dilakukan transaksi uji end-to-end menggunakan akun kader sungguhan, unggah foto ke Storage produksi, atau pemeriksaan tampilan pada perangkat Android fisik. Sinkronisasi mengikuti jalur produksi yang sudah ada, tetapi keberhasilan operasional akhir perlu diverifikasi melalui staging atau satu akun uji yang disetujui.

## Integrasi sumber HTML interaktif terbaru (revisi v31)
- Alur pemeriksaan yang dibuka dari tombol **Periksa Rumah Baru** kini menggunakan file `pemantauan-jentik-interaktif.html`, yaitu salinan dari HTML frontend interaktif yang diberikan pengguna; bukan renderer lama JUMANTIK QUEST.
- Langkah input nama kader dihilangkan. Nama kader diambil dari profil akun; alur dimulai dari panduan.
- Penyimpanan demo `jw-demo-houses`, `jw-demo-alamat`, dan `jw-demo-who` tidak lagi digunakan untuk laporan. Submit dikirim ke aplikasi induk melalui same-origin message bridge.
- Aplikasi induk memetakan jawaban ke record `rumah_periksa`, menyimpan event `house_add` melalui `JWCore.rec`, menyimpan checklist pada `meta.chk`, dan memicu sinkronisasi.
- Foto dari alur interaktif diimpor ulang melalui `JWPhoto.importDataUrl`, diberi metadata waktu/GPS/hash dan masuk antrean IndexedDB/Storage yang sudah ada.
- Service worker cache dinaikkan ke `jw-cache-social-v31` dan file alur baru dimasukkan ke precache.


## Penguatan kesinambungan sesi (v32)

- Draft alur HTML interaktif disimpan ke IndexedDB `jw_inspection_drafts`, dipisahkan berdasarkan UID akun; termasuk langkah aktif, jawaban, pilihan kontainer, catatan, dan foto sementara (data URL).
- Draft ditulis saat perubahan input, perpindahan langkah, render, saat halaman disembunyikan, dan `pagehide`; pemulihan dilakukan sebelum tampilan alur dirender.
- Draft tidak dibersihkan saat kamera dibatalkan, upload gagal, atau proses simpan ditolak. Draft baru dibersihkan setelah aplikasi induk mengonfirmasi laporan tersimpan.
- Penyimpanan daftar laporan lokal kini mengembalikan status berhasil/gagal. Gagal tulis tidak lagi diabaikan diam-diam; laporan baru tidak diakui tersimpan bila persistensi lokal gagal.
- State wizard aplikasi induk ikut dimasukkan ke snapshot lokal, sehingga halaman induk dapat memulihkan konteks navigasi dan formulir aktif.
- Lapisan log `JWCore` sekarang melaporkan kegagalan tulis antrean lokal, bukan menganggap event sudah tercatat. Cache service worker dinaikkan ke v32.

### Batas verifikasi v32

Pemeriksaan sintaks JavaScript dan pemeriksaan statis integrasi dilakukan. Belum dilakukan uji kamera fisik Android, kill-process/relaunch pada perangkat, quota/storage pressure di browser nyata, ataupun transaksi multi-kader end-to-end ke Supabase produksi. Karena itu, jaminan pemulihan bergantung pada IndexedDB/localStorage browser yang masih tersedia dan tidak dihapus pengguna/sistem; tidak ada aplikasi web yang dapat menjamin pemulihan jika data situs dihapus atau storage perangkat rusak/dinonaktifkan.
