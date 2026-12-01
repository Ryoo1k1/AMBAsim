# Backend — SIM Peminjaman Ruangan FMIPA

Flask + SQLite. Satu-satunya dependensi: `flask`. Database dibuat otomatis (`data.db`) lengkap dengan data contoh saat pertama dijalankan.

## Menjalankan
Butuh **Python 3.9+** (cek: `python --version`).

```bash
cd backend
pip install -r requirements.txt
python app.py
```
Lalu buka **http://localhost:8000** — frontend ikut disajikan oleh backend, jadi tidak perlu Live Server.
(Di Mac/Linux kalau `python` tidak dikenali, pakai `python3` dan `pip3`.)

## Akun contoh (kata sandi semuanya `password12`)
| Tab | Username | Keterangan |
|---|---|---|
| Mahasiswa | `2208107010042` (atau `rizky@mhs.fmipa.ac.id`) | Rizky Pratama, punya 6 riwayat |
| Admin | `dewi.lestari` | Staf Sarpras, bisa verifikasi |
| Admin | `hendra.s` | Admin kedua |

Mahasiswa lain: Nabila `2108108010021`, M. Fadhil `2308104010007`, Siti `2208105010033`, dst. (lihat `app.py`).

## Yang perlu diketahui
- **Reset data**: hentikan server, hapus `backend/data.db` dan isi `backend/uploads/`, jalankan lagi.
- **Tanggal demo**: `MODE_DEMO = True` mengunci "hari ini" ke 18 Nov 2026 pukul 10.00 supaya sama dengan mockup. Ubah ke `False` di `app.py` untuk memakai tanggal asli.
- **Aturan yang dicek backend**: jadwal tidak boleh bentrok (kuliah rutin, blokir, pengajuan lain), maks. 4 jam, jam 07.00–18.00, surat permohonan wajib (PDF/JPG ≤ 5 MB), ruangan terkunci permanen tidak bisa dibuka, menolak wajib pakai catatan.
- **Login** memakai token bertanda tangan (berlaku 8 jam). Ganti kunci rahasia lewat variabel lingkungan `SECRET_KEY` bila dipakai sungguhan.
- Kata sandi disimpan ter-hash. Ini cukup untuk tugas/demo, belum untuk produksi (belum ada HTTPS, rate limit, dll).
- Frontend dari alamat lain (mis. Live Server di `:5500`) tetap bisa memanggil backend karena CORS sudah aktif.
- Bentuk JSON semua endpoint ada di `../API.md`.
