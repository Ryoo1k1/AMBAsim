# Kontrak API — SIM Peminjaman Ruangan FMIPA

> Implementasi referensinya sudah ada di folder `backend/` (Flask + SQLite). Dokumen ini tetap jadi acuan kalau backend diganti/ditulis ulang dengan teknologi lain.

- Semua alamat diawali `/api` (contoh: `http://localhost:8000/api/ruangan`)
- Format data: **JSON** (kecuali upload surat: `multipart/form-data`, dan unduh surat: file binary PDF/JPG/PNG)
- Setelah login, frontend mengirim header `Authorization: Bearer <token>` di setiap request terproteksi
- **CORS diaktifkan** untuk alamat frontend lain (mis. `http://127.0.0.1:5500` untuk Live Server)
- Error: status 4xx/5xx dengan body `{ "message": "teks yang akan ditampilkan ke user" }`; token salah/kedaluwarsa → `401`
- Tanggal `YYYY-MM-DD`; jam `HH:MM-HH:MM` (teks) atau jam bulat (angka 7–18)

## Daftar endpoint

| Method & alamat | Siapa | Fungsi |
|---|---|---|
| `GET /meta` | semua | Tanggal/jam aktif server (`MODE_DEMO` atau real-time) |
| `POST /login` | semua | Masuk & mengembalikan token + profil user |
| `GET /me` | semua (auth) | Mengambil profil pengguna yang sedang login |
| `PATCH /me` | semua (auth) | Memperbarui `wa` dan `prodi` pengguna |
| `GET /ruangan` | semua (auth) | 30 ruangan + status pemakaian & lock |
| `GET /jadwal?tanggal=` | semua (auth) | Isi matriks jadwal harian |
| `GET /jadwal/bulan?bulan=` | semua (auth) | Ringkasan kepadatan jadwal bulanan untuk kalender |
| `POST /peminjaman` | mahasiswa | Ajukan peminjaman + upload surat (`multipart/form-data`) |
| `GET /peminjaman/saya` | mahasiswa | Riwayat peminjaman milik mahasiswa yang login |
| `DELETE /peminjaman/{kode}` | mahasiswa | Batalkan pengajuan yang masih berstatus `menunggu` |
| `GET /peminjaman` | admin | Daftar pengajuan (opsional `?status=menunggu\|disetujui\|ditolak`) |
| `PATCH /peminjaman/{kode}` | admin | Setujui / tolak pengajuan |
| `GET /peminjaman/{kode}/surat/{permohonan\|izin}` | pemilik / admin | Unduh / pratinjau file surat |
| `PATCH /ruangan/{nomor}` | admin | Kunci sementara / buka akses ruangan |
| `GET /blok` | admin | Daftar jadwal kuliah rutin & blokir tanggal |
| `POST /blok` | admin | Tambah jadwal rutin mingguan atau blokir tanggal tertentu |
| `DELETE /blok/{id}` | admin | Hapus jadwal rutin / blokir |
| `GET /laporan` | admin | Data rekap + ringkasan KPI (filter `status`, `dari`, `sampai`, `ruang`, `q`) |
| `GET /dashboard` | admin | Angka KPI, antrean, & data grafik dashboard |

## Bentuk data utama

**POST /login** — kirim `{ "role": "mhs" | "adm", "username": "2208107010042", "password": "..." }`
→ balas `{ "token": "...", "role": "mahasiswa" | "admin", "nama": "...", "username": "...", "email": "...", "prodi": "...", "wa": "..." }`

**GET /ruangan** → array 30 item:
```json
{
  "nomor": 304,
  "nama": "Ruang Rapat",
  "kategori": "Ruang Rapat",
  "label": "Rapat",
  "status": "tersedia",
  "dapat_dipinjam": true,
  "permanen": false,
  "keterangan": "Khusus agenda rapat / organisasi",
  "kegiatan_aktif": null
}
```
`status`: `tersedia` | `terpakai`. Ruangan terkunci → `dapat_dipinjam: false`.

**GET /jadwal?tanggal=2026-11-18** → semua slot yang terisi:
```json
{ "ruang": 301, "mulai": 7, "selesai": 10, "teks": "Kuliah · Kalkulus I", "tipe": "used" }
```
`tipe`: `used` (terpakai) | `wait` (menunggu verifikasi). `selesai` tidak termasuk (7–10 = jam 07, 08, 09).

**POST /peminjaman** (`multipart/form-data`) — field: `ruang`, `tanggal`, `mulai`, `selesai`, `prodi`, `wa`, `organisasi`, `kegiatan`, `peserta`, `dosen`; file: `surat_permohonan` (wajib, PDF/JPG/PNG ≤ 5 MB), `surat_izin` (opsional).
Backend menolak (`409`) jika jadwal bentrok atau ruangan terkunci, dan menolak tanggal/jam lampau. NIM/nama diambil dari token.

**GET /peminjaman/saya** → array riwayat mahasiswa:
```json
{
  "kode": "PJM-2611-0087",
  "ruang_nomor": 312,
  "ruangan": "D1.312 · Ruang Kelas Reguler",
  "tanggal": "2026-11-12",
  "jam": "09:00-11:00",
  "durasi": 2,
  "organisasi": "HIMATIF",
  "kegiatan": "Latihan Debat Ilmiah",
  "peserta": 20,
  "dosen": "Dr. Budi Santoso, M.Kom",
  "status": "ditolak",
  "catatan_admin": "Ruang 312 dipakai ujian...",
  "verifikator": "Dewi Lestari",
  "ada_surat_permohonan": true,
  "ada_surat_izin": false
}
```
`status`: `menunggu` | `disetujui` | `selesai` | `ditolak`.

**GET /peminjaman?status=menunggu** (admin; tanpa `?status` mengembalikan semua pengajuan) → array berisi data pemohon, rincian jadwal, `bentrok`, status, catatan, dan status lampiran surat.

**PATCH /peminjaman/{kode}** — kirim `{ "status": "disetujui" | "ditolak", "catatan_admin": "..." }` (catatan wajib jika ditolak).

**PATCH /ruangan/{nomor}** — kirim `{ "dapat_dipinjam": true | false, "keterangan": "..." }`.

**GET /laporan?status=&dari=&sampai=&ruang=&q=** → `{ "total": ..., "summary": { "total": ..., "disetujui": ..., "ditolak": ..., "menunggu": ..., "total_jam": ... }, "data": [...] }`.

**GET /dashboard** → `{ "total": ..., "disetujui": ..., "ditolak": ..., "menunggu": ..., "menungguBesok": ..., "ruangTerpakai": ..., "ruangTotal": ..., "okupansi": ..., "perRuangan": [...30 angka...], "topRuang": "D1.304 Ruang Rapat" }`.
