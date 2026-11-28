# Revisi UI sederhana (v1.5.0)

Tujuan: mudah dipakai kader dengan literasi digital rendah, tanpa mengubah desain besar.

- Form rumah: satu pertanyaan per layar; jawaban sebelumnya baru terlihat di layar "Periksa kembali". Tombol "Pertanyaan sebelumnya" dan "Batal" menggantikan "Kembali" yang ambigu.
- Urutan: jenis tempat diperiksa dulu, lalu jumlah kontainer (minimal sebanyak jenis yang dipilih). Lokasi jentik hanya menawarkan tempat yang tadi diperiksa.
- Warga demam: setelah rumah disimpan muncul tawaran "Lapor sekarang" yang langsung mengisi nama dan alamat.
- Foto bukti: tombol Hapus pada setiap foto.
- Data Kegiatan: RT dan RW diisi angka (disimpan "07/012"), kelurahan/kecamatan tetap, minggu otomatis.
- Beranda Tugas: penanda status data (tersimpan di HP / menunggu dikirim / terkirim) dan keterangan tidak ada sinyal.
- Daftar Rumah: pilihan "Semua" / "Hanya positif".
- sw.js: jaringan dulu untuk semua berkas sendiri, cache hanya cadangan offline; tidak perlu menaikkan versi setiap rilis. Versi baru dicari tiap aplikasi dibuka dan dipakai pada pembukaan berikutnya.
- manifest: entri ikon monochrome yang tidak ada berkasnya dihapus.

Belum diuji pada perangkat fisik. Uji: alur rumah negatif, positif, kosong, menolak, demam; edit rumah lama; mode offline.

## Perbaikan bug
- Tombol Kunjungan Ulang, Lapor Dugaan Kasus, Periksa Titik Umum, dan Lapor Kendala sebelumnya tidak membuka formulir (galat "head is not defined" di jw-tasks.js). Sudah diperbaiki.
