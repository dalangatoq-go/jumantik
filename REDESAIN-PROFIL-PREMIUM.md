# Redesign Tab Profil — Premium Identity

Perubahan terfokus pada tampilan dan pengalaman tab Profil:
- Mengubah kartu identitas menjadi hero card indigo `#6665d3` dengan aksen mint (sesuai tema v1.6.0; sebelumnya hijau hutan), pola riak air, dan identitas Jumantik Warakas.
- Memperjelas hierarki nama, peran kader, wilayah tugas, serta status kegiatan.
- Menambahkan ringkasan kontribusi yang hanya memakai data yang sudah tersedia (jumlah postingan, status kegiatan, status verifikasi).
- Menata ulang tombol edit profil dan foto, bagian bio, dokumentasi lapangan, empty state, dan tombol keluar.
- Mempertahankan handler yang sudah ada untuk edit profil, ubah status, ganti foto, buka postingan, dan logout.
- CSS baru dibatasi ke `#v-profil`; tab lain dan alur aplikasi tidak sengaja diubah.

Tidak ada backend, skema data, atau proses autentikasi baru yang ditambahkan.
