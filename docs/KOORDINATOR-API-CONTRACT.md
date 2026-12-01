# Kontrak Integrasi Portal Koordinator — Supabase RPC

Portal Koordinator tidak lagi memanggil endpoint REST buatan yang sebelumnya hanya berupa usulan. Frontend memakai Supabase Auth dan RPC yang telah tersedia di project.

| Kebutuhan | Mekanisme backend |
|---|---|
| Login | `auth.signInWithPassword()` lalu `koor_saya()` untuk memastikan akun adalah koordinator aktif |
| Aktivasi | `koordinator_cek_nik()` → Supabase Auth sign-up + verifikasi email → `koordinator_aktivasi()` |
| Profil | `koor_saya()`, perubahan kontak melalui `koor_ubah_profil(p_hp,p_alamat)` |
| Daftar kader | `koor_kader_list(p_q,p_status)` |
| Daftarkan NIK | `koor_kader_daftar(p_nik)`; backend mengambil koordinator dan wilayah dari `auth.uid()` |
| Detail kader | `koor_kader_detail(p_profile_id)` |
| Status kader | `koor_kader_status(p_profile_id,p_status)` |
| Catatan pembinaan | `koor_kader_catatan(p_profile_id,p_catatan)` |
| Batalkan pendaftaran menunggu aktivasi | `koor_kader_batal(p_id)` |
| Dashboard | `koor_dashboard()` |
| Kinerja kader | `koor_kinerja(p_periode)` |
| Tugas/tindak lanjut | `koor_tugas()` |

## Batas keamanan

1. Tidak ada `service_role` atau secret key di browser.
2. Identitas koordinator dan cakupan wilayah berasal dari JWT `auth.uid()` dan `private.koor_ctx()`, bukan dari payload UI.
3. Fungsi pengelolaan kader memvalidasi kepemilikan wilayah melalui `private.kuasa_kader()`.
4. Fungsi `koor_kader_pindah_rw()` tidak dipasang ke UI karena validasi tujuan saat ini hanya memastikan RW berada di kelurahan yang sama, belum memastikan RW tujuan masih di rentang wilayah koordinator.
4. Pendaftaran kader hanya mengirim NIK. Nama, email, password, dan data profil diisi kader saat aktivasi mandiri.
5. Penghapusan permanen kader aktif tidak tersedia. Koordinator dapat mengubah status menjadi `Nonaktif`; pendaftaran yang belum aktif dapat dibatalkan.

## Status

Fungsi RPC yang disebut di atas telah ditemukan pada project dan hak akses `authenticated` diperiksa. Belum ada akun uji koordinator yang diberikan, sehingga uji login end-to-end dengan kredensial nyata perlu dilakukan setelah deploy ke hosting dan menggunakan akun koordinator yang telah didaftarkan Admin.
