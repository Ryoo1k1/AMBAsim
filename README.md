# Sistem Peminjaman Ruangan FMIPA — Frontend

Frontend (HTML + CSS + JavaScript murni) berdasarkan mockup SIM Peminjaman Ruangan Gedung D1 Lt. 3.

## Cara menjalankan (frontend + backend)
1. Pastikan Python terpasang, lalu di terminal: `cd backend`, `pip install -r requirements.txt`, `python app.py`
2. Buka **http://localhost:8000**
3. Login: mahasiswa `2208107010042` atau admin `dewi.lestari`, kata sandi `password12`

Detail backend ada di `backend/README.md`.

**Tanpa backend (data dummy saja):** di `js/api.js` ubah `PAKAI_BACKEND` jadi `false`, lalu buka `index.html` dengan ekstensi Live Server di VS Code.

## Halaman
| File | Layar |
|---|---|
| index.html | M01 Login (tab Mahasiswa / Admin) |
| beranda.html | M02 Beranda Mahasiswa |
| jadwal.html | M03 Kalender & Jadwal Ruangan (klik slot hijau) |
| pengajuan.html | M04 Formulir Pemesanan & Upload Surat |
| riwayat.html | M05 Riwayat & Status Peminjaman |
| dashboard.html | A01 Dashboard Admin |
| verifikasi.html | A02 Review & Verifikasi |
| ruangan.html | A03 Manajemen Ruangan |
| laporan.html | A04 Rekapitulasi Laporan |

Login demo: isi apa saja, pilih tab Mahasiswa atau Admin, lalu klik Masuk.
Data masih contoh (dummy) di `js/app.js`; belum ada backend.

## Struktur
- `backend/` — Flask + SQLite (API)
- `js/api.js` — satu-satunya pintu data frontend (saklar dummy/backend + penerjemah JSON)
- `js/dummy.js` — data contoh untuk mode tanpa backend
- `js/app.js` — tampilan semua halaman
- `API.md` — kontrak API
