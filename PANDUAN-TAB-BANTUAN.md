# Tab Bantuan — Jumantik Warakas

## Struktur berjenjang (revisi)
Tab Bantuan tidak lagi berupa satu halaman panjang. Isinya dipecah menjadi beberapa layar kecil yang dipilih sesuai kebutuhan:

1. **Awal Bantuan** (`#/bantuan`) — kolom pencarian, 6 kartu kebutuhan, kartu Kamus istilah, dan kartu Tanya Asisten. Header hijau "Bantuan" tampil di layar ini.
2. **Daftar panduan per topik** (`#/bantuan/<topik>`) — topik: `mulai`, `tugas`, `abj`, `akun`, `obrolan`, `masalah`. Topik Tugas dibagi dua kelompok: "Saat mengisi formulir" dan "Setelah pemeriksaan".
3. **Halaman jawaban** (`#/bantuan/<topik>/<nomor>`) — satu pertanyaan per layar: langkah bernomor atau poin ringkas, kotak "Perlu diingat", tombol "Apakah jawaban ini membantu?", dan pertanyaan terkait.
4. **Kamus istilah** (`#/bantuan/kamus`) dan **Asisten Jumantik** (`#/bantuan/asisten`).

Aturan tampilan: halaman turunan tidak memakai header hijau; sebagai gantinya ada bilah kecil dengan tombol kembali. Tombol kembali naik satu jenjang. Mengetuk tab Bantuan saat berada di halaman turunan akan kembali ke awal Bantuan.

## Mengubah isi panduan
Data ada pada array `topics` di blok `jumantik-help-center-js` (index.html). Format tiap panduan:
`[pertanyaan, jawaban, jenis, kelompok(opsional)]`
- jenis `'s'` = langkah berurutan (kalimat jawaban otomatis menjadi langkah 1, 2, 3...)
- jenis `'i'` = penjelasan (kalimat pertama menjadi ringkasan, sisanya poin)
- Kalimat yang diawali "Jika / Bila / Jangan / Hindari" otomatis masuk kotak "Perlu diingat".

## Integrasi AI generatif
Saat ini konfigurasi proyek masih `BACKEND_MODE: "mock"` dan `API_BASE_URL: ""`. Karena itu, UI memakai bantuan otomatis lokal. Jika backend sudah menyediakan endpoint AI, set `BACKEND_MODE: "rest"`, isi `API_BASE_URL`, dan sediakan endpoint `POST /assistant/chat`.

Request JSON: `{ "message": "...", "context": { "app": "Jumantik Warakas", "activeTab": "bantuan" }, "history": [{ "role": "user|assistant", "content": "..." }] }`

Response JSON: `{ "reply": "Jawaban asisten" }` (field `answer` atau `message` juga diterima). Endpoint harus memverifikasi sesi pengguna, menerapkan rate limit, membatasi ukuran input, dan menyimpan secret/model API key hanya di server. Jangan menaruh secret AI di HTML/JavaScript publik.

## Batasan isi panduan
Panduan mengikuti fitur dan label yang ditemukan pada implementasi frontend. Prosedur wilayah, kebijakan Puskesmas, dan ketentuan medis yang tidak tercantum tidak diasumsikan; pengguna diarahkan ke Korwil/admin/petugas kesehatan.
