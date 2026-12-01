# Kontrak API — SIM Peminjaman Ruangan FMIPA

> Implementasi referensinya sudah ada di folder `backend/` (Flask). Dokumen ini tetap jadi acuan kalau backend diganti/ditulis ulang dengan teknologi lain.

Dokumen ini untuk **tim backend**. Frontend sudah siap memanggil endpoint di bawah ini.
Kalau backend ingin memakai nama field yang berbeda, tidak masalah: kabari frontend, cukup ubah bagian *adapter* di `js/api.js`.

- Semua alamat diawali `/api` (contoh: `http://localhost:8000/api/ruangan`)
- Format data: **JSON** (kecuali upload surat: `multipart/form-data`)
- Setelah login, frontend mengirim header `Authorization: Bearer <token>` di setiap request
- **CORS harus diaktifkan** untuk alamat frontend (mis. `http://127.0.0.1:5500` untuk Live Server)
- Error: status 4xx/5xx dengan body `{ "message": "teks yang akan ditampilkan ke user" }`; token salah/kedaluwarsa → `401`
- Tanggal `YYYY-MM-DD`; jam `HH:MM-HH:MM` (teks) atau jam bulat (angka 7–18)

## Daftar endpoint

| Method & alamat | Siapa | Fungsi |
|---|---|---|
| `POST /login` | semua | Masuk |
| `GET /ruangan` | semua | 30 ruangan + status |
| `GET /jadwal?tanggal=` | mahasiswa | Isi matriks jadwal harian |
| `POST /peminjaman` | mahasiswa | Ajukan peminjaman + upload surat |
| `GET /peminjaman/saya` | mahasiswa | Riwayat milik user yang login |
| `GET /peminjaman?status=menunggu` | admin | Antrean verifikasi |
| `PATCH /peminjaman/{kode}` | admin | Setujui / tolak |
| `PATCH /ruangan/{nomor}` | admin | Kunci / buka ruangan |
| `GET /laporan?status=` | admin | Data rekap (status: kosong/`disetujui`/`ditolak`/`menunggu`) |
| `GET /dashboard` | admin | Angka & data grafik dashboard |

## Bentuk data

**POST /login** — kirim `{ "role": "mhs" | "adm", "username": "2208107010042", "password": "..." }`
→ balas `{ "token": "xxx", "role": "mahasiswa" | "admin" }`

**GET /ruangan** → array 30 item:
```json
{ "nomor": 304, "nama": "Ruang Rapat", "kategori": "Ruang Rapat", "label": "Rapat",
  "status": "tersedia", "dapat_dipinjam": true, "keterangan": "Khusus agenda rapat / organisasi" }
```
`status`: `tersedia` | `terpakai` (sedang dipakai sekarang). Ruangan terkunci → `dapat_dipinjam: false`.

**GET /jadwal?tanggal=2026-11-18** → semua yang membuat slot tidak kosong (kuliah rutin, blokir, booking disetujui, booking menunggu):
```json
{ "ruang": 301, "mulai": 7, "selesai": 10, "teks": "Kuliah · Kalkulus I", "tipe": "used" }
```
`tipe`: `used` (terpakai) | `wait` (menunggu verifikasi). `selesai` tidak termasuk (7–10 = jam 07, 08, 09).

**POST /peminjaman** (`multipart/form-data`) — field: `ruang`, `tanggal`, `mulai`, `selesai`, `prodi`, `wa`, `organisasi`, `kegiatan`, `peserta`, `dosen`; file: `surat_permohonan` (wajib, PDF/JPG ≤ 5 MB), `surat_izin` (opsional).
Backend wajib menolak (409) jika jadwal bentrok. NIM/nama diambil dari token, bukan dari form.

**GET /peminjaman/saya** → array:
```json
{ "kode": "PJM-2611-0087", "ruangan": "D1.312 · Ruang Kelas", "tanggal": "2026-11-12", "jam": "09:00-11:00",
  "kegiatan": "Latihan Debat Ilmiah", "status": "ditolak", "catatan_admin": "Ruang 312 dipakai ujian..." }
```
`status`: `menunggu` | `disetujui` | `selesai` | `ditolak`. `catatan_admin` boleh kosong.

**GET /peminjaman?status=menunggu** (admin) → array:
```json
{ "kode": "PJM-2611-0193", "nama": "Rizky Pratama", "nim": "2208107010042", "prodi": "S1 Informatika", "wa": "0812-3456-7890",
  "organisasi": "HIMATIF", "ruangan": "D1.315", "tanggal": "2026-11-18", "jam": "13:00-15:00",
  "kegiatan": "Seminar Karier HIMATIF", "peserta": 45, "diajukan": "10 mnt lalu" }
```

**PATCH /peminjaman/{kode}** — kirim `{ "status": "disetujui" | "ditolak", "catatan_admin": "..." }` (catatan wajib jika ditolak).

**PATCH /ruangan/{nomor}** — kirim `{ "dapat_dipinjam": true | false }`.

**GET /laporan?status=** →
```json
{ "total": 148, "data": [ { "kode": "PJM-2611-0182", "tanggal": "2026-11-18", "jam": "13:00-15:00", "ruang": "D1.304",
  "peminjam": "Fajar Ramadhan", "organisasi": "BEM FMIPA", "kegiatan": "Rapat BEM FMIPA", "status": "disetujui", "verifikator": "Dewi Lestari" } ] }
```

**GET /dashboard** →
```json
{ "total": 148, "menunggu": 12, "ruangTerpakai": 9, "ruangTotal": 27, "okupansi": 62,
  "perRuangan": [6, 0, 0, 18, 4, "... 30 angka, urut ruang 301–330"] }
```

**GET /peminjaman/{kode}/surat/{permohonan|izin}** — mengunduh file surat (admin atau pemilik pengajuan). Belum dipakai frontend.
