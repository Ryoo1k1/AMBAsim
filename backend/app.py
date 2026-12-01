"""Backend SIM Peminjaman Ruangan FMIPA — Flask + SQLite.
Jalankan:  python app.py   lalu buka http://localhost:8000
Endpoint & bentuk JSON: lihat ../API.md"""
import os, re, sqlite3, datetime as dt
from functools import wraps
from flask import Flask, g, request, jsonify, send_from_directory
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.exceptions import HTTPException

BASE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(BASE)
DB, UPLOADS = os.path.join(BASE, 'data.db'), os.path.join(BASE, 'uploads')
os.makedirs(UPLOADS, exist_ok=True)
SECRET = os.environ.get('SECRET_KEY', 'ganti-ini-kalau-dipakai-sungguhan')
# MODE_DEMO=True: "hari ini" dikunci ke 18 Nov 2026 pukul 10.00 supaya cocok dengan mockup. Ubah ke False untuk tanggal asli.
MODE_DEMO = True
hari_ini = lambda: dt.date(2026, 11, 18) if MODE_DEMO else dt.date.today()
jam_ini = lambda: 10 if MODE_DEMO else min(max(dt.datetime.now().hour, 7), 17)

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 12 * 1024 * 1024
signer = URLSafeTimedSerializer(SECRET)

# ---------------- database ----------------
def db():
    if 'db' not in g: g.db = sqlite3.connect(DB); g.db.row_factory = sqlite3.Row
    return g.db
@app.teardown_appcontext
def _close(_): d = g.pop('db', None); d and d.close()
def q(sql, *a): return db().execute(sql, a).fetchall()
def q1(sql, *a): return db().execute(sql, a).fetchone()
def run(sql, *a): c = db().execute(sql, a); db().commit(); return c

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE, email TEXT UNIQUE, nama TEXT, role TEXT, prodi TEXT, wa TEXT, pw TEXT);
CREATE TABLE IF NOT EXISTS ruangan(nomor INTEGER PRIMARY KEY, nama TEXT, kategori TEXT, label TEXT, dapat_dipinjam INTEGER, permanen INTEGER, keterangan TEXT, ket_lama TEXT);
CREATE TABLE IF NOT EXISTS blok(id INTEGER PRIMARY KEY, ruang INTEGER, hari INTEGER, tanggal TEXT, mulai INTEGER, selesai INTEGER, teks TEXT);
CREATE TABLE IF NOT EXISTS peminjaman(id INTEGER PRIMARY KEY, kode TEXT UNIQUE, user_id INTEGER, ruang INTEGER, tanggal TEXT, mulai INTEGER, selesai INTEGER,
  prodi TEXT, wa TEXT, organisasi TEXT, kegiatan TEXT, peserta INTEGER, dosen TEXT, status TEXT, catatan_admin TEXT, verifikator_id INTEGER,
  dibuat TEXT, surat_permohonan TEXT, surat_izin TEXT);"""

def init_db():
    c = sqlite3.connect(DB); c.executescript(SCHEMA)
    if c.execute('SELECT COUNT(*) FROM users').fetchone()[0]: c.close(); return
    pw = generate_password_hash('password12', method='pbkdf2:sha256')
    mhs = [('2208107010042', 'Rizky Pratama', 'S1 Informatika', '0812-3456-7890'), ('2108108010021', 'Nabila Putri', 'S1 Matematika', '0813-1111-2222'),
           ('2308104010007', 'M. Fadhil', 'S1 Statistika', '0857-2222-3333'), ('2208105010033', 'Siti Aisyah', 'S1 Biologi', '0821-4444-5555'),
           ('2108106010014', 'Andi Saputra', 'S1 Biologi', '0812-9999-0000'), ('2208109010005', 'Dina Maharani', 'S1 Kimia', '0852-1212-3434'),
           ('2208107010011', 'Yoga Pratama', 'S1 Informatika', '0813-5656-7878'), ('2208107010020', 'Fajar Ramadhan', 'S1 Informatika', '0812-7777-1010'),
           ('2308104010019', 'Laila Husna', 'S1 Statistika', '0812-8888-2020')]
    for nim, nama, prodi, wa in mhs:
        c.execute('INSERT INTO users(username,email,nama,role,prodi,wa,pw) VALUES(?,?,?,?,?,?,?)', (nim, nama.split()[0].lower().strip('.') + '@mhs.fmipa.ac.id', nama, 'mahasiswa', prodi, wa, pw))
    for un, nama in [('dewi.lestari', 'Dewi Lestari'), ('hendra.s', 'Hendra S.')]:
        c.execute('INSERT INTO users(username,email,nama,role,pw) VALUES(?,?,?,?,?)', (un, un + '@fmipa.ac.id', nama, 'admin', pw))
    for n in range(301, 331):
        nama, kat, lbl, ok, perm, ket = 'Ruang Kelas Reguler', 'Ruang Kelas', 'Kelas', 1, 0, '—'
        if n in (302, 303, 324): ok, perm, ket = 0, 1, 'Terkunci permanen (non-peminjaman)'
        if n == 302: nama, kat, lbl = 'Ruang Dosen 2', 'Ruang Dosen', 'Dosen 2'
        if n == 303: nama, kat, lbl = 'Ruang Dosen', 'Ruang Dosen', 'Dosen'
        if n == 304: nama, kat, lbl, ket = 'Ruang Rapat', 'Ruang Rapat', 'Rapat', 'Khusus agenda rapat / organisasi'
        if n == 318: ok, ket = 0, 'Dikunci sementara · Perbaikan AC s.d. 20 Nov'; lbl = 'Perbaikan'
        if n in (322, 323): nama, kat, lbl = f'Ruang Lab Komputer {n - 321}', 'Ruang Lab Komputer', f'Lab Kom {n - 321}'
        if n == 324: nama, kat, lbl = 'Ruang Operator Lab Komputer', 'Ruang Operator', 'Operator Lab'
        c.execute('INSERT INTO ruangan VALUES(?,?,?,?,?,?,?,?)', (n, nama, kat, lbl, ok, perm, ket, '—'))
    for r, m, s, t in [(301, 7, 10, 'Kuliah · Kalkulus I'), (305, 8, 10, 'Kuliah · Fisika Dasar'), (306, 10, 12, 'Kuliah · Statistika'), (315, 15, 17, 'Kuliah · Biologi Sel'), (322, 8, 12, 'Praktikum · Algoritma & Pemrograman')]:
        c.execute('INSERT INTO blok(ruang,hari,mulai,selesai,teks) VALUES(?,?,?,?,?)', (r, dt.date(2026, 11, 18).weekday(), m, s, t))   # kuliah rutin mingguan, di hari yang sama dengan 18 Nov 2026
    c.execute('INSERT INTO blok(ruang,tanggal,mulai,selesai,teks) VALUES(312,"2026-11-18",9,11,"Ujian · Kimia Organik")')
    uid = lambda nim: c.execute('SELECT id FROM users WHERE username=?', (nim,)).fetchone()[0]
    now = dt.datetime.now()
    # kode, nim, ruang, tanggal, mulai, selesai, organisasi, kegiatan, peserta, status, menit_lalu, catatan, verifikator
    for k, nim, r, t, m, s, org, keg, p, st, ago, cat, ver in [
      ('PJM-2611-0193', '2208107010042', 315, '2026-11-18', 13, 15, 'HIMATIF', 'Seminar Karier: Jalan Menjadi Software Engineer', 45, 'menunggu', 10, None, None),
      ('PJM-2611-0190', '2108108010021', 308, '2026-11-18', 13, 16, 'HIMATIKA', 'Rapat Kerja HIMATIKA', 30, 'menunggu', 42, None, None),
      ('PJM-2611-0188', '2308104010007', 323, '2026-11-19', 8, 10, 'HIMASTAT', 'Pelatihan R untuk Statistik', 25, 'menunggu', 60, None, None),
      ('PJM-2611-0185', '2208105010033', 304, '2026-11-20', 10, 12, 'Panitia PKKMB', 'Rapat Koordinasi PKKMB', 15, 'menunggu', 120, None, None),
      ('PJM-2611-0181', '2108106010014', 326, '2026-11-21', 14, 17, 'HIMABIO', 'Lomba Cerdas Cermat Biologi', 60, 'menunggu', 180, None, None),
      ('PJM-2611-0179', '2208109010005', 311, '2026-11-21', 9, 11, 'HIMAKI', 'Diskusi Kimia Hijau', 20, 'menunggu', 240, None, None),
      ('PJM-2611-0175', '2208107010011', 320, '2026-11-22', 8, 12, 'BEM FMIPA', 'Yoga & Kesehatan Mental', 40, 'menunggu', 300, None, None),
      ('PJM-2611-0182', '2208107010020', 304, '2026-11-18', 13, 15, 'BEM FMIPA', 'Rapat BEM FMIPA', 12, 'disetujui', 1500, None, 'dewi.lestari'),
      ('PJM-2611-0176', '2308104010019', 323, '2026-11-18', 13, 15, 'HIMASTAT', 'Pelatihan Python', 28, 'disetujui', 1700, None, 'dewi.lestari'),
      ('PJM-2611-0164', '2108108010021', 322, '2026-11-17', 8, 10, 'HIMATIKA', 'Pelatihan LaTeX', 22, 'disetujui', 3000, None, 'dewi.lestari'),
      ('PJM-2611-0152', '2208107010042', 304, '2026-11-21', 15, 17, 'HIMATIF', 'Rapat Pleno HIMATIF', 15, 'disetujui', 4300, 'Kunci ruangan diambil di pos satpam Gedung D1.', 'dewi.lestari'),
      ('PJM-2611-0141', '2108106010014', 320, '2026-11-14', 10, 12, 'HIMABIO', 'Diskusi Ilmiah', 18, 'disetujui', 6000, None, 'dewi.lestari'),
      ('PJM-2611-0119', '2208107010042', 322, '2026-11-15', 8, 12, 'HIMATIF', 'Workshop Git & GitHub', 30, 'disetujui', 8600, None, 'dewi.lestari'),
      ('PJM-2611-0087', '2208107010042', 312, '2026-11-12', 9, 11, 'HIMATIF', 'Latihan Debat Ilmiah', 20, 'ditolak', 11500, 'Ruang 312 dipakai Ujian Tengah Semester Kimia Organik pada jam tersebut. Silakan pilih ruang lain, misalnya D1.314 atau D1.316 yang masih kosong.', 'dewi.lestari'),
      ('PJM-2611-0052', '2208105010033', 308, '2026-11-07', 13, 16, 'Panitia PKKMB', 'Rapat Koordinasi', 15, 'disetujui', 16000, None, 'hendra.s'),
      ('PJM-2610-0241', '2208107010042', 304, '2026-10-30', 13, 14, 'HIMATIF', 'Nonton Bareng Final Lomba', 40, 'ditolak', 43200, 'Ruang 304 khusus agenda rapat/organisasi. Untuk nonton bareng, ajukan ruang kelas reguler dengan surat izin kegiatan dari Wakil Dekan III.', 'dewi.lestari'),
      ('PJM-2610-0198', '2208107010042', 320, '2026-10-20', 10, 12, 'HIMATIF', 'Asistensi Struktur Data', 25, 'disetujui', 57600, None, 'dewi.lestari')]:
        u = c.execute('SELECT prodi,wa FROM users WHERE username=?', (nim,)).fetchone()
        c.execute('INSERT INTO peminjaman(kode,user_id,ruang,tanggal,mulai,selesai,prodi,wa,organisasi,kegiatan,peserta,status,catatan_admin,verifikator_id,dibuat) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                  (k, uid(nim), r, t, m, s, u[0], u[1], org, keg, p, st, cat, uid(ver) if ver else None, (now - dt.timedelta(minutes=ago)).isoformat()))
    c.commit(); c.close()

# ---------------- util ----------------
def err(m, c=400): return jsonify(message=m), c
jam = lambda m, s: f'{m:02d}:00-{s:02d}:00'
def rel(iso):
    m = int((dt.datetime.now() - dt.datetime.fromisoformat(iso)).total_seconds() // 60)
    return 'baru saja' if m < 1 else f'{m} mnt lalu' if m < 60 else f'{m // 60} jam lalu' if m < 1440 else f'{m // 1440} hari lalu'
def status_tampil(p): return 'selesai' if p['status'] == 'disetujui' and p['tanggal'] < hari_ini().isoformat() else p['status']
def valid_tgl(t):
    try: return dt.date.fromisoformat(t).isoformat()
    except Exception: return None
def bentrok(ruang, tgl, m, s, kecuali=None, hanya_disetujui=False):
    """Kembalikan nama kegiatan yang bentrok, atau None kalau slot masih kosong."""
    wd = dt.date.fromisoformat(tgl).weekday()
    for b in q('SELECT mulai,selesai,teks FROM blok WHERE ruang=? AND (tanggal=? OR (tanggal IS NULL AND hari=?))', ruang, tgl, wd):
        if m < b['selesai'] and b['mulai'] < s: return b['teks']
    st = "('disetujui')" if hanya_disetujui else "('menunggu','disetujui')"
    for p in q(f'SELECT mulai,selesai,kegiatan FROM peminjaman WHERE ruang=? AND tanggal=? AND status IN {st} AND id IS NOT ?', ruang, tgl, kecuali):
        if m < p['selesai'] and p['mulai'] < s: return p['kegiatan']
    return None

def auth(role=None):
    def deco(f):
        @wraps(f)
        def w(*a, **k):
            try: uid = signer.loads(request.headers.get('Authorization', '')[7:], max_age=8 * 3600)
            except (BadSignature, SignatureExpired): return err('Sesi habis. Silakan masuk lagi.', 401)
            g.user = q1('SELECT * FROM users WHERE id=?', uid)
            if not g.user: return err('Sesi tidak valid. Silakan masuk lagi.', 401)
            if role and g.user['role'] != role: return err('Akses ditolak untuk akun ini.', 403)
            return f(*a, **k)
        return w
    return deco

@app.before_request
def _preflight():
    if request.method == 'OPTIONS': return '', 204
@app.after_request
def _cors(r):   # CORS: izinkan frontend dari alamat mana pun (mis. Live Server)
    r.headers.update({'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS'})
    return r
@app.errorhandler(HTTPException)
def _http(e): return jsonify(message='File terlalu besar (maks. 5 MB per file).' if e.code == 413 else e.description), e.code
@app.errorhandler(Exception)
def _boom(e): app.logger.exception(e); return err('Terjadi kesalahan di server.', 500)

# ---------------- endpoint ----------------
@app.post('/api/login')
def login():
    d = request.get_json(silent=True) or {}
    key = str(d.get('username', '')).strip().lower()
    u = q1('SELECT * FROM users WHERE username=? OR email=?', key, key)
    if not u or not check_password_hash(u['pw'], str(d.get('password', ''))): return err('NIM/email atau kata sandi salah.', 401)
    want = 'admin' if d.get('role') == 'adm' else 'mahasiswa'
    if u['role'] != want: return err('Akun ini terdaftar sebagai %s. Pilih tab %s.' % (u['role'], u['role'].capitalize()), 403)
    return jsonify(token=signer.dumps(u['id']), role=u['role'], nama=u['nama'])

@app.get('/api/ruangan')
@auth()
def ruangan():
    t, h = hari_ini().isoformat(), jam_ini()
    return jsonify([{'nomor': r['nomor'], 'nama': r['nama'], 'kategori': r['kategori'], 'label': r['label'], 'keterangan': r['keterangan'], 'dapat_dipinjam': bool(r['dapat_dipinjam']),
                     'status': 'terpakai' if r['dapat_dipinjam'] and bentrok(r['nomor'], t, h, h + 1, hanya_disetujui=True) else 'tersedia'} for r in q('SELECT * FROM ruangan ORDER BY nomor')])

@app.patch('/api/ruangan/<int:nomor>')
@auth('admin')
def set_ruangan(nomor):
    r = q1('SELECT * FROM ruangan WHERE nomor=?', nomor); d = request.get_json(silent=True) or {}
    if not r: return err('Ruangan tidak ditemukan.', 404)
    if r['permanen']: return err(f'D1.{nomor} terkunci permanen dan tidak bisa dibuka.', 400)
    if 'dapat_dipinjam' not in d: return err('Field dapat_dipinjam wajib diisi.')
    if d['dapat_dipinjam']: run('UPDATE ruangan SET dapat_dipinjam=1, keterangan=ket_lama WHERE nomor=?', nomor)
    else: run("UPDATE ruangan SET dapat_dipinjam=0, ket_lama=keterangan, keterangan='Dikunci sementara' WHERE nomor=?", nomor)
    return jsonify(ok=True)

@app.get('/api/jadwal')
@auth()
def jadwal():
    t = valid_tgl(request.args.get('tanggal', ''))
    if not t: return err('Parameter tanggal harus berformat YYYY-MM-DD.')
    out = [{'ruang': b['ruang'], 'mulai': b['mulai'], 'selesai': b['selesai'], 'teks': b['teks'], 'tipe': 'used'}
           for b in q('SELECT * FROM blok WHERE tanggal=? OR (tanggal IS NULL AND hari=?)', t, dt.date.fromisoformat(t).weekday())]
    for p in q("SELECT * FROM peminjaman WHERE tanggal=? AND status IN ('menunggu','disetujui')", t):
        ok = p['status'] == 'disetujui'
        out.append({'ruang': p['ruang'], 'mulai': p['mulai'], 'selesai': p['selesai'], 'tipe': 'used' if ok else 'wait',
                    'teks': f"{p['kegiatan']} · {p['organisasi']}" if ok else f"Menunggu Verifikasi · {p['organisasi']}"})
    return jsonify(out)

SEL = 'SELECT p.*, r.nama AS rnama, u.nama AS unama, u.username AS nim, v.nama AS vnama FROM peminjaman p JOIN ruangan r ON r.nomor=p.ruang JOIN users u ON u.id=p.user_id LEFT JOIN users v ON v.id=p.verifikator_id '

@app.post('/api/peminjaman')
@auth('mahasiswa')
def ajukan():
    f = request.form
    try: ruang, m, s, peserta = int(f['ruang']), int(f['mulai']), int(f['selesai']), int(f['peserta'])
    except (KeyError, ValueError): return err('Data pengajuan belum lengkap atau tidak valid.')
    t, org, keg = valid_tgl(f.get('tanggal', '')), f.get('organisasi', '').strip(), f.get('kegiatan', '').strip()
    if not t or not org or not keg or peserta < 1: return err('Tanggal, organisasi, kegiatan, dan jumlah peserta wajib diisi.')
    r = q1('SELECT * FROM ruangan WHERE nomor=?', ruang)
    if not r: return err('Ruangan tidak ditemukan.', 404)
    if not r['dapat_dipinjam']: return err(f'D1.{ruang} tidak dapat dipinjam.', 409)
    if not 7 <= m < s <= 18: return err('Jam peminjaman harus di antara 07.00–18.00.')
    if s - m > 4: return err('Maksimal 4 jam per pengajuan.')
    files = {}
    for kolom, wajib in (('surat_permohonan', True), ('surat_izin', False)):
        fl = request.files.get(kolom)
        if not fl or not fl.filename:
            if wajib: return err('Surat permohonan wajib diunggah.')
            continue
        ext = os.path.splitext(fl.filename)[1].lower()
        if ext not in ('.pdf', '.jpg', '.jpeg'): return err('Format surat harus PDF atau JPG.')
        fl.seek(0, 2); size = fl.tell(); fl.seek(0)
        if size > 5 * 1024 * 1024: return err('Ukuran file melebihi 5 MB. Kompres file lalu unggah ulang.')
        files[kolom] = (fl, ext)
    x = bentrok(ruang, t, m, s)
    if x: return err(f'Jadwal bentrok dengan "{x}". Pilih jam atau ruangan lain.', 409)
    seq = (q1("SELECT MAX(CAST(SUBSTR(kode,-4) AS INTEGER)) AS n FROM peminjaman")['n'] or 0) + 1
    kode = f"PJM-{hari_ini().strftime('%y%m')}-{seq:04d}"; nama_file = {}
    for kolom, (fl, ext) in files.items():
        nama_file[kolom] = f'{kode}_{kolom}{ext}'; fl.save(os.path.join(UPLOADS, nama_file[kolom]))
    u = g.user
    run('INSERT INTO peminjaman(kode,user_id,ruang,tanggal,mulai,selesai,prodi,wa,organisasi,kegiatan,peserta,dosen,status,dibuat,surat_permohonan,surat_izin) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        kode, u['id'], ruang, t, m, s, f.get('prodi') or u['prodi'], f.get('wa') or u['wa'], org, keg, peserta, f.get('dosen', ''), 'menunggu', dt.datetime.now().isoformat(), nama_file.get('surat_permohonan'), nama_file.get('surat_izin'))
    return jsonify(kode=kode), 201

@app.get('/api/peminjaman/saya')
@auth('mahasiswa')
def saya():
    return jsonify([{'kode': p['kode'], 'ruangan': f"D1.{p['ruang']} · {p['rnama']}", 'tanggal': p['tanggal'], 'jam': jam(p['mulai'], p['selesai']), 'kegiatan': p['kegiatan'],
                     'status': status_tampil(p), 'catatan_admin': p['catatan_admin'] if p['status'] == 'ditolak' else None}
                    for p in q(SEL + 'WHERE p.user_id=? ORDER BY p.dibuat DESC', g.user['id'])])

@app.get('/api/peminjaman')
@auth('admin')
def antrean():
    st = request.args.get('status'); rows = q(SEL + ('WHERE p.status=? ' if st else 'WHERE ? IS NULL ') + 'ORDER BY p.dibuat DESC', st)
    return jsonify([{'kode': p['kode'], 'nama': p['unama'], 'nim': p['nim'], 'prodi': p['prodi'], 'wa': p['wa'], 'organisasi': p['organisasi'], 'ruangan': f"D1.{p['ruang']}", 'tanggal': p['tanggal'],
                     'jam': jam(p['mulai'], p['selesai']), 'kegiatan': p['kegiatan'], 'peserta': p['peserta'], 'diajukan': rel(p['dibuat']), 'status': status_tampil(p)} for p in rows])

@app.patch('/api/peminjaman/<kode>')
@auth('admin')
def putuskan(kode):
    d = request.get_json(silent=True) or {}; p = q1('SELECT * FROM peminjaman WHERE kode=?', kode)
    if not p: return err('Pengajuan tidak ditemukan.', 404)
    if p['status'] != 'menunggu': return err('Pengajuan ini sudah diputuskan sebelumnya.', 409)
    st, cat = d.get('status'), (d.get('catatan_admin') or '').strip()
    if st not in ('disetujui', 'ditolak'): return err('Status harus "disetujui" atau "ditolak".')
    if st == 'ditolak' and not cat: return err('Catatan admin wajib diisi saat menolak.')
    if st == 'disetujui':
        x = bentrok(p['ruang'], p['tanggal'], p['mulai'], p['selesai'], kecuali=p['id'], hanya_disetujui=True)
        if x: return err(f'Tidak bisa disetujui: jadwal bentrok dengan "{x}".', 409)
    run('UPDATE peminjaman SET status=?, catatan_admin=?, verifikator_id=? WHERE id=?', st, cat or None, g.user['id'], p['id'])
    return jsonify(ok=True)

@app.get('/api/peminjaman/<kode>/surat/<jenis>')
@auth()
def surat(kode, jenis):
    p = q1('SELECT * FROM peminjaman WHERE kode=?', kode); fn = p and p['surat_' + jenis] if jenis in ('permohonan', 'izin') else None
    if not fn or (g.user['role'] != 'admin' and p['user_id'] != g.user['id']): return err('Dokumen tidak ditemukan.', 404)
    return send_from_directory(UPLOADS, fn)

@app.get('/api/laporan')
@auth('admin')
def laporan():
    w, a = ['1=1'], []
    for kol, op, key in (('p.status', '=', 'status'), ('p.tanggal', '>=', 'dari'), ('p.tanggal', '<=', 'sampai'), ('p.ruang', '=', 'ruang')):
        if request.args.get(key): w.append(f'{kol}{op}?'); a.append(request.args[key])
    rows = q(SEL + 'WHERE ' + ' AND '.join(w) + ' ORDER BY p.tanggal DESC, p.kode DESC', *a)
    return jsonify(total=len(rows), data=[{'kode': p['kode'], 'tanggal': p['tanggal'], 'jam': jam(p['mulai'], p['selesai']), 'ruang': f"D1.{p['ruang']}", 'peminjam': p['unama'],
                     'organisasi': p['organisasi'], 'kegiatan': p['kegiatan'], 'status': p['status'], 'verifikator': p['vnama']} for p in rows])

@app.get('/api/dashboard')
@auth('admin')
def dashboard():
    t = hari_ini().isoformat(); buka = {r['nomor'] for r in q('SELECT nomor FROM ruangan WHERE dapat_dipinjam=1')}
    jam_pakai, ruang_pakai = 0, set()
    for b in q('SELECT ruang,mulai,selesai FROM blok WHERE tanggal=? OR (tanggal IS NULL AND hari=?)', t, hari_ini().weekday()): ruang_pakai.add(b['ruang']); jam_pakai += b['selesai'] - b['mulai']
    for p in q("SELECT ruang,mulai,selesai FROM peminjaman WHERE tanggal=? AND status='disetujui'", t): ruang_pakai.add(p['ruang']); jam_pakai += p['selesai'] - p['mulai']
    per = {r['ruang']: r['n'] for r in q("SELECT ruang, COUNT(*) AS n FROM peminjaman WHERE status='disetujui' GROUP BY ruang")}
    return jsonify(total=q1('SELECT COUNT(*) AS n FROM peminjaman')['n'], menunggu=q1("SELECT COUNT(*) AS n FROM peminjaman WHERE status='menunggu'")['n'],
                   ruangTerpakai=len(ruang_pakai & buka), ruangTotal=len(buka), okupansi=min(100, round(jam_pakai * 100 / max(1, len(buka) * 11))), perRuangan=[per.get(n, 0) for n in range(301, 331)])

# ---------------- sajikan frontend (supaya cukup 1 perintah) ----------------
@app.get('/')
def home(): return send_from_directory(ROOT, 'index.html')
@app.get('/<path:p>')
def statis(p):
    if re.fullmatch(r'[\w\-]+\.html|(css|js)/[\w\-.]+', p): return send_from_directory(ROOT, p)
    return err('Halaman atau endpoint tidak ditemukan.', 404)

init_db()
if __name__ == '__main__':
    print('\nBackend jalan → buka http://localhost:8000\n')
    app.run(host='127.0.0.1', port=8000, debug=False)
