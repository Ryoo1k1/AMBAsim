# AMBAsim — Sistem Peminjaman Ruangan FMIPA (Gedung D1 Lt. 3)

Aplikasi web full-stack (**HTML + CSS + Vanilla JavaScript** & **Flask + SQLite**) untuk mengelola pengecekan jadwal, pengajuan peminjaman ruangan, unggah surat permohonan, verifikasi admin, manajemen akses ruangan, penjadwalan rutin/blokir, dan rekapitulasi laporan pada 30 ruangan di Gedung D1 Lantai 3 FMIPA.

---

## Cara Menjalankan Secara Lokal

### Prasyarat
- **Python 3.9+** (`python --version`)
- **pip** (biasanya sudah terpasang bersama Python)

### Langkah-langkah (Windows / macOS / Linux)

1. **Clone repository dan masuk ke folder proyek:**
   ```bash
   git clone https://github.com/Ryoo1k1/AMBAsim.git
   cd AMBAsim
   ```

2. **(Disarankan) Buat & aktifkan virtual environment Python:**
   - **Windows (PowerShell):**
     ```powershell
     python -m venv .venv
     .\.venv\Scripts\Activate.ps1
     ```
   - **macOS / Linux:**
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. **Instal dependensi backend:**
   ```bash
   pip install -r backend/requirements.txt
   ```

4. **Jalankan server lokal (backend + frontend disajikan dalam 1 server):**
   ```bash
   python backend/app.py
   ```
   Saat pertama dijalankan, `backend/data.db` beserta data awal (11 akun pengguna, 30 ruangan `D1.301`–`D1.330`, jadwal kuliah rutin, 25 riwayat/antrean peminjaman, serta sampel surat PDF di `backend/uploads/`) dibuat otomatis.

5. **Buka aplikasi di browser:**
   Akses **http://127.0.0.1:8000** (atau **http://localhost:8000**).

### Cara Verifikasi Aplikasi Berjalan Normal
- Buka `http://127.0.0.1:8000/api/meta` — pastikan muncul JSON status seperti `{"mode_demo":true,"now_hour":10,"now_label":"10:24","today":"2026-11-18"}`.
- Buka `http://127.0.0.1:8000` — pilih tab **Mahasiswa**, klik **Masuk** (atau **Masuk dengan SSO Kampus (Demo Cepat)**) -> harus langsung diarahkan ke `beranda.html` dengan 30 kotak ruangan dan 3 pengajuan terakhir.
- Keluar lalu masuk di tab **Admin** (`dewi.lestari` / `password12`) -> harus diarahkan ke `dashboard.html` dengan grafik 30 ruangan dan badge antrean di sidebar.

> **Mode Live Server (opsional):** Frontend memakai `CONFIG.BASE_URL` otomatis (`location.origin` jika dijalankan dari Flask `:8000`, atau `http://localhost:8000` jika dibuka lewat Live Server `:5500`). CORS di backend sudah aktif. Untuk mode statis tanpa backend sama sekali, ubah `PAKAI_BACKEND: false` di `js/api.js`.

---

## Akun Contoh (Kata Sandi Semua: `password12`)

| Peran | Username / NIM | Nama | Keterangan |
|---|---|---|---|
| **Mahasiswa** | `2208107010042` (atau `rizky@mhs.fmipa.ac.id`) | Rizky Pratama | S1 Informatika · memiliki riwayat menunggu, disetujui, selesai, & ditolak |
| **Mahasiswa** | `2108108010021` (atau `nabila@mhs.fmipa.ac.id`) | Nabila Putri | S1 Matematika |
| **Mahasiswa** | `2308104010007` | M. Fadhil | S1 Statistika |
| **Admin** | `dewi.lestari` | Dewi Lestari | Staf Sarpras FMIPA (verifikasi, ruangan, blokir, laporan) |
| **Admin** | `hendra.s` | Hendra S. | Staf Sarpras FMIPA |

Daftar lengkap akun mahasiswa lain tersedia di `backend/app.py`.

---

## Daftar Halaman & Fitur

### Alur Mahasiswa
| Halaman | Deskripsi |
|---|---|
| `index.html` | **M01 Login** — Switch Mahasiswa/Admin, SSO Demo Cepat, bantuan sandi |
| `beranda.html` | **M02 Beranda** — Ringkasan pengajuan terbaru, pencarian cepat tanggal/jam, peta status 30 ruangan |
| `jadwal.html` | **M03 Kalender & Jadwal Ruangan** — Kalender interaktif dengan indikator kepadatan (`Longgar/Sedang/Padat`), KPI harian, filter kategori/pencarian, tampilan **Matriks** & **Kartu**, indikator jam aktif, dan seleksi slot (maks. 4 jam) |
| `pengajuan.html` | **M04 Formulir Pengajuan** — Data pemohon otomatis dari sesi, unggah surat permohonan (wajib, PDF/JPG/PNG ≤ 5 MB) & surat izin (opsional), deteksi bentrok backend |
| `riwayat.html` | **M05 Riwayat Peminjaman** — Filter status, pencarian, detail lengkap, pratinjau/unduh lampiran PDF, pembatalan pengajuan menunggu, ajukan ulang, serta cetak/simpan bukti peminjaman |
| `profil.html` | **M06 Profil Mahasiswa** — Edit Program Studi & No. WhatsApp, ringkasan statistik pribadi, keluar akun |

### Alur Admin Sarpras
| Halaman | Deskripsi |
|---|---|
| `dashboard.html` | **A01 Dashboard Admin** — 4 kartu KPI live, antrean terbaru dengan tautan review langsung, peta status 30 ruangan, grafik pemakaian per ruangan (`D1.301`–`D1.330`) |
| `verifikasi.html` | **A02 Verifikasi Peminjaman** — Tab `Menunggu` / `Disetujui` / `Ditolak`, deteksi bentrok jadwal otomatis, pratinjau/unduh surat pemohon, persetujuan & penolakan dengan catatan wajib |
| `ruangan.html` | **A03 Manajemen Ruangan** — Inventaris 30 ruangan, kunci/buka ruangan sementara dengan keterangan, proteksi ruang terkunci permanen (`302, 303, 324`), ekspor CSV |
| `blokir.html` | **A04 Jadwal Rutin & Blokir** — Tambah/hapus jadwal kuliah rutin mingguan dan blokir tanggal khusus |
| `laporan.html` | **A05 Rekapitulasi Laporan** — Filter rentang tanggal, ruangan, status, pencarian teks, 5 kartu ringkasan KPI dinamis, cetak/PDF (`window.print`), ekspor CSV siap buka di Excel |

---

## Pengaturan Tambahan & Reset Data

- **Tanggal Demo (`MODE_DEMO`)**: Secara default `MODE_DEMO = True` mengunci tanggal aktif ke **Rabu, 18 November 2026 pukul 10:24 WIB** agar selaras dengan mockup dan seed data presentasi. Untuk menggunakan jam/tanggal sistem sebenarnya, jalankan dengan environment variable `AMBASIM_DEMO=0`:
  - PowerShell: `$env:AMBASIM_DEMO="0"; python backend/app.py`
  - Bash: `AMBASIM_DEMO=0 python backend/app.py`
- **Reset Data Awal**: Hentikan server, hapus `backend/data.db` dan file unggahan di `backend/uploads/` (kecuali `.gitkeep`), lalu jalankan ulang `python backend/app.py`.

---

## Struktur Proyek
- `backend/app.py` — API server Flask + SQLite + penyaji file statis frontend
- `backend/requirements.txt` — Dependensi Python (`flask>=3.0`)
- `backend/uploads/` — Lokasi penyimpanan surat permohonan & izin
- `css/style.css` — Stylesheet terpadu seluruh halaman & mode cetak
- `js/api.js` — Client HTTP, autentikasi Bearer token, adapter JSON, dan mode dummy opsional
- `js/app.js` — Rendering komponen, guard sesi/peran, dan interaksi seluruh halaman
- `js/dummy.js` — Data contoh cadangan untuk mode tanpa backend (`PAKAI_BACKEND: false`)
- `API.md` — Dokumentasi kontrak endpoint REST API
- `PRD.md` — Product Requirements Document & skenario demo UAS
- `backend/wsgi.py` — Entrypoint WSGI (`application`) untuk **PythonAnywhere** (gratis tanpa kartu kredit)
- `render.yaml` / `Procfile` — Konfigurasi alternatif deployment Render / PaaS
- `netlify.toml` / `vercel.json` / `.nojekyll` — Konfigurasi hosting frontend statis gratis (GitHub Pages, Netlify, Vercel)
- `.env.example` — Contoh environment variable backend

---

## Deployment Hosting Gratis (Tanpa Kartu Kredit)

- **Jalur Utama (1 URL Full-Stack Tanpa Kartu): PythonAnywhere (Free Beginner)**
  1. Buat akun **Beginner (Free)** di PythonAnywhere (tanpa kartu kredit).
  2. Di **Bash console**, clone repo, buat virtualenv, dan instal dependensi:
     ```bash
     git clone https://github.com/Ryoo1k1/AMBAsim.git
     cd AMBAsim
     mkvirtualenv --python=/usr/bin/python3.10 ambasim
     pip install -r backend/requirements.txt
     ```
  3. Di tab **Web** -> *Add a new web app* -> *Manual configuration* -> **Python 3.10** -> isi *Virtualenv* `/home/USERNAME/.virtualenvs/ambasim`, lalu isi file WSGI dengan mengimpor `application` dari `/home/USERNAME/AMBAsim/backend/wsgi.py`.
  4. Klik **Reload** dan buka `https://USERNAME.pythonanywhere.com` (biarkan `PROD_API_URL` di `js/api.js` tetap `''`).
- **Jalur Cadangan Frontend Statis (GitHub Pages / Netlify / Vercel):**
  - Mode *connected*: isi `PROD_API_URL` di `js/api.js` dengan URL backend (`https://USERNAME.pythonanywhere.com`), lalu push ke `main` dan aktifkan GitHub Pages (`main` / `root`).
  - Mode *offline/statis murni*: ubah `PAKAI_BACKEND: false` di `js/api.js` agar berjalan memakai `js/dummy.js` tanpa backend.
- Detail lengkap skenario demo dan catatan hosting gratis tersedia di [PRD.md](PRD.md).
