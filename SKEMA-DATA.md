# Skema data PWA Jumantik (v1.1.0) untuk backend dan panel admin

Semua perubahan dicatat di log append-only `jw_log` (berantai hash `h`, nomor urut `s`), dikirim oleh PWA Kader melalui Supabase RPC `sync_log(p_dev,p_items)` dengan JWT akun kader. RPC memvalidasi `auth.uid()`, mengikat setiap event ke akun tersebut, lalu memproses rumah dan tugas lapangan. Balasan memuat `now`, `diterima`, `duplikat`, `galat`, dan `dilewati`.

## Event (`ev`)
app_open, login, logout, house_add (isi = satu rumah), house_edit (old/neu), house_del (old), week_reset, info_mg, paste (hanya panjang teks, bukan isi), clock_back (jam HP mundur).

## Rumah (`house_add`)
st: periksa|kosong|tolak. total, pos, posCount, tmp (lokasi jentik), cek (tempat diperiksa), m3, aksi, demam (warga demam 7 hari), ket.
meta: t0/t1 (waktu mulai/selesai), dur (detik), paste, drop, hid (app ditinggalkan), gps {lat,lng,acc} atau {err}, dev, clk, ed (jumlah edit).

## Aturan deteksi yang bisa dibuat di admin
- Celah nomor urut `s` per `dev` = data hilang/dihapus. Hash tidak cocok = log diubah.
- `dur` di luar rentang baku (ditetapkan dari data 2-4 minggu), `paste`>0, `clk`>0, `gps.err`, jarak GPS antar rumah tidak masuk akal atau lokasi ganda.
- `t1` server vs `t1` perangkat berbeda jauh = jam diubah.
- demam=true atau pos=true: tandai tindak lanjut cepat per RT.

## Tugas tambahan (v1.2.0), event `task_ulang`, `task_kasus`, `task_umum`, `task_kendala`
Tiap record: {id, k, d:{...jawaban}, meta:{t0,t1,dur,paste,hid,gps,dev,clk}}. `task_ulang` juga menambah `fu[]` pada rumah positif terkait.
- ulang: rmh (id rumah), masih, aksi. Rumah positif tanpa `fu` > 7 hari = tindak lanjut tertunda.
- kasus: rmh, jml, hari, faskes, bahaya[]. Data kesehatan warga: simpan seminimal mungkin, akses dibatasi.
- umum: jenis, rmh, genang, jentik, aksi. Titik rawan di luar rumah, berkoordinat dari meta.gps.
- kendala: jenis[], cat. Dasar untuk logistik (abate) dan menilai kinerja secara adil.

## Foto bukti (v1.3.0)
Kamera langsung (getUserMedia); cadangan input kamera dengan syarat file dibuat <3 menit lalu. Galeri tidak diterima. Cap waktu dan GPS tercetak di gambar, foto terlalu gelap ditolak.
Metadata di `rumah.foto[]` dan `task_*.d.foto[]`: {id, h (SHA-256), t, gps, via: cam|file, w, hh}. Event `photo` dicatat di log. Berkas JPEG diunggah ke Storage bucket privat `bukti-foto` pada path `{auth.uid()}/{id}.jpg`; metadata tetap disimpan melalui event `photo` ke `foto_bukti`. Policy Storage mengizinkan kader mengunggah hanya ke folder UID sendiri dan koordinator terkait membaca bukti.
- Wajib untuk rumah positif, Kunjungan Ulang, dan Titik Umum. Rumah negatif: ~20% diminta foto secara acak (`fq`=true).
- Aturan admin: hash sama di rumah berbeda = foto dipakai ulang. `t` foto jauh dari `meta.t1` = diambil di luar kunjungan. GPS foto jauh dari GPS rumah = bukan di lokasi. `via`=file perlu ditinjau lebih ketat.
- Jangan foto wajah/orang. Foto hanya tempat penampungan air.

## Pemasangan dan izin (v1.4.0)
Event log: install_banner, install_tap, install_choice {o}, app_installed, pwa_state {sa, sw, bip, ios}, perm_popup, perm {k: notif|camera|geo|store, s: granted|denied|prompt|error}.
Admin dapat melihat kader yang belum memasang aplikasi atau menolak GPS/kamera (data lokasi dan foto akan kosong).

## Penyederhanaan UI (v1.5.0)
Event baru: `photo_del {id}` (kader menghapus foto sebelum menyimpan rumah). Jenis tempat jentik (`tmp`) kini selalu bagian dari tempat yang diperiksa (`cek`), dengan label yang sama. `total` minimal sama dengan jumlah jenis `cek` yang dipilih. `info.rtrw` dibakukan dari dua isian angka menjadi bentuk "07/012"; minggu (`mg`) otomatis. Jawaban `demam=true` menawarkan pelaporan `task_kasus` dengan isian awal nama dan alamat rumah.
