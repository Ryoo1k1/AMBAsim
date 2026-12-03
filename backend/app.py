"""Backend SIM Peminjaman Ruangan FMIPA — Flask + SQLite.
Jalankan:  python app.py   lalu buka http://127.0.0.1:8000
Endpoint & bentuk JSON: lihat ../API.md"""
import calendar
import datetime as dt
import os
import re
import sqlite3
from functools import wraps

from flask import Flask, g, jsonify, request, send_from_directory
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
DB = os.environ.get('AMBASIM_DB_PATH') or os.path.join(BASE, 'data.db')
UPLOADS = os.environ.get('AMBASIM_UPLOAD_DIR') or os.path.join(BASE, 'uploads')
os.makedirs(os.path.dirname(os.path.abspath(DB)), exist_ok=True)
os.makedirs(UPLOADS, exist_ok=True)

SECRET = os.environ.get('SECRET_KEY', 'ganti-ini-kalau-dipakai-sungguhan')
CORS_ORIGINS = os.environ.get('CORS_ORIGINS', '*').strip()
ALLOWED_ORIGINS = [o.strip().rstrip('/') for o in CORS_ORIGINS.split(',') if o.strip()] if CORS_ORIGINS != '*' else ['*']
# AMBASIM_DEMO=1 (default): kunci "hari ini" ke Selasa, 18 Nov 2026 pukul 10:24 WIB agar selaras dengan mockup & seed data.
# Set AMBASIM_DEMO=0 (atau ubah MODE_DEMO = False) untuk menggunakan tanggal dan jam sistem sebenarnya.
MODE_DEMO = os.environ.get('AMBASIM_DEMO', '1') != '0'
hari_ini = lambda: dt.date(2026, 11, 18) if MODE_DEMO else dt.date.today()
jam_ini = lambda: 10 if MODE_DEMO else min(max(dt.datetime.now().hour, 7), 17)
waktu_label = lambda: '10:24' if MODE_DEMO else dt.datetime.now().strftime('%H:%M')

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 12 * 1024 * 1024
signer = URLSafeTimedSerializer(SECRET)

# ---------------- database ----------------
def db():
    if 'db' not in g:
        g.db = sqlite3.connect(DB, timeout=30.0)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def _close(_):
    d = g.pop('db', None)
    if d:
        d.close()


def q(sql, *a):
    return db().execute(sql, a).fetchall()


def q1(sql, *a):
    return db().execute(sql, a).fetchone()


def run(sql, *a):
    c = db().execute(sql, a)
    db().commit()
    return c


SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY,
  username TEXT UNIQUE,
  email TEXT UNIQUE,
  nama TEXT,
  role TEXT,
  prodi TEXT,
  wa TEXT,
  pw TEXT
);
CREATE TABLE IF NOT EXISTS ruangan(
  nomor INTEGER PRIMARY KEY,
  nama TEXT,
  kategori TEXT,
  label TEXT,
  dapat_dipinjam INTEGER,
  permanen INTEGER,
  keterangan TEXT,
  ket_lama TEXT
);
CREATE TABLE IF NOT EXISTS blok(
  id INTEGER PRIMARY KEY,
  ruang INTEGER,
  hari INTEGER,
  tanggal TEXT,
  mulai INTEGER,
  selesai INTEGER,
  teks TEXT
);
CREATE TABLE IF NOT EXISTS peminjaman(
  id INTEGER PRIMARY KEY,
  kode TEXT UNIQUE,
  user_id INTEGER,
  ruang INTEGER,
  tanggal TEXT,
  mulai INTEGER,
  selesai INTEGER,
  prodi TEXT,
  wa TEXT,
  organisasi TEXT,
  kegiatan TEXT,
  peserta INTEGER,
  dosen TEXT,
  status TEXT,
  catatan_admin TEXT,
  verifikator_id INTEGER,
  dibuat TEXT,
  surat_permohonan TEXT,
  surat_izin TEXT
);
"""


def _pdf_escape(text):
    clean = str(text or '').encode('latin-1', 'replace').decode('latin-1')
    return clean.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')


def _make_sample_pdf(path, lines):
    """Buat file PDF 1.4 valid secara mandiri tanpa pustaka eksternal."""
    if os.path.exists(path):
        return
    ops = ['BT', '/F1 15 Tf', '56 760 Td', f'({_pdf_escape(lines[0])}) Tj', '/F1 10 Tf', '0 -22 Td']
    for line in lines[1:]:
        ops.append(f'({_pdf_escape(line)}) Tj')
        ops.append('0 -17 Td')
    ops.append('ET')
    stream = '\n'.join(ops).encode('latin-1')

    objs = [
        b'1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
        b'2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
        b'3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
        b'4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
        b'5 0 obj\n<< /Length %d >>\nstream\n%s\nendstream\nendobj\n' % (len(stream), stream),
    ]
    out = bytearray(b'%PDF-1.4\n')
    offsets = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f'xref\n0 {len(offsets)}\n0000000000 65535 f \n'.encode('ascii'))
    for off in offsets[1:]:
        out.extend(f'{off:010d} 00000 n \n'.encode('ascii'))
    out.extend(f'trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n'.encode('ascii'))
    with open(path, 'wb') as fh:
        fh.write(out)


def init_db():
    c = sqlite3.connect(DB, timeout=30.0)
    c.executescript(SCHEMA)
    if c.execute('SELECT COUNT(*) FROM users').fetchone()[0]:
        c.close()
        return

    pw = generate_password_hash('password12', method='pbkdf2:sha256')
    mhs = [
        ('2208107010042', 'Rizky Pratama', 'S1 Informatika', '0812-3456-7890'),
        ('2108108010021', 'Nabila Putri', 'S1 Matematika', '0813-1111-2222'),
        ('2308104010007', 'M. Fadhil', 'S1 Statistika', '0857-2222-3333'),
        ('2208105010033', 'Siti Aisyah', 'S1 Biologi', '0821-4444-5555'),
        ('2108106010014', 'Andi Saputra', 'S1 Biologi', '0812-9999-0000'),
        ('2208109010005', 'Dina Maharani', 'S1 Kimia', '0852-1212-3434'),
        ('2208107010011', 'Yoga Pratama', 'S1 Informatika', '0813-5656-7878'),
        ('2208107010020', 'Fajar Ramadhan', 'S1 Informatika', '0812-7777-1010'),
        ('2308104010019', 'Laila Husna', 'S1 Statistika', '0812-8888-2020'),
    ]
    for nim, nama, prodi, wa in mhs:
        email_user = nama.split()[0].lower().strip('.')
        c.execute(
            'INSERT INTO users(username,email,nama,role,prodi,wa,pw) VALUES(?,?,?,?,?,?,?)',
            (nim, f'{email_user}@mhs.fmipa.ac.id', nama, 'mahasiswa', prodi, wa, pw),
        )
    for un, nama in [('dewi.lestari', 'Dewi Lestari'), ('hendra.s', 'Hendra S.')]:
        c.execute(
            'INSERT INTO users(username,email,nama,role,prodi,wa,pw) VALUES(?,?,?,?,?,?,?)',
            (un, f'{un}@fmipa.ac.id', nama, 'admin', 'Staf Sarpras FMIPA', '0811-2233-4455', pw),
        )

    for n in range(301, 331):
        nama, kat, lbl, ok, perm, ket = 'Ruang Kelas Reguler', 'Ruang Kelas', 'Kelas', 1, 0, '—'
        if n in (302, 303, 324):
            ok, perm, ket = 0, 1, 'Terkunci permanen (non-peminjaman)'
        if n == 302:
            nama, kat, lbl = 'Ruang Dosen 2', 'Ruang Dosen', 'Dosen 2'
        if n == 303:
            nama, kat, lbl = 'Ruang Dosen', 'Ruang Dosen', 'Dosen'
        if n == 304:
            nama, kat, lbl, ket = 'Ruang Rapat', 'Ruang Rapat', 'Rapat', 'Khusus agenda rapat / organisasi'
        if n == 318:
            ok, ket, lbl = 0, 'Dikunci sementara · Perbaikan AC s.d. 20 Nov', 'Perbaikan'
        if n in (322, 323):
            nama, kat, lbl = f'Ruang Lab Komputer {n - 321}', 'Ruang Lab Komputer', f'Lab Kom {n - 321}'
        if n == 324:
            nama, kat, lbl = 'Ruang Operator Lab Komputer', 'Ruang Operator', 'Operator Lab'
        c.execute('INSERT INTO ruangan VALUES(?,?,?,?,?,?,?,?)', (n, nama, kat, lbl, ok, perm, ket, 'Khusus agenda rapat / organisasi' if n == 304 else '—'))

    # Kuliah & praktikum rutin mingguan (hari: 0=Senin .. 6=Minggu; 18 Nov 2026 adalah Rabu / weekday=2)
    rutin = [
        # Senin
        (301, 0, 8, 10, 'Kuliah · Aljabar Linear'),
        (305, 0, 10, 12, 'Kuliah · Mekanika'),
        (322, 0, 13, 16, 'Praktikum · Basis Data'),
        (323, 0, 8, 11, 'Praktikum · Komputasi Numerik'),
        # Selasa
        (301, 1, 10, 12, 'Kuliah · Matematika Diskrit'),
        (310, 1, 8, 10, 'Kuliah · Kimia Dasar'),
        (322, 1, 13, 16, 'Praktikum · Pemrograman Web'),
        # Rabu (hari yang sama dengan 18 Nov 2026 — selaras dengan Figma node 2-824)
        (301, 2, 7, 10, 'Kuliah · Kalkulus I'),
        (305, 2, 8, 10, 'Kuliah · Fisika Dasar'),
        (306, 2, 10, 12, 'Kuliah · Statistika'),
        (315, 2, 15, 17, 'Kuliah · Biologi Sel'),
        (322, 2, 8, 12, 'Praktikum · Algoritma & Pemrograman'),
        # Kamis
        (306, 3, 8, 11, 'Kuliah · Probabilitas'),
        (314, 3, 13, 15, 'Kuliah · Mikrobiologi'),
        (323, 3, 13, 16, 'Praktikum · Jaringan Komputer'),
        # Jumat
        (301, 4, 8, 10, 'Kuliah · Metode Numerik'),
        (315, 4, 9, 11, 'Seminar · Riset Biologi'),
        (322, 4, 14, 16, 'Praktikum · Kecerdasan Buatan'),
    ]
    for r, hari, m, s, t in rutin:
        c.execute('INSERT INTO blok(ruang,hari,mulai,selesai,teks) VALUES(?,?,?,?,?)', (r, hari, m, s, t))

    c.execute('INSERT INTO blok(ruang,tanggal,mulai,selesai,teks) VALUES(312,"2026-11-18",9,11,"Ujian · Kimia Organik")')

    uid = lambda un: c.execute('SELECT id FROM users WHERE username=?', (un,)).fetchone()[0]
    now = dt.datetime.now()

    seed_bookings = [
        # Menunggu verifikasi (antrean aktif)
        ('PJM-2611-0193', '2208107010042', 315, '2026-11-18', 13, 15, 'HIMATIF', 'Seminar Karier: Jalan Menjadi Software Engineer', 45, 'Dr. Budi Santoso, M.Kom', 'menunggu', 10, None, None),
        ('PJM-2611-0190', '2108108010021', 308, '2026-11-18', 13, 16, 'HIMATIKA', 'Rapat Kerja HIMATIKA', 30, 'Dr. Ratna Dewi, M.Si', 'menunggu', 42, None, None),
        ('PJM-2611-0188', '2308104010007', 323, '2026-11-19', 8, 10, 'HIMASTAT', 'Pelatihan R untuk Statistik', 25, 'Ahmad Fauzi, M.Stat', 'menunggu', 60, None, None),
        ('PJM-2611-0185', '2208105010033', 304, '2026-11-20', 10, 12, 'Panitia PKKMB', 'Rapat Koordinasi PKKMB', 15, 'Dr. Irwan Hakim, M.Si', 'menunggu', 120, None, None),
        ('PJM-2611-0181', '2108106010014', 326, '2026-11-21', 14, 17, 'HIMABIO', 'Lomba Cerdas Cermat Biologi', 60, 'Prof. Sri Wahyuni, Ph.D', 'menunggu', 180, None, None),
        ('PJM-2611-0179', '2208109010005', 311, '2026-11-21', 9, 11, 'HIMAKI', 'Diskusi Kimia Hijau', 20, 'Dr. Agus Salim, M.Si', 'menunggu', 240, None, None),
        ('PJM-2611-0175', '2208107010011', 320, '2026-11-22', 8, 12, 'BEM FMIPA', 'Yoga & Kesehatan Mental', 40, 'Dr. Maya Putri, M.Psi', 'menunggu', 300, None, None),
        # Disetujui & Selesai
        ('PJM-2611-0182', '2208107010020', 304, '2026-11-18', 13, 15, 'BEM FMIPA', 'Rapat BEM FMIPA', 12, 'Dr. Irwan Hakim, M.Si', 'disetujui', 1500, 'Gunakan proyektor HDMI di meja rapat.', 'dewi.lestari'),
        ('PJM-2611-0176', '2308104010019', 323, '2026-11-18', 13, 15, 'HIMASTAT', 'Pelatihan Python', 28, 'Ahmad Fauzi, M.Stat', 'disetujui', 1700, None, 'dewi.lestari'),
        ('PJM-2611-0170', '2208107010011', 304, '2026-11-19', 10, 12, 'HIMATIF', 'Rapat Koordinasi Hackathon', 16, 'Dr. Budi Santoso, M.Kom', 'disetujui', 2200, None, 'hendra.s'),
        ('PJM-2611-0168', '2108108010021', 309, '2026-11-19', 14, 16, 'HIMATIKA', 'Klinik Olimpiade Matematika', 35, 'Dr. Ratna Dewi, M.Si', 'disetujui', 2500, None, 'dewi.lestari'),
        ('PJM-2611-0164', '2108108010021', 322, '2026-11-17', 8, 10, 'HIMATIKA', 'Pelatihan LaTeX', 22, 'Dr. Ratna Dewi, M.Si', 'disetujui', 3000, None, 'dewi.lestari'),
        ('PJM-2611-0158', '2208109010005', 304, '2026-11-24', 10, 12, 'HIMAKI', 'Evaluasi Tengah Periode HIMAKI', 18, 'Dr. Agus Salim, M.Si', 'disetujui', 3800, None, 'hendra.s'),
        ('PJM-2611-0152', '2208107010042', 304, '2026-11-21', 15, 17, 'HIMATIF', 'Rapat Pleno HIMATIF', 15, 'Dr. Budi Santoso, M.Kom', 'disetujui', 4300, 'Kunci ruangan diambil di pos satpam Gedung D1.', 'dewi.lestari'),
        ('PJM-2611-0141', '2108106010014', 320, '2026-11-14', 10, 12, 'HIMABIO', 'Diskusi Ilmiah', 18, 'Prof. Sri Wahyuni, Ph.D', 'disetujui', 6000, None, 'dewi.lestari'),
        ('PJM-2611-0133', '2208107010020', 323, '2026-11-13', 13, 16, 'BEM FMIPA', 'Workshop Desain Grafis', 32, 'Dr. Irwan Hakim, M.Si', 'disetujui', 7200, None, 'hendra.s'),
        ('PJM-2611-0125', '2308104010019', 304, '2026-11-11', 15, 17, 'HIMASTAT', 'Rapat Divisi Data Science', 14, 'Ahmad Fauzi, M.Stat', 'disetujui', 8100, None, 'dewi.lestari'),
        ('PJM-2611-0119', '2208107010042', 322, '2026-11-15', 8, 12, 'HIMATIF', 'Workshop Git & GitHub', 30, 'Dr. Budi Santoso, M.Kom', 'disetujui', 8600, None, 'dewi.lestari'),
        ('PJM-2611-0098', '2208105010033', 315, '2026-11-10', 10, 12, 'HIMABIO', 'Sosialisasi KKN Tematik', 45, 'Prof. Sri Wahyuni, Ph.D', 'disetujui', 10000, None, 'hendra.s'),
        ('PJM-2611-0087', '2208107010042', 312, '2026-11-12', 9, 11, 'HIMATIF', 'Latihan Debat Ilmiah', 20, 'Dr. Budi Santoso, M.Kom', 'ditolak', 11500, 'Ruang 312 dipakai Ujian Tengah Semester Kimia Organik pada jam tersebut. Silakan pilih ruang lain, misalnya D1.314 atau D1.316 yang masih kosong.', 'dewi.lestari'),
        ('PJM-2611-0071', '2208109010005', 314, '2026-11-09', 13, 15, 'HIMAKI', 'Seminar Keselamatan Lab', 35, 'Dr. Agus Salim, M.Si', 'disetujui', 13500, None, 'dewi.lestari'),
        ('PJM-2611-0052', '2208105010033', 308, '2026-11-07', 13, 16, 'Panitia PKKMB', 'Rapat Koordinasi', 15, 'Dr. Irwan Hakim, M.Si', 'disetujui', 16000, None, 'hendra.s'),
        ('PJM-2611-0038', '2208107010011', 322, '2026-11-05', 9, 12, 'HIMATIF', 'Latihan Competitive Programming', 28, 'Dr. Budi Santoso, M.Kom', 'disetujui', 19000, None, 'dewi.lestari'),
        ('PJM-2610-0241', '2208107010042', 304, '2026-10-30', 13, 14, 'HIMATIF', 'Nonton Bareng Final Lomba', 40, 'Dr. Budi Santoso, M.Kom', 'ditolak', 43200, 'Ruang 304 khusus agenda rapat/organisasi. Untuk nonton bareng, ajukan ruang kelas reguler dengan surat izin kegiatan dari Wakil Dekan III.', 'dewi.lestari'),
        ('PJM-2610-0198', '2208107010042', 320, '2026-10-20', 10, 12, 'HIMATIF', 'Asistensi Struktur Data', 25, 'Dr. Budi Santoso, M.Kom', 'disetujui', 57600, None, 'dewi.lestari'),
    ]

    for k, nim, r, t, m, s, org, keg, p, dosen, st, ago, cat, ver in seed_bookings:
        u = c.execute('SELECT nama,prodi,wa FROM users WHERE username=?', (nim,)).fetchone()
        fn_perm = f'{k}_surat_permohonan.pdf'
        _make_sample_pdf(
            os.path.join(UPLOADS, fn_perm),
            [
                'SURAT PERMOHONAN PEMINJAMAN RUANGAN',
                'Fakultas Matematika dan Ilmu Pengetahuan Alam - Gedung D1 Lantai 3',
                '-------------------------------------------------------------------',
                f'Kode Pengajuan : {k}',
                f'Pemohon        : {u[0]} ({nim})',
                f'Program Studi  : {u[1]}',
                f'Organisasi     : {org}',
                f'Nama Kegiatan  : {keg}',
                f'Ruangan        : D1.{r}',
                f'Tanggal        : {t}',
                f'Waktu          : {m:02d}:00 - {s:02d}:00 WIB',
                f'Jumlah Peserta : {p} orang',
                f'Dosen Pembina  : {dosen}',
                '-------------------------------------------------------------------',
                'Dokumen contoh tergenerate otomatis untuk verifikasi sistem.',
            ],
        )
        c.execute(
            'INSERT INTO peminjaman(kode,user_id,ruang,tanggal,mulai,selesai,prodi,wa,organisasi,kegiatan,peserta,dosen,status,catatan_admin,verifikator_id,dibuat,surat_permohonan) '
            'VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            (
                k,
                uid(nim),
                r,
                t,
                m,
                s,
                u[1],
                u[2],
                org,
                keg,
                p,
                dosen,
                st,
                cat,
                uid(ver) if ver else None,
                (now - dt.timedelta(minutes=ago)).isoformat(),
                fn_perm,
            ),
        )
    c.commit()
    c.close()


# ---------------- util ----------------
def err(m, c=400):
    return jsonify(message=m), c


jam = lambda m, s: f'{m:02d}:00-{s:02d}:00'


def rel(iso):
    m = max(0, int((dt.datetime.now() - dt.datetime.fromisoformat(iso)).total_seconds() // 60))
    return 'baru saja' if m < 1 else f'{m} mnt lalu' if m < 60 else f'{m // 60} jam lalu' if m < 1440 else f'{m // 1440} hari lalu'


def status_tampil(p):
    return 'selesai' if p['status'] == 'disetujui' and p['tanggal'] < hari_ini().isoformat() else p['status']


def valid_tgl(t):
    try:
        return dt.date.fromisoformat(t).isoformat()
    except Exception:
        return None


def bentrok(ruang, tgl, m, s, kecuali=None, hanya_disetujui=False):
    """Kembalikan nama kegiatan yang bentrok, atau None kalau slot masih kosong."""
    wd = dt.date.fromisoformat(tgl).weekday()
    for b in q('SELECT mulai,selesai,teks FROM blok WHERE ruang=? AND (tanggal=? OR (tanggal IS NULL AND hari=?))', ruang, tgl, wd):
        if m < b['selesai'] and b['mulai'] < s:
            return b['teks']
    st = "('disetujui')" if hanya_disetujui else "('menunggu','disetujui')"
    for p in q(f'SELECT mulai,selesai,kegiatan FROM peminjaman WHERE ruang=? AND tanggal=? AND status IN {st} AND id IS NOT ?', ruang, tgl, kecuali):
        if m < p['selesai'] and p['mulai'] < s:
            return p['kegiatan']
    return None


def auth(role=None):
    def deco(f):
        @wraps(f)
        def w(*a, **k):
            hdr = request.headers.get('Authorization', '')
            tok = hdr[7:] if hdr.startswith('Bearer ') else ''
            try:
                uid = signer.loads(tok, max_age=8 * 3600)
            except (BadSignature, SignatureExpired):
                return err('Sesi habis. Silakan masuk lagi.', 401)
            g.user = q1('SELECT * FROM users WHERE id=?', uid)
            if not g.user:
                return err('Sesi tidak valid. Silakan masuk lagi.', 401)
            if role and g.user['role'] != role:
                return err('Akses ditolak untuk akun ini.', 403)
            return f(*a, **k)

        return w

    return deco


@app.before_request
def _preflight():
    if request.method == 'OPTIONS':
        return '', 204


@app.after_request
def _cors(r):
    if ALLOWED_ORIGINS == ['*']:
        origin_hdr = '*'
    else:
        req_origin = (request.headers.get('Origin') or '').rstrip('/')
        origin_hdr = req_origin if req_origin in ALLOWED_ORIGINS else ALLOWED_ORIGINS[0]
        r.headers['Vary'] = 'Origin'
    r.headers.update(
        {
            'Access-Control-Allow-Origin': origin_hdr,
            'Access-Control-Allow-Headers': 'Authorization, Content-Type',
            'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        }
    )
    return r


@app.errorhandler(HTTPException)
def _http(e):
    return jsonify(message='File terlalu besar (maks. 5 MB per file).' if e.code == 413 else e.description), e.code


@app.errorhandler(Exception)
def _boom(e):
    app.logger.exception(e)
    return err('Terjadi kesalahan di server.', 500)


# ---------------- endpoint ----------------
@app.get('/api/meta')
def meta():
    return jsonify(
        today=hari_ini().isoformat(),
        now_hour=jam_ini(),
        now_label=waktu_label(),
        mode_demo=MODE_DEMO,
    )


@app.post('/api/login')
def login():
    d = request.get_json(silent=True) or {}
    key = str(d.get('username', '')).strip().lower()
    u = q1('SELECT * FROM users WHERE username=? OR email=?', key, key)
    if not u or not check_password_hash(u['pw'], str(d.get('password', ''))):
        return err('NIM/email atau kata sandi salah.', 401)
    want = 'admin' if d.get('role') == 'adm' else 'mahasiswa'
    if u['role'] != want:
        return err('Akun ini terdaftar sebagai %s. Pilih tab %s.' % (u['role'], u['role'].capitalize()), 403)
    return jsonify(
        token=signer.dumps(u['id']),
        role=u['role'],
        nama=u['nama'],
        username=u['username'],
        email=u['email'],
        prodi=u['prodi'],
        wa=u['wa'],
    )


@app.get('/api/me')
@auth()
def me():
    u = g.user
    return jsonify(
        username=u['username'],
        email=u['email'],
        nama=u['nama'],
        role=u['role'],
        prodi=u['prodi'],
        wa=u['wa'],
    )


@app.patch('/api/me')
@auth()
def update_me():
    d = request.get_json(silent=True) or {}
    wa = (d.get('wa') if d.get('wa') is not None else g.user['wa'] or '').strip()
    prodi = (d.get('prodi') if d.get('prodi') is not None else g.user['prodi'] or '').strip()
    if g.user['role'] == 'mahasiswa' and not wa:
        return err('Nomor WhatsApp wajib diisi.')
    run('UPDATE users SET wa=?, prodi=? WHERE id=?', wa, prodi, g.user['id'])
    u = q1('SELECT * FROM users WHERE id=?', g.user['id'])
    return jsonify(
        username=u['username'],
        email=u['email'],
        nama=u['nama'],
        role=u['role'],
        prodi=u['prodi'],
        wa=u['wa'],
    )


@app.get('/api/ruangan')
@auth()
def ruangan():
    t, h = hari_ini().isoformat(), jam_ini()
    out = []
    for r in q('SELECT * FROM ruangan ORDER BY nomor'):
        aktif = bentrok(r['nomor'], t, h, h + 1, hanya_disetujui=True) if r['dapat_dipinjam'] else None
        out.append(
            {
                'nomor': r['nomor'],
                'nama': r['nama'],
                'kategori': r['kategori'],
                'label': r['label'],
                'keterangan': r['keterangan'],
                'dapat_dipinjam': bool(r['dapat_dipinjam']),
                'permanen': bool(r['permanen']),
                'status': 'terpakai' if aktif else 'tersedia',
                'kegiatan_aktif': aktif,
            }
        )
    return jsonify(out)


@app.patch('/api/ruangan/<int:nomor>')
@auth('admin')
def set_ruangan(nomor):
    r = q1('SELECT * FROM ruangan WHERE nomor=?', nomor)
    d = request.get_json(silent=True) or {}
    if not r:
        return err('Ruangan tidak ditemukan.', 404)
    if r['permanen']:
        return err(f'D1.{nomor} terkunci permanen dan tidak bisa dibuka.', 400)
    if 'dapat_dipinjam' not in d:
        return err('Field dapat_dipinjam wajib diisi.')
    if d['dapat_dipinjam']:
        ket_baru = r['ket_lama'] if r['ket_lama'] else '—'
        run('UPDATE ruangan SET dapat_dipinjam=1, keterangan=? WHERE nomor=?', ket_baru, nomor)
    else:
        ket = (d.get('keterangan') or 'Dikunci sementara').strip()
        run('UPDATE ruangan SET dapat_dipinjam=0, ket_lama=?, keterangan=? WHERE nomor=?', r['keterangan'], ket, nomor)
    r2 = q1('SELECT * FROM ruangan WHERE nomor=?', nomor)
    return jsonify(
        ok=True,
        nomor=r2['nomor'],
        dapat_dipinjam=bool(r2['dapat_dipinjam']),
        keterangan=r2['keterangan'],
    )


@app.get('/api/jadwal')
@auth()
def jadwal():
    t = valid_tgl(request.args.get('tanggal', ''))
    if not t:
        return err('Parameter tanggal harus berformat YYYY-MM-DD.')
    wd = dt.date.fromisoformat(t).weekday()
    out = [
        {'ruang': b['ruang'], 'mulai': b['mulai'], 'selesai': b['selesai'], 'teks': b['teks'], 'tipe': 'used'}
        for b in q('SELECT * FROM blok WHERE tanggal=? OR (tanggal IS NULL AND hari=?)', t, wd)
    ]
    for p in q("SELECT * FROM peminjaman WHERE tanggal=? AND status IN ('menunggu','disetujui')", t):
        ok = p['status'] == 'disetujui'
        out.append(
            {
                'ruang': p['ruang'],
                'mulai': p['mulai'],
                'selesai': p['selesai'],
                'tipe': 'used' if ok else 'wait',
                'teks': f"{p['kegiatan']} · {p['organisasi']}" if ok else f"Menunggu Verifikasi · {p['organisasi']}",
            }
        )
    return jsonify(out)


@app.get('/api/jadwal/bulan')
@auth()
def jadwal_bulan():
    bulan = request.args.get('bulan') or hari_ini().strftime('%Y-%m')
    if not re.fullmatch(r'\d{4}-\d{2}', bulan):
        return err('Parameter bulan harus berformat YYYY-MM.')
    tahun, bln = map(int, bulan.split('-'))
    _, last_day = calendar.monthrange(tahun, bln)
    blok_rutin = q('SELECT ruang, hari, mulai, selesai FROM blok WHERE tanggal IS NULL')
    blok_tgl = q('SELECT ruang, tanggal, mulai, selesai FROM blok WHERE tanggal LIKE ?', f'{bulan}-%')
    pjm_rows = q("SELECT ruang, tanggal, mulai, selesai, status FROM peminjaman WHERE tanggal LIKE ? AND status IN ('menunggu','disetujui')", f'{bulan}-%')

    hasil = {}
    for day in range(1, last_day + 1):
        d_obj = dt.date(tahun, bln, day)
        d_iso = d_obj.isoformat()
        wd = d_obj.weekday()
        ruang_sibuk = set()
        jam_sibuk = 0
        menunggu = 0
        for b in blok_rutin:
            if b['hari'] == wd:
                ruang_sibuk.add(b['ruang'])
                jam_sibuk += b['selesai'] - b['mulai']
        for b in blok_tgl:
            if b['tanggal'] == d_iso:
                ruang_sibuk.add(b['ruang'])
                jam_sibuk += b['selesai'] - b['mulai']
        for p in pjm_rows:
            if p['tanggal'] == d_iso:
                ruang_sibuk.add(p['ruang'])
                jam_sibuk += p['selesai'] - p['mulai']
                if p['status'] == 'menunggu':
                    menunggu += 1
        n_busy = len(ruang_sibuk)
        level = 'padat' if (n_busy >= 8 or jam_sibuk >= 22) else 'sedang' if (n_busy >= 4 or jam_sibuk >= 9) else 'longgar'
        hasil[d_iso] = {'ruang_sibuk': n_busy, 'jam_sibuk': jam_sibuk, 'menunggu': menunggu, 'level': level}
    return jsonify(bulan=bulan, hari=hasil)


SEL = (
    'SELECT p.*, r.nama AS rnama, u.nama AS unama, u.username AS nim, v.nama AS vnama '
    'FROM peminjaman p '
    'JOIN ruangan r ON r.nomor=p.ruang '
    'JOIN users u ON u.id=p.user_id '
    'LEFT JOIN users v ON v.id=p.verifikator_id '
)


@app.post('/api/peminjaman')
@auth('mahasiswa')
def ajukan():
    f = request.form
    try:
        ruang, m, s, peserta = int(f['ruang']), int(f['mulai']), int(f['selesai']), int(f['peserta'])
    except (KeyError, ValueError):
        return err('Data pengajuan belum lengkap atau tidak valid.')
    t = valid_tgl(f.get('tanggal', ''))
    org = f.get('organisasi', '').strip()
    keg = f.get('kegiatan', '').strip()
    if not t or not org or not keg or peserta < 1:
        return err('Tanggal, organisasi, kegiatan, dan jumlah peserta wajib diisi.')
    today_iso = hari_ini().isoformat()
    if t < today_iso:
        return err('Tanggal peminjaman tidak boleh di masa lalu.')
    if t == today_iso and m < jam_ini():
        return err('Jam mulai sudah terlewat untuk hari ini.')
    r = q1('SELECT * FROM ruangan WHERE nomor=?', ruang)
    if not r:
        return err('Ruangan tidak ditemukan.', 404)
    if not r['dapat_dipinjam']:
        return err(f'D1.{ruang} tidak dapat dipinjam.', 409)
    if not 7 <= m < s <= 18:
        return err('Jam peminjaman harus di antara 07.00–18.00.')
    if s - m > 4:
        return err('Maksimal 4 jam per pengajuan.')

    files = {}
    for kolom, wajib in (('surat_permohonan', True), ('surat_izin', False)):
        fl = request.files.get(kolom)
        if not fl or not fl.filename:
            if wajib:
                return err('Surat permohonan wajib diunggah.')
            continue
        ext = os.path.splitext(fl.filename)[1].lower()
        if ext not in ('.pdf', '.jpg', '.jpeg', '.png'):
            return err('Format surat harus PDF, JPG, atau PNG.')
        fl.seek(0, 2)
        size = fl.tell()
        fl.seek(0)
        if size > 5 * 1024 * 1024:
            return err('Ukuran file melebihi 5 MB. Kompres file lalu unggah ulang.')
        files[kolom] = (fl, ext)

    x = bentrok(ruang, t, m, s)
    if x:
        return err(f'Jadwal bentrok dengan "{x}". Pilih jam atau ruangan lain.', 409)

    seq = (q1("SELECT MAX(CAST(SUBSTR(kode,-4) AS INTEGER)) AS n FROM peminjaman")['n'] or 0) + 1
    kode = f"PJM-{hari_ini().strftime('%y%m')}-{seq:04d}"
    nama_file = {}
    for kolom, (fl, ext) in files.items():
        nama_file[kolom] = f'{kode}_{kolom}{ext}'
        fl.save(os.path.join(UPLOADS, nama_file[kolom]))
    u = g.user
    run(
        'INSERT INTO peminjaman(kode,user_id,ruang,tanggal,mulai,selesai,prodi,wa,organisasi,kegiatan,peserta,dosen,status,dibuat,surat_permohonan,surat_izin) '
        'VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        kode,
        u['id'],
        ruang,
        t,
        m,
        s,
        f.get('prodi') or u['prodi'],
        f.get('wa') or u['wa'],
        org,
        keg,
        peserta,
        f.get('dosen', '').strip(),
        'menunggu',
        dt.datetime.now().isoformat(),
        nama_file.get('surat_permohonan'),
        nama_file.get('surat_izin'),
    )
    return jsonify(kode=kode, message=f'Pengajuan {kode} berhasil dikirim.'), 201


@app.get('/api/peminjaman/saya')
@auth('mahasiswa')
def saya():
    rows = q(SEL + 'WHERE p.user_id=? ORDER BY p.dibuat DESC', g.user['id'])
    return jsonify(
        [
            {
                'kode': p['kode'],
                'ruang_nomor': p['ruang'],
                'ruangan': f"D1.{p['ruang']} · {p['rnama']}",
                'tanggal': p['tanggal'],
                'jam': jam(p['mulai'], p['selesai']),
                'durasi': p['selesai'] - p['mulai'],
                'organisasi': p['organisasi'],
                'kegiatan': p['kegiatan'],
                'peserta': p['peserta'],
                'dosen': p['dosen'] or '—',
                'prodi': p['prodi'],
                'wa': p['wa'],
                'status': status_tampil(p),
                'catatan_admin': p['catatan_admin'],
                'verifikator': p['vnama'],
                'ada_surat_permohonan': bool(p['surat_permohonan']),
                'ada_surat_izin': bool(p['surat_izin']),
                'surat_permohonan_nama': p['surat_permohonan'],
                'surat_izin_nama': p['surat_izin'],
                'diajukan': rel(p['dibuat']),
            }
            for p in rows
        ]
    )


@app.delete('/api/peminjaman/<kode>')
@auth('mahasiswa')
def batalkan(kode):
    p = q1('SELECT * FROM peminjaman WHERE kode=?', kode)
    if not p:
        return err('Pengajuan tidak ditemukan.', 404)
    if p['user_id'] != g.user['id']:
        return err('Anda tidak berhak membatalkan pengajuan ini.', 403)
    if p['status'] != 'menunggu':
        return err('Hanya pengajuan berstatus menunggu yang dapat dibatalkan.', 409)
    for col in ('surat_permohonan', 'surat_izin'):
        fn = p[col]
        if fn:
            fp = os.path.join(UPLOADS, fn)
            if os.path.exists(fp):
                os.remove(fp)
    run('DELETE FROM peminjaman WHERE id=?', p['id'])
    return jsonify(ok=True, message=f'Pengajuan {kode} dibatalkan.')


@app.get('/api/peminjaman')
@auth('admin')
def antrean():
    st = request.args.get('status')
    if st in ('menunggu', 'disetujui', 'ditolak'):
        rows = q(SEL + 'WHERE p.status=? ORDER BY p.dibuat DESC', st)
    else:
        rows = q(SEL + 'ORDER BY p.dibuat DESC')
    rooms_ok = {r['nomor']: bool(r['dapat_dipinjam']) for r in q('SELECT nomor, dapat_dipinjam FROM ruangan')}
    out = []
    for p in rows:
        conflict = None
        if p['status'] == 'menunggu':
            if not rooms_ok.get(p['ruang'], False):
                conflict = f"D1.{p['ruang']} sedang dikunci"
            else:
                conflict = bentrok(p['ruang'], p['tanggal'], p['mulai'], p['selesai'], kecuali=p['id'], hanya_disetujui=True)
        out.append(
            {
                'kode': p['kode'],
                'nama': p['unama'],
                'nim': p['nim'],
                'prodi': p['prodi'],
                'wa': p['wa'],
                'organisasi': p['organisasi'],
                'ruang_nomor': p['ruang'],
                'ruangan': f"D1.{p['ruang']}",
                'ruangan_nama': p['rnama'],
                'tanggal': p['tanggal'],
                'jam': jam(p['mulai'], p['selesai']),
                'durasi': p['selesai'] - p['mulai'],
                'kegiatan': p['kegiatan'],
                'peserta': p['peserta'],
                'dosen': p['dosen'] or '—',
                'diajukan': rel(p['dibuat']),
                'status': status_tampil(p),
                'status_keputusan': p['status'],
                'catatan_admin': p['catatan_admin'],
                'verifikator': p['vnama'],
                'bentrok': conflict,
                'ada_surat_permohonan': bool(p['surat_permohonan']),
                'ada_surat_izin': bool(p['surat_izin']),
                'surat_permohonan_nama': p['surat_permohonan'],
                'surat_izin_nama': p['surat_izin'],
            }
        )
    return jsonify(out)


@app.patch('/api/peminjaman/<kode>')
@auth('admin')
def putuskan(kode):
    d = request.get_json(silent=True) or {}
    p = q1('SELECT * FROM peminjaman WHERE kode=?', kode)
    if not p:
        return err('Pengajuan tidak ditemukan.', 404)
    if p['status'] != 'menunggu':
        return err('Pengajuan ini sudah diputuskan sebelumnya.', 409)
    st, cat = d.get('status'), (d.get('catatan_admin') or '').strip()
    if st not in ('disetujui', 'ditolak'):
        return err('Status harus "disetujui" atau "ditolak".')
    if st == 'ditolak' and not cat:
        return err('Catatan admin wajib diisi saat menolak.')
    if st == 'disetujui':
        rm = q1('SELECT dapat_dipinjam FROM ruangan WHERE nomor=?', p['ruang'])
        if rm and not rm['dapat_dipinjam']:
            return err(f"Tidak bisa disetujui: D1.{p['ruang']} sedang dikunci.", 409)
        x = bentrok(p['ruang'], p['tanggal'], p['mulai'], p['selesai'], kecuali=p['id'], hanya_disetujui=True)
        if x:
            return err(f'Tidak bisa disetujui: jadwal bentrok dengan "{x}".', 409)
    run('UPDATE peminjaman SET status=?, catatan_admin=?, verifikator_id=? WHERE id=?', st, cat or None, g.user['id'], p['id'])
    return jsonify(ok=True, verifikator=g.user['nama'])


@app.get('/api/peminjaman/<kode>/surat/<jenis>')
@auth()
def surat(kode, jenis):
    p = q1('SELECT * FROM peminjaman WHERE kode=?', kode)
    fn = p and p['surat_' + jenis] if jenis in ('permohonan', 'izin') else None
    if not fn or (g.user['role'] != 'admin' and p['user_id'] != g.user['id']):
        return err('Dokumen tidak ditemukan.', 404)
    fp = os.path.join(UPLOADS, fn)
    if not os.path.exists(fp):
        return err('File dokumen tidak ditemukan di server.', 404)
    return send_from_directory(UPLOADS, fn)


@app.get('/api/blok')
@auth('admin')
def list_blok():
    rows = q(
        'SELECT b.*, r.nama AS rnama FROM blok b JOIN ruangan r ON r.nomor=b.ruang '
        'ORDER BY CASE WHEN b.tanggal IS NULL THEN 0 ELSE 1 END, b.hari, b.tanggal DESC, b.ruang, b.mulai'
    )
    return jsonify(
        [
            {
                'id': b['id'],
                'ruang': b['ruang'],
                'ruangan': f"D1.{b['ruang']} · {b['rnama']}",
                'hari': b['hari'],
                'tanggal': b['tanggal'],
                'mulai': b['mulai'],
                'selesai': b['selesai'],
                'jam': jam(b['mulai'], b['selesai']),
                'teks': b['teks'],
            }
            for b in rows
        ]
    )


@app.post('/api/blok')
@auth('admin')
def tambah_blok():
    d = request.get_json(silent=True) or {}
    try:
        ruang, m, s = int(d['ruang']), int(d['mulai']), int(d['selesai'])
    except (KeyError, ValueError, TypeError):
        return err('Ruangan, jam mulai, dan jam selesai wajib diisi dengan angka valid.')
    teks = (d.get('teks') or '').strip()
    if not teks:
        return err('Keterangan jadwal / blokir wajib diisi.')
    if not 7 <= m < s <= 18:
        return err('Jam blokir harus di antara 07.00–18.00.')
    rm = q1('SELECT * FROM ruangan WHERE nomor=?', ruang)
    if not rm:
        return err('Ruangan tidak ditemukan.', 404)

    tipe = d.get('tipe', 'tanggal')
    if tipe == 'rutin':
        try:
            hari = int(d['hari'])
        except (KeyError, ValueError, TypeError):
            return err('Hari rutin wajib dipilih (0=Senin .. 6=Minggu).')
        if not 0 <= hari <= 6:
            return err('Nilai hari harus 0–6.')
        for b in q('SELECT mulai,selesai,teks FROM blok WHERE ruang=? AND tanggal IS NULL AND hari=?', ruang, hari):
            if m < b['selesai'] and b['mulai'] < s:
                return err(f'Bentrok dengan jadwal rutin "{b["teks"]}".', 409)
        cur = run('INSERT INTO blok(ruang,hari,mulai,selesai,teks) VALUES(?,?,?,?,?)', ruang, hari, m, s, teks)
        return jsonify(id=cur.lastrowid, ok=True), 201

    tgl = valid_tgl(d.get('tanggal', ''))
    if not tgl:
        return err('Tanggal harus berformat YYYY-MM-DD.')
    x = bentrok(ruang, tgl, m, s, hanya_disetujui=True)
    if x:
        return err(f'Slot tanggal tersebut bentrok dengan "{x}".', 409)
    cur = run('INSERT INTO blok(ruang,tanggal,mulai,selesai,teks) VALUES(?,?,?,?,?)', ruang, tgl, m, s, teks)
    return jsonify(id=cur.lastrowid, ok=True), 201


@app.delete('/api/blok/<int:bid>')
@auth('admin')
def hapus_blok(bid):
    b = q1('SELECT * FROM blok WHERE id=?', bid)
    if not b:
        return err('Jadwal blokir tidak ditemukan.', 404)
    run('DELETE FROM blok WHERE id=?', bid)
    return jsonify(ok=True)


@app.get('/api/laporan')
@auth('admin')
def laporan():
    w_base, a_base = ['1=1'], []
    for kol, op, key in (('p.tanggal', '>=', 'dari'), ('p.tanggal', '<=', 'sampai'), ('p.ruang', '=', 'ruang')):
        if request.args.get(key):
            w_base.append(f'{kol}{op}?')
            a_base.append(request.args[key])
    q_txt = (request.args.get('q') or '').strip().lower()
    if q_txt:
        like = f'%{q_txt}%'
        w_base.append('(LOWER(p.kode) LIKE ? OR LOWER(p.kegiatan) LIKE ? OR LOWER(p.organisasi) LIKE ? OR LOWER(u.nama) LIKE ?)')
        a_base.extend([like, like, like, like])

    all_base = q(SEL + 'WHERE ' + ' AND '.join(w_base) + ' ORDER BY p.tanggal DESC, p.kode DESC', *a_base)
    summary = {
        'total': len(all_base),
        'disetujui': sum(1 for r in all_base if r['status'] == 'disetujui'),
        'ditolak': sum(1 for r in all_base if r['status'] == 'ditolak'),
        'menunggu': sum(1 for r in all_base if r['status'] == 'menunggu'),
        'total_jam': sum((r['selesai'] - r['mulai']) for r in all_base if r['status'] == 'disetujui'),
    }

    st = request.args.get('status')
    rows = [r for r in all_base if not st or r['status'] == st]
    return jsonify(
        total=len(rows),
        summary=summary,
        data=[
            {
                'kode': p['kode'],
                'tanggal': p['tanggal'],
                'jam': jam(p['mulai'], p['selesai']),
                'durasi_jam': p['selesai'] - p['mulai'],
                'ruang': f"D1.{p['ruang']}",
                'peminjam': p['unama'],
                'organisasi': p['organisasi'],
                'kegiatan': p['kegiatan'],
                'peserta': p['peserta'],
                'status': p['status'],
                'verifikator': p['vnama'],
                'catatan_admin': p['catatan_admin'],
            }
            for p in rows
        ],
    )


@app.get('/api/dashboard')
@auth('admin')
def dashboard():
    today = hari_ini()
    t = today.isoformat()
    besok_iso = (today + dt.timedelta(days=1)).isoformat()
    buka = {r['nomor'] for r in q('SELECT nomor FROM ruangan WHERE dapat_dipinjam=1')}
    jam_pakai, ruang_pakai = 0, set()
    for b in q('SELECT ruang,mulai,selesai FROM blok WHERE tanggal=? OR (tanggal IS NULL AND hari=?)', t, today.weekday()):
        ruang_pakai.add(b['ruang'])
        jam_pakai += b['selesai'] - b['mulai']
    for p in q("SELECT ruang,mulai,selesai FROM peminjaman WHERE tanggal=? AND status='disetujui'", t):
        ruang_pakai.add(p['ruang'])
        jam_pakai += p['selesai'] - p['mulai']
    per = {r['ruang']: r['n'] for r in q("SELECT ruang, COUNT(*) AS n FROM peminjaman WHERE status='disetujui' GROUP BY ruang")}
    per_list = [per.get(n, 0) for n in range(301, 331)]
    top_idx = max(range(30), key=lambda i: per_list[i]) if any(per_list) else 3
    top_ruang = q1('SELECT nomor, nama FROM ruangan WHERE nomor=?', 301 + top_idx)
    return jsonify(
        total=q1('SELECT COUNT(*) AS n FROM peminjaman')['n'],
        disetujui=q1("SELECT COUNT(*) AS n FROM peminjaman WHERE status='disetujui'")['n'],
        ditolak=q1("SELECT COUNT(*) AS n FROM peminjaman WHERE status='ditolak'")['n'],
        menunggu=q1("SELECT COUNT(*) AS n FROM peminjaman WHERE status='menunggu'")['n'],
        menungguBesok=q1("SELECT COUNT(*) AS n FROM peminjaman WHERE status='menunggu' AND tanggal=?", besok_iso)['n'],
        ruangTerpakai=len(ruang_pakai & buka),
        ruangTotal=len(buka),
        okupansi=min(100, round(jam_pakai * 100 / max(1, len(buka) * 11))),
        perRuangan=per_list,
        topRuang=f"D1.{top_ruang['nomor']} {top_ruang['nama']}" if top_ruang else 'D1.304 Ruang Rapat',
    )


# ---------------- sajikan frontend (supaya cukup 1 perintah) ----------------
@app.get('/')
def home():
    return send_from_directory(ROOT, 'index.html')


@app.get('/favicon.ico')
def favicon():
    return '', 204


@app.get('/<path:p>')
def statis(p):
    if re.fullmatch(r'[\w\-]+\.html|(css|js)/[\w\-.]+', p):
        return send_from_directory(ROOT, p)
    return err('Halaman atau endpoint tidak ditemukan.', 404)


init_db()
if __name__ == '__main__':
    port = int(os.environ.get('PORT', 8000))
    host = os.environ.get('HOST', '127.0.0.1')
    print(f'\nBackend & Frontend jalan -> buka http://{host}:{port} (atau http://localhost:{port})\n')
    app.run(host=host, port=port, debug=False)
