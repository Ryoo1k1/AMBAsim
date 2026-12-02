# Backend — SIM Peminjaman Ruangan FMIPA

Flask + SQLite. Satu-satunya dependensi eksternal: `flask>=3.0`. Database (`data.db`) dan sampel surat PDF di `uploads/` dibuat otomatis saat pertama dijalankan.

## Menjalankan
Butuh **Python 3.9+** (cek: `python --version`).

```bash
cd backend
pip install -r requirements.txt
python app.py
```

Lalu buka **http://127.0.0.1:8000** (atau **http://localhost:8000**) — frontend ikut disajikan oleh backend, jadi cukup satu perintah.
*(Di macOS/Linux kalau `python` tidak dikenali, pakai `python3` dan `pip3`.)*

## Akun contoh (kata sandi semuanya `password12`)
| Tab | Username | Keterangan |
|---|---|---|
| Mahasiswa | `2208107010042` (atau `rizky@mhs.fmipa.ac.id`) | Rizky Pratama, S1 Informatika |
| Mahasiswa | `2108108010021` (atau `nabila@mhs.fmipa.ac.id`) | Nabila Putri, S1 Matematika |
| Admin | `dewi.lestari` | Staf Sarpras FMIPA |
| Admin | `hendra.s` | Staf Sarpras FMIPA |

Mahasiswa lain: M. Fadhil `2308104010007`, Siti Aisyah `2208105010033`, Andi Saputra `2108106010014`, Dina Maharani `2208109010005`, Yoga Pratama `2208107010011`, Fajar Ramadhan `2208107010020`, Laila Husna `2308104010019`.

## Yang perlu diketahui
- **Reset data**: hentikan server, hapus `backend/data.db` dan isi `backend/uploads/` (kecuali `.gitkeep`), jalankan lagi.
- **Tanggal demo**: `MODE_DEMO = True` (`AMBASIM_DEMO=1`, default) mengunci "hari ini" ke 18 Nov 2026 pukul 10.24 WIB agar selaras dengan mockup dan seed data. Set `AMBASIM_DEMO=0` untuk menggunakan tanggal & jam sistem asli.
- **Aturan yang divalidasi backend**: jadwal tidak boleh bentrok (kuliah rutin, blokir tanggal, atau pengajuan aktif), tanggal/jam tidak boleh di masa lalu, durasi maks. 4 jam, jam layanan 07.00–18.00, surat permohonan wajib (PDF/JPG/PNG ≤ 5 MB), ruangan terkunci permanen tidak bisa dibuka, menolak pengajuan wajib menyertakan catatan admin.
- **Autentikasi**: token bertanda tangan (`itsdangerous`, berlaku 8 jam). Ganti `SECRET_KEY` via environment variable jika dipakai di lingkungan nyata.
- **CORS**: aktif untuk semua origin agar frontend dari port lain (mis. Live Server `:5500`) tetap bisa terhubung.
- Kontrak JSON seluruh endpoint ada di `../API.md`.
