# Alur Periksa Rumah Baru diaktifkan kembali

- Tombol Periksa Rumah Baru pada Aktivitas Lapangan diaktifkan.
- Aksi `add` kembali diarahkan ke wizard pemeriksaan yang sudah terintegrasi.
- Syarat profil kader/wilayah tetap divalidasi dari akun; tidak ada input nama kader atau wilayah manual.
- Alur simpan tetap menggunakan JWCore event `house_add`/`house_edit`, dan jalur foto JWPhoto yang sudah ada.
- Tidak ada perubahan skema database atau data produksi.
- Cache Service Worker dinaikkan untuk memaksa pembaruan aplikasi.
