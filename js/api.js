/* ============================================================
   SATU-SATUNYA tempat frontend berkomunikasi dengan backend.
   ============================================================ */
// Jika frontend di-host terpisah (Netlify/Vercel/GitHub Pages), isi URL backend Render di sini,
// contoh: 'https://ambasim-api.onrender.com' (tanpa garis miring di akhir).
// Biarkan kosong ('') jika frontend & backend disajikan dari server yang sama.
const PROD_API_URL = '';

function resolveBaseUrl() {
  if (typeof window !== 'undefined' && window.AMBASIM_API_URL) {
    return String(window.AMBASIM_API_URL).replace(/\/+$/, '');
  }
  if (typeof location === 'undefined' || !location.protocol.startsWith('http')) {
    return 'http://localhost:8000';
  }
  const isLocalHost = ['localhost', '127.0.0.1'].includes(location.hostname);
  const isDevStaticPort = ['5500', '5501', '3000', '5173', '5174', '8080'].includes(location.port);
  if (isLocalHost) {
    return isDevStaticPort ? `http://${location.hostname}:8000` : location.origin;
  }
  return PROD_API_URL ? PROD_API_URL.replace(/\/+$/, '') : location.origin;
}

const CONFIG = {
  PAKAI_BACKEND: true, // true = pakai backend Flask (folder backend/) | false = data dummy
  BASE_URL: resolveBaseUrl(),
};

const store = {
  get: (k, d) => {
    try {
      const v = JSON.parse(localStorage.getItem(k) || 'null');
      return v === null ? d : v;
    } catch (_) {
      return d;
    }
  },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
  del: k => localStorage.removeItem(k),
};

const delay = v => new Promise(r => setTimeout(() => r(v), 100));

const fmtTgl = iso =>
  new Date(iso + 'T00:00:00')
    .toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    .replace(/\./g, '');

const fmtTglPanjang = iso =>
  new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const fmtTglPendek = iso =>
  new Date(iso + 'T00:00:00')
    .toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    .replace(/\./g, '');

async function http(method, path, body, isForm) {
  const h = {};
  const t = localStorage.getItem('token');
  if (t) h.Authorization = 'Bearer ' + t;
  if (body && !isForm) h['Content-Type'] = 'application/json';
  const r = await fetch(CONFIG.BASE_URL + '/api' + path, {
    method,
    headers: h,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  if (r.status === 401 && t && path !== '/login') {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('user');
    location.href = 'index.html';
    throw new Error('Sesi habis. Silakan masuk kembali.');
  }
  if (!r.ok) {
    let m = 'Terjadi kesalahan (' + r.status + ')';
    try {
      m = (await r.json()).message || m;
    } catch (_) {}
    throw new Error(m);
  }
  return r.status === 204 ? null : r.json();
}

async function httpBlob(path) {
  const h = {};
  const t = localStorage.getItem('token');
  if (t) h.Authorization = 'Bearer ' + t;
  const r = await fetch(CONFIG.BASE_URL + '/api' + path, { headers: h });
  if (!r.ok) {
    let m = 'Dokumen tidak ditemukan (' + r.status + ')';
    try {
      m = (await r.json()).message || m;
    } catch (_) {}
    throw new Error(m);
  }
  const blob = await r.blob();
  return { blob, type: r.headers.get('Content-Type') || blob.type };
}

const S2 = { menunggu: 'wait', disetujui: 'ok', selesai: 'done', ditolak: 'no' };

const aRuang = x => ({
  n: x.nomor,
  id: 'D1.' + x.nomor,
  nama: x.nama,
  kat: x.kategori,
  lbl: x.label || 'Kelas',
  ket: x.keterangan || '—',
  pinjam: x.dapat_dipinjam,
  permanen: Boolean(x.permanen),
  aktif: x.kegiatan_aktif || null,
  st: !x.dapat_dipinjam ? 'lock' : x.status === 'terpakai' ? 'used' : 'ok',
});

const aRiwayat = x => ({
  id: x.kode,
  ruangNo: x.ruang_nomor,
  r: x.ruangan,
  tglRaw: x.tanggal,
  tgl: fmtTgl(x.tanggal),
  jam: x.jam,
  durasi: x.durasi,
  org: x.organisasi || '—',
  keg: x.kegiatan,
  p: x.peserta,
  dsn: x.dosen || '—',
  s: S2[x.status],
  cat: x.catatan_admin,
  ver: x.verifikator,
  adaPerm: Boolean(x.ada_surat_permohonan),
  adaIzin: Boolean(x.ada_surat_izin),
  permNama: x.surat_permohonan_nama,
  izinNama: x.surat_izin_nama,
  ago: x.diajukan,
});

const aAntrean = x => ({
  id: x.kode,
  nm: x.nama,
  nim: x.nim,
  r: x.ruangan,
  rNama: x.ruangan_nama || '',
  tglRaw: x.tanggal,
  tgl: fmtTglPendek(x.tanggal),
  jam: x.jam,
  durasi: x.durasi,
  keg: x.kegiatan,
  org: x.organisasi,
  prodi: x.prodi,
  wa: x.wa,
  p: x.peserta,
  dsn: x.dosen || '—',
  ago: x.diajukan,
  st: S2[x.status] || 'wait',
  stDec: x.status_keputusan || x.status || 'menunggu',
  cat: x.catatan_admin,
  ver: x.verifikator,
  bentrok: x.bentrok || null,
  adaPerm: Boolean(x.ada_surat_permohonan),
  adaIzin: Boolean(x.ada_surat_izin),
  permNama: x.surat_permohonan_nama,
  izinNama: x.surat_izin_nama,
});

const backend = {
  meta: () => http('GET', '/meta'),
  login: (role, username, password) => http('POST', '/login', { role, username, password }),
  me: () => http('GET', '/me'),
  updateMe: body => http('PATCH', '/me', body),
  ruangan: async () => (await http('GET', '/ruangan')).map(aRuang),
  jadwal: async tgl => (await http('GET', '/jadwal?tanggal=' + tgl)).map(e => [e.ruang, e.mulai, e.selesai, e.teks, e.tipe]),
  jadwalBulan: bulan => http('GET', '/jadwal/bulan?bulan=' + bulan),
  riwayatSaya: async () => (await http('GET', '/peminjaman/saya')).map(aRiwayat),
  ajukan: (b, files) => {
    const f = new FormData();
    Object.entries(b).forEach(([k, v]) => f.append(k, v));
    Object.entries(files).forEach(([k, v]) => v && f.append(k, v));
    return http('POST', '/peminjaman', f, true);
  },
  batalkan: kode => http('DELETE', '/peminjaman/' + encodeURIComponent(kode)),
  antrean: async (status = '') => {
    const q = status ? '?status=' + encodeURIComponent(status) : '';
    return (await http('GET', '/peminjaman' + q)).map(aAntrean);
  },
  putuskan: (id, status, catatan) =>
    http('PATCH', '/peminjaman/' + encodeURIComponent(id), {
      status: status === 'ok' ? 'disetujui' : 'ditolak',
      catatan_admin: catatan,
    }),
  suratBlob: (kode, jenis) => httpBlob(`/peminjaman/${encodeURIComponent(kode)}/surat/${jenis}`),
  setAkses: (nomor, dapat, keterangan) =>
    http('PATCH', '/ruangan/' + nomor, { dapat_dipinjam: dapat, keterangan }),
  listBlok: () => http('GET', '/blok'),
  tambahBlok: body => http('POST', '/blok', body),
  hapusBlok: id => http('DELETE', '/blok/' + id),
  laporan: async (params = {}) => {
    const qs = new URLSearchParams();
    const mapSt = { all: '', ok: 'disetujui', no: 'ditolak', wait: 'menunggu' };
    if (params.status && mapSt[params.status]) qs.set('status', mapSt[params.status]);
    if (params.dari) qs.set('dari', params.dari);
    if (params.sampai) qs.set('sampai', params.sampai);
    if (params.ruang) qs.set('ruang', params.ruang);
    if (params.q) qs.set('q', params.q);
    const r = await http('GET', '/laporan' + (qs.toString() ? '?' + qs.toString() : ''));
    return {
      total: r.total,
      summary: r.summary,
      rows: r.data.map(x => [
        x.kode,
        x.tanggal.split('-').reverse().join('/'),
        x.jam,
        x.ruang,
        x.peminjam,
        x.organisasi,
        x.kegiatan,
        S2[x.status],
        x.verifikator || '—',
        x.durasi_jam,
      ]),
    };
  },
  dashboard: () => http('GET', '/dashboard'),
};

/* ---------- Mode dummy (tanpa backend) ---------- */
const dummy = {
  meta: () => delay(DUMMY_META),
  login: (role, u) =>
    delay({
      token: 'dummy-token',
      role: role === 'adm' ? 'admin' : 'mahasiswa',
      nama: role === 'adm' ? 'Dewi Lestari' : 'Rizky Pratama',
      username: u || (role === 'adm' ? 'dewi.lestari' : '2208107010042'),
      email: role === 'adm' ? 'dewi.lestari@fmipa.ac.id' : 'rizky@mhs.fmipa.ac.id',
      prodi: role === 'adm' ? 'Staf Sarpras FMIPA' : 'S1 Informatika',
      wa: '0812-3456-7890',
    }),
  me: () => delay(store.get('user', { nama: 'Rizky Pratama', username: '2208107010042', email: 'rizky@mhs.fmipa.ac.id', role: 'mahasiswa', prodi: 'S1 Informatika', wa: '0812-3456-7890' })),
  updateMe: b => {
    const u = Object.assign(store.get('user', {}), b);
    store.set('user', u);
    return delay(u);
  },
  ruangan: () => delay(DUMMY_ROOMS),
  jadwal: () => delay(DUMMY_EVENTS),
  jadwalBulan: bulan => delay({ bulan, hari: { '2026-11-18': { ruang_sibuk: 9, jam_sibuk: 24, menunggu: 2, level: 'padat' } } }),
  riwayatSaya: () => delay(store.get('riwayat', DUMMY_RIWAYAT)),
  ajukan: b => {
    const rm = DUMMY_ROOMS.find(r => r.n === b.ruang);
    const l = store.get('riwayat', DUMMY_RIWAYAT);
    const kode = 'PJM-2611-' + String(Date.now()).slice(-4);
    l.unshift({
      id: kode,
      ruangNo: b.ruang,
      r: rm.id + ' · ' + rm.nama,
      tglRaw: b.tanggal,
      tgl: fmtTgl(b.tanggal),
      jam: `${String(b.mulai).padStart(2, '0')}:00-${String(b.selesai).padStart(2, '0')}:00`,
      durasi: b.selesai - b.mulai,
      org: b.organisasi,
      keg: b.kegiatan,
      p: b.peserta,
      dsn: b.dosen || '—',
      s: 'wait',
      adaPerm: true,
      adaIzin: false,
      ago: 'baru saja',
    });
    store.set('riwayat', l);
    return delay({ kode, ok: true });
  },
  batalkan: kode => {
    const l = store.get('riwayat', DUMMY_RIWAYAT).filter(x => x.id !== kode);
    store.set('riwayat', l);
    return delay({ ok: true });
  },
  antrean: status => delay(DUMMY_ANTREAN.filter(x => !status || x.stDec === status)),
  putuskan: () => delay({ ok: true }),
  suratBlob: () => Promise.reject(new Error('Pratinjau surat membutuhkan mode backend aktif.')),
  setAkses: () => delay({ ok: true }),
  listBlok: () => delay([]),
  tambahBlok: () => delay({ ok: true }),
  hapusBlok: () => delay({ ok: true }),
  laporan: (params = {}) => {
    const st = params.status || 'all';
    const rows = DUMMY_LAPORAN.filter(r => st === 'all' || r[7] === st);
    return delay({
      rows,
      total: rows.length,
      summary: { total: DUMMY_LAPORAN.length, disetujui: 6, ditolak: 1, menunggu: 1, total_jam: 18 },
    });
  },
  dashboard: () =>
    delay({
      total: 25,
      disetujui: 16,
      ditolak: 2,
      menunggu: 7,
      menungguBesok: 1,
      ruangTerpakai: 9,
      ruangTotal: 26,
      okupansi: 42,
      perRuangan: DUMMY_PER_ROOM,
      topRuang: 'D1.304 Ruang Rapat',
    }),
};

const API = CONFIG.PAKAI_BACKEND ? backend : dummy;
