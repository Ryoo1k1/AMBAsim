# Product Requirements Document (PRD) — AMBAsim

**Nama Produk:** AMBAsim — Sistem Informasi Manajemen (SIM) Peminjaman Ruangan FMIPA (Gedung D1 Lantai 3)  
**Target Penggunaan:** Presentasi Ujian Akhir Semester (UAS) & Demonstrasi Publik  
**Stack Teknologi:** Frontend Statis (HTML5, CSS3, Vanilla JavaScript) & Backend REST API (Python Flask + SQLite + Gunicorn)

---

## 1. Ringkasan Produk & Tujuan Aplikasi

**AMBAsim** adalah aplikasi web *full-stack* untuk mendigitalkan seluruh alur peminjaman 30 ruangan (`D1.301` s.d. `D1.330`) di Gedung D1 Lantai 3 FMIPA. Aplikasi ini menggantikan proses manual pengajuan surat ke Tata Usaha dengan sistem terpusat yang mencakup pengecekan jadwal, pengajuan peminjaman, unggah dokumen surat, verifikasi admin, manajemen akses ruangan, penjadwalan rutin/blokir, hingga rekapitulasi laporan.

### Tujuan Utama
1. **Transparansi Ketersediaan Ruangan:** Mahasiswa dapat melihat status 30 ruangan dan slot waktu (07.00–18.00 WIB) secara jelas dalam tampilan matriks maupun kartu.
2. **Validasi & Pencegahan Bentrok Otomatis:** Backend memvalidasi konflik jadwal terhadap kuliah rutin mingguan, blokir tanggal khusus, dan pengajuan lain sebelum menyimpan atau menyetujui pengajuan.
3. **Alur Verifikasi Terstruktur:** Admin Sarpras dapat memeriksa detail pemohon, mendeteksi potensi bentrok, meninjau pratinjau file surat langsung di browser, serta menyetujui atau menolak dengan catatan wajib.
4. **Siap Demo & Mudah Di-deploy:** Mendukung penyajian satu server (Flask menyajikan API + frontend statis), pemisahan frontend statis + backend terpisah, serta mode *fallback* data dummy tanpa backend (`js/dummy.js`).

---

## 2. Peran Pengguna & Akun Demo

Seluruh akun bawaan (*seed data*) menggunakan kata sandi **`password12`**.

| Peran | Username / NIM | Email Institusi | Nama | Akses Halaman |
|---|---|---|---|---|
| **Mahasiswa** | `2208107010042` | `rizky@mhs.fmipa.ac.id` | Rizky Pratama (S1 Informatika) | `beranda`, `jadwal`, `pengajuan`, `riwayat`, `profil` |
| **Mahasiswa** | `2108108010021` | `nabila@mhs.fmipa.ac.id` | Nabila Putri (S1 Matematika) | Sama seperti di atas |
| **Mahasiswa** | `2308104010007` | `m.@mhs.fmipa.ac.id` | M. Fadhil (S1 Statistika) | Sama seperti di atas |
| **Admin Sarpras** | `dewi.lestari` | `dewi.lestari@fmipa.ac.id` | Dewi Lestari | `dashboard`, `verifikasi`, `ruangan`, `blokir`, `laporan` |
| **Admin Sarpras** | `hendra.s` | `hendra.s@fmipa.ac.id` | Hendra S. | Sama seperti di atas |

> **Catatan:** Total terdapat 11 akun bawaan (9 mahasiswa + 2 admin) yang otomatis dibuat oleh `init_db()` di `backend/app.py`. Login mendukung pilihan tab peran (`Mahasiswa` / `Admin`), input manual (NIM/username/email + sandi), dan modal **SSO Kampus (Demo Cepat)**.

---

## 3. Fitur Utama yang Terimplementasi di Kode

### 3.1 Autentikasi & Manajemen Sesi (`index.html`, `js/app.js`, `backend/app.py`)
- Login via `POST /api/login` menghasilkan token bertanda tangan `itsdangerous.URLSafeTimedSerializer` dengan masa berlaku **8 jam**.
- Token disimpan di `localStorage` (`token`, `role`, `user`) dan dikirim pada header `Authorization: Bearer <token>`.
- *Route guard* di sisi frontend (`js/app.js`) mengarahkan pengguna ke halaman sesuai peran (`beranda.html` untuk mahasiswa, `dashboard.html` untuk admin) serta memblokir akses silang antarperan.
- Respons `401` pada request API otomatis menghapus sesi lokal dan mengarahkan kembali ke `index.html`.

### 3.2 Alur Mahasiswa
1. **Beranda (`beranda.html`)**
   - Salam personal, ringkasan 3 pengajuan terbaru (`GET /api/peminjaman/saya`).
   - *Quick search* tanggal, jam mulai, dan jam selesai (maks. 4 jam) yang mengarah ke `jadwal.html` dengan parameter filter otomatis.
   - Peta status 30 ruangan hari ini (`Tersedia`, `Terpakai`, `Tidak Dapat Dipinjam`) dari `GET /api/ruangan`.
2. **Kalender & Jadwal Ruangan (`jadwal.html`)**
   - Kalender bulanan interaktif (`GET /api/jadwal/bulan`) dengan indikator kepadatan harian (`Longgar`, `Sedang`, `Padat`).
   - 4 KPI harian (ruang kosong seharian, ruang memiliki jadwal, menunggu verifikasi, tidak dapat dipinjam).
   - Filter kategori (`Semua`, `Ruang Kelas`, `Ruang Rapat`, `Lab Komputer`), filter slot kosong dari pencarian cepat, dan pencarian nomor/nama ruangan.
   - Dua mode tampilan: **Matriks** (ruang 301–330 vs jam 07.00–18.00 + garis indikator waktu aktif `now_label`) dan **Kartu**.
   - Seleksi slot berurutan maksimal **4 jam**, lalu tombol **Lanjut Pemesanan** menyimpan `draft` ke `localStorage` dan membuka `pengajuan.html`.
3. **Formulir Pengajuan (`pengajuan.html`)**
   - Data pemohon (Nama, NIM) terisi otomatis (*read-only* dari sesi), dengan input Program Studi, No. WhatsApp, Ormawa/Kepanitiaan, Nama Kegiatan, Jumlah Peserta (1–300), dan Dosen Pembina (opsional).
   - Unggah file `multipart/form-data` ke `POST /api/peminjaman`:
     - `surat_permohonan`: **wajib**, format `.pdf`, `.jpg`, `.jpeg`, `.png`, maksimal **5 MB**.
     - `surat_izin`: **opsional**, format `.pdf`, `.jpg`, `.jpeg`, `.png`, maksimal **5 MB** (batas total request Flask `MAX_CONTENT_LENGTH` = 12 MB).
   - Validasi backend: menolak tanggal/jam lampau, menolak ruangan terkunci (`409`), menolak durasi > 4 jam atau di luar 07.00–18.00, serta menolak jadwal bentrok (`409`).
   - Kode booking dibuat otomatis berformat `PJM-YYMM-XXXX` dan file disimpan di folder `uploads/` (nama `<KODE>_surat_permohonan.<ext>` / `<KODE>_surat_izin.<ext>`).
4. **Riwayat Peminjaman (`riwayat.html`)**
   - Tab filter (`Semua`, `Menunggu Verifikasi`, `Disetujui`, `Ditolak`) dan pencarian teks.
   - Modal detail menampilkan informasi jadwal, catatan admin, pratinjau/unduh lampiran surat via `GET /api/peminjaman/{kode}/surat/{permohonan|izin}` (dikirim sebagai blob binary), pembatalan pengajuan berstatus `menunggu` (`DELETE /api/peminjaman/{kode}`), **Ajukan Ulang** untuk pengajuan ditolak, dan **Cetak / Simpan PDF Bukti Peminjaman** (`window.print()`) untuk status disetujui/selesai.
5. **Profil Mahasiswa (`profil.html`)**
   - Menampilkan statistik pengajuan pribadi serta pembaruan `prodi` dan `wa` via `PATCH /api/me`.

### 3.3 Alur Admin Sarpras
1. **Dashboard Admin (`dashboard.html`)**
   - Mengambil data dari `GET /api/dashboard` dan `GET /api/peminjaman?status=menunggu`:
     - 4 kartu KPI (*Total Pengajuan*, *Menunggu Verifikasi*, *Ruangan Terpakai Hari Ini*, *Okupansi D1 Lt. 3*).
     - Tabel 5 antrean terbaru dengan tautan **Review** langsung ke `verifikasi.html?kode=...`.
     - Peta status ringkas 30 ruangan dan grafik batang peminjaman disetujui per ruangan (`D1.301`–`D1.330`).
   - *Sidebar badge* jumlah antrean menunggu.
2. **Verifikasi Peminjaman (`verifikasi.html`)**
   - Daftar pengajuan dalam tab `Menunggu`, `Disetujui`, dan `Ditolak` (`GET /api/peminjaman`).
   - Deteksi konflik jadwal otomatis terhadap ruangan terkunci maupun jadwal lain yang sudah disetujui (`bentrok`).
   - Pratinjau dokumen lampiran mahasiswa langsung di modal.
   - Keputusan via `PATCH /api/peminjaman/{kode}`: menyetujui (diblokir jika bentrok/ruang dikunci) atau menolak (**wajib mengisi catatan admin**).
3. **Manajemen Ruangan (`ruangan.html`)**
   - Daftar 30 ruangan (`D1.301`–`D1.330`), proteksi 3 ruangan terkunci permanen (`302` Ruang Dosen 2, `303` Ruang Dosen, `324` Ruang Operator Lab Komputer), toggle kunci sementara dengan alasan/keterangan (`PATCH /api/ruangan/{nomor}`), serta ekspor daftar ke CSV.
4. **Jadwal Rutin & Blokir (`blokir.html`)**
   - Melihat, menambah (`POST /api/blok`), dan menghapus (`DELETE /api/blok/{id}`) jadwal kuliah/praktikum rutin mingguan (`hari` 0–6) dan blokir tanggal khusus (`tanggal` `YYYY-MM-DD`), lengkap dengan cek bentrok di backend.
5. **Rekapitulasi Laporan (`laporan.html`)**
   - Filter berdasarkan rentang tanggal (`dari`, `sampai`), ruangan, status, dan kata kunci pencarian (`GET /api/laporan`).
   - 5 kartu ringkasan KPI dinamis (total pengajuan, disetujui, ditolak, menunggu, total jam disetujui).
   - Cetak / Export PDF (`window.print()`) dan Export Excel (`.csv` dengan BOM UTF-8).

### 3.4 Alur Data, Mode Demo, & Fallback Dummy
- **Penyimpanan Data (`backend/app.py`):**
  - SQLite (`backend/data.db` atau env `AMBASIM_DB_PATH`) berisi 4 tabel: `users`, `ruangan` (30 baris), `blok` (jadwal rutin & tanggal khusus), dan `peminjaman` (25 data awal beserta 25 sampel file PDF di `backend/uploads/`).
  - `init_db()` berjalan otomatis saat aplikasi dimulai jika database masih kosong.
- **Mode Demo Tanggal (`MODE_DEMO`):**
  - Default `AMBASIM_DEMO=1` mengunci tanggal aktif server ke **Rabu, 18 November 2026 pukul 10:24 WIB** (`GET /api/meta`) agar selaras dengan 25 data peminjaman dan jadwal kuliah rutin bawaan. Set `AMBASIM_DEMO=0` untuk memakai waktu sistem nyata.
- **Fallback Data Dummy (`js/dummy.js` + `js/api.js`):**
  - Jika backend tidak tersedia/terjadi kendala darurat saat presentasi, ubah `PAKAI_BACKEND: false` di `js/api.js`. Seluruh API client beralih ke objek `dummy` yang memakai data contoh (`DUMMY_META`, `DUMMY_ROOMS`, `DUMMY_EVENTS`, `DUMMY_RIWAYAT`, `DUMMY_ANTREAN`, `DUMMY_LAPORAN`, `DUMMY_PER_ROOM`) dan menyimpan perubahan pengajuan sementara di `localStorage` (catatan: pratinjau file surat binary tetap memerlukan backend aktif).

---

## 4. Skenario Alur Demo Utama untuk Presentasi UAS

Durasi ideal: **5–7 menit** menggunakan data bawaan (`AMBASIM_DEMO=1`).

1. **Persiapan Pra-Demo (2 menit sebelum maju):**
   - Buka link publik frontend/aplikasi agar server backend (jika berada di *free tier* yang tidur) langsung aktif (*warm-up*).
   - Pastikan login awal berada pada tab Mahasiswa (`2208107010042` / `password12`).
2. **Skenario 1 — Alur Mahasiswa Mengajukan Ruangan (2–3 menit):**
   - Masuk sebagai **Rizky Pratama** (`2208107010042` atau klik **Masuk dengan SSO Kampus**).
   - Di **Beranda**, tunjukkan peta 30 ruangan hari ini (`D1.301`–`D1.330`) dan gunakan **Cek Ketersediaan** (mis. tanggal `2026-11-18`, jam `13:00`–`15:00`).
   - Di **Kalender & Jadwal Ruangan**, tunjukkan indikator kepadatan kalender, toggle tampilan **Matriks** & **Kartu**, lalu pilih slot hijau kosong (mis. `D1.314` pukul `13:00–15:00`) dan klik **Lanjut Pemesanan →**.
   - Di **Formulir Pengajuan**, tunjukkan data pemohon yang terkunci dari token, isi organisasi/kegiatan/peserta, unggah sampel file PDF/JPG (`≤ 5 MB`), centang persetujuan, lalu klik **Ajukan Peminjaman**.
   - Di **Riwayat Peminjaman**, tunjukkan pengajuan baru berstatus **Menunggu Verifikasi**, buka **Detail** dan klik **Pratinjau Surat Permohonan**. Lalu klik **Keluar**.
3. **Skenario 2 — Alur Admin Memverifikasi & Mengelola Ruangan (2–3 menit):**
   - Masuk pada tab **Admin** (`dewi.lestari` / `password12` atau lewat **SSO Kampus**).
   - Di **Dashboard**, tunjukkan 4 KPI *real-time*, antrean terbaru, peta ruangan, dan grafik 30 ruangan.
   - Klik **Review** pada pengajuan terbaru menuju **Verifikasi Peminjaman**: tunjukkan pengecekan bentrok otomatis, buka **Pratinjau Surat Permohonan**, isi catatan admin (mis. `"Kunci diambil di pos satpam D1"`), lalu klik **Setujui Peminjaman**.
   - Buka **Kelola Ruangan D1 Lt. 3** untuk menunjukkan ruang terkunci permanen (`302`, `303`, `324`) dan uji kunci sementara ruangan lain.
   - Buka **Jadwal Rutin / Blokir** dan **Rekapitulasi Laporan**, lalu tunjukkan filter periode/status serta fitur **Export Excel (.csv)** / **Export PDF**.
4. **Skenario 3 — Bukti Persetujuan di Sisi Mahasiswa (30 detik):**
   - Masuk kembali sebagai **Rizky Pratama**, buka **Riwayat Peminjaman**, tunjukkan status pengajuan tadi sudah berubah menjadi **Disetujui**, lalu klik **Bukti** untuk menampilkan lembar bukti peminjaman siap cetak.

---

## 5. Ruang Lingkup & Batasan / Catatan Hosting Gratis

### Dalam Ruang Lingkup
- Manajemen 30 ruangan tetap (`D1.301`–`D1.330`) di Gedung D1 Lantai 3 FMIPA.
- Autentikasi token stateless (`itsdangerous`), pemisahan peran Mahasiswa & Admin, upload & pratinjau surat (`.pdf`, `.jpg`, `.jpeg`, `.png` ≤ 5 MB), deteksi bentrok jadwal, blokir rutin/khusus, dan ekspor laporan CSV/cetak PDF.

### Di Luar Ruang Lingkup
- Integrasi SSO universitas nyata, pengiriman notifikasi WhatsApp/Email otomatis, manajemen user/CRUD akun lewat UI, dan penyimpanan objek cloud eksternal (S3/GCS).

### Batasan & Risiko Hosting Gratis (Wajib Diperhatikan Saat Demo)
1. **Pilihan Platform Tanpa Kartu Kredit (Disarankan: PythonAnywhere):**
   - **PythonAnywhere (Beginner Free)** tidak meminta kartu kredit, menyimpan SQLite (`backend/data.db`) dan lampiran (`backend/uploads/`) secara **persisten** (512 MB), tidak mengalami *sleep* setiap 15 menit, dan menyajikan API + frontend dari 1 URL (`https://<username>.pythonanywhere.com`) lewat `backend/wsgi.py`.
   - Sebagai cadangan tanpa backend sama sekali, **GitHub Pages** (`main` / `root`, sudah dilengkapi `.nojekyll`) juga bebas kartu kredit dengan mengubah `PAKAI_BACKEND: false` di `js/api.js`.
2. **Penyimpanan Sementara pada PaaS Container (jika memakai Render Free Tier):**
   - Jika memilih PaaS berbasis container ephemeral seperti Render Free Tier, file SQLite (`data.db`) dan unggahan surat (`backend/uploads/`) akan tereset kembali ke kondisi *seed* awal (11 user, 30 ruangan, 25 booking, 25 PDF contoh) saat container *restart* atau *redeploy*.
   - **Mitigasi:** Lakukan pengajuan & verifikasi secara *live* saat demo (siapkan 1 file PDF kecil di laptop untuk diunggah saat demo).
3. **Cold Start pada PaaS Container (~30–50 detik):**
   - Pada platform yang menidurkan layanan gratis setelah ~15 menit tidak ada trafik (seperti Render), request pertama butuh ~30–50 detik. Frontend sudah memanggil `GET /api/meta` otomatis saat halaman `index.html` dibuka untuk *warm-up*, serta menampilkan petunjuk tunggu bila login memakan waktu >3 detik.
4. **Konfigurasi Worker Gunicorn untuk SQLite:**
   - Untuk deployment Gunicorn (`render.yaml` / `Procfile`), backend dikonfigurasi `--workers 1 --threads 4` dan `timeout=30.0` agar tidak terjadi konflik *database lock* SQLite antar-proses.
5. **Sinkronisasi Tanggal Demo (`AMBASIM_DEMO=1`):**
   - Jangan ubah `AMBASIM_DEMO` menjadi `0` untuk demo UAS karena seluruh jadwal & 25 data contoh disusun di sekitar `2026-11-18`. Jika memakai tanggal sistem nyata setelah November 2026, sebagian besar data awal akan otomatis dianggap telah selesai/lampau.
6. **Rencana Darurat Offline/Gangguan Internet:**
   - Jika koneksi internet ruangan bermasalah saat demo, aplikasi tetap dapat didemokan secara lokal (`python backend/app.py`) atau dalam mode statis murni dengan mengubah `PAKAI_BACKEND: false` di `js/api.js`.
