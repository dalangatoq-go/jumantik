# Model Data Frontend `profile_kader`

Dokumen ini mendefinisikan bentuk data yang dipakai antarmuka dan kontrak integrasi. Ini bukan migration SQL dan tidak membuat tabel di Supabase.

| Kelompok | Field | Tipe frontend | Catatan |
|---|---|---|---|
| Identitas | id | string/UUID | Primary key dari backend |
| Identitas | nik | string(16) | Simpan sebagai string agar nol di depan tidak hilang |
| Identitas | nama_lengkap | string | Diisi saat aktivasi/verifikasi kader |
| Identitas | foto_profil | string/null | URL/path Storage, bukan base64 permanen |
| Identitas | jenis_kelamin | string/null | Enum ditentukan backend |
| Identitas | tempat_lahir | string/null |  |
| Identitas | tanggal_lahir | date/null | ISO `YYYY-MM-DD` |
| Kontak | nomor_hp, email | string/null |  |
| Kontak | alamat, rt, rw | string/null | RT/RW terikat penugasan |
| Wilayah | kelurahan, kecamatan, kota_kabupaten, provinsi, kode_pos | string/null | Label hasil relasi wilayah |
| Organisasi | koordinator_id | UUID/string | Foreign key identitas koordinator |
| Organisasi | wilayah_id | UUID/string | Foreign key wilayah penugasan |
| Organisasi | koordinator_nama | string | Label hasil join, bukan sumber otorisasi |
| Organisasi | status_penugasan | enum/string | Dikelola backend |
| Akun | user_id | UUID/string/null | Relasi ke auth.users |
| Akun | status_aktivasi | enum/string | Menunggu/aktif/dibatalkan sesuai enum backend |
| Akun | status_verifikasi | enum/string | Dikelola backend |
| Akun | tanggal_pendaftaran, tanggal_aktivasi, last_login | timestamp/null | ISO 8601 |
| Pekerjaan | tanggal_mulai_bertugas | date/null |  |
| Pekerjaan | status_kader, keterangan | string/null |  |
| Metadata | created_at, updated_at | timestamp | Server-generated |
| Metadata | created_by, updated_by | UUID/string/null | Server-derived |

## Identitas pada aktivitas

Payload tampilan aktivitas dapat membawa `kader_id`, `activity_id`, dan ringkasan wilayah. Namun backend harus mengabaikan atau memvalidasi ulang `koordinator_id`, `wilayah_id`, NIK, RT/RW, serta identitas kader berdasarkan `auth.uid()` dan relasi database. Jangan gunakan nilai dari browser untuk menentukan kepemilikan data.
