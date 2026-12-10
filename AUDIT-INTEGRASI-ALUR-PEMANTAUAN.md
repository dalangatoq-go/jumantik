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
