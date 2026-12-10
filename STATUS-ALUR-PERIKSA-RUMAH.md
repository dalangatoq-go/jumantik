# Status perubahan

Alur **Periksa Rumah Baru** dinonaktifkan sementara dari antarmuka:
- Tombol mulai pemeriksaan di Aksi Tugas dihilangkan.
- Tombol tambah rumah pada tampilan daftar kosong dihilangkan.
- Aksi `add` ditahan agar tidak membuka wizard jika dipanggil dari elemen lama/cache.
- Menu Informasi & Riwayat dan fitur lain yang tidak terkait dipertahankan.

Catatan: kode wizard dan dukungan sinkronisasi lama masih disimpan di dalam aplikasi, tetapi tidak dapat dimulai melalui alur antarmuka. Tidak ada perubahan skema/database Supabase dan tidak ada data pengguna yang dihapus.
