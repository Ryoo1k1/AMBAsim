/* ============================================================
   SATU-SATUNYA tempat frontend bicara dengan data.
   Mau pakai backend asli? Ubah 2 baris ini:
   ============================================================ */
const CONFIG = {
  PAKAI_BACKEND: true,                // true = pakai backend (folder backend/) | false = data dummy tanpa backend
  BASE_URL: 'http://localhost:8000',  // alamat server backend (tanpa /api di belakang)
};

const store = { get: (k, d) => JSON.parse(localStorage.getItem(k) || 'null') ?? d, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
const delay = v => new Promise(r => setTimeout(() => r(v), 120));
const fmtTgl = iso => new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

/* ---------- Pemanggil HTTP + penerjemah JSON backend -> format frontend ----------
   Kalau nama field backend beda dari API.md, UBAH DI SINI SAJA (bagian "adapter"). */
async function http(method, path, body, isForm) {
  const h = {}, t = localStorage.getItem('token');
  if (t) h.Authorization = 'Bearer ' + t;
  if (body && !isForm) h['Content-Type'] = 'application/json';
  const r = await fetch(CONFIG.BASE_URL + '/api' + path, { method, headers: h, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  if (r.status === 401 && t && path !== '/login') { localStorage.removeItem('token'); location.href = 'index.html'; }
  if (!r.ok) { let m = 'Terjadi kesalahan (' + r.status + ')'; try { m = (await r.json()).message || m; } catch (_) {} throw new Error(m); }
  return r.status === 204 ? null : r.json();
}
const S2 = { menunggu: 'wait', disetujui: 'ok', selesai: 'done', ditolak: 'no' };
const aRuang = x => ({ n: x.nomor, id: 'D1.' + x.nomor, nama: x.nama, kat: x.kategori, lbl: x.label || 'Kelas', ket: x.keterangan || '—', pinjam: x.dapat_dipinjam, st: !x.dapat_dipinjam ? 'lock' : x.status === 'terpakai' ? 'used' : 'ok' });
const aRiwayat = x => ({ id: x.kode, r: x.ruangan, tgl: fmtTgl(x.tanggal), jam: x.jam, keg: x.kegiatan, s: S2[x.status], cat: x.catatan_admin });
const aAntrean = x => ({ id: x.kode, nm: x.nama, nim: x.nim, r: x.ruangan, tgl: fmtTgl(x.tanggal).replace(/^\w+, /, ''), jam: x.jam, keg: x.kegiatan, org: x.organisasi, prodi: x.prodi, wa: x.wa, p: x.peserta, ago: x.diajukan });

const backend = {
  login: (role, username, password) => http('POST', '/login', { role, username, password }),            // -> {token, role}
  ruangan: async () => (await http('GET', '/ruangan')).map(aRuang),
  jadwal: async tgl => (await http('GET', '/jadwal?tanggal=' + tgl)).map(e => [e.ruang, e.mulai, e.selesai, e.teks, e.tipe]),
  riwayatSaya: async () => (await http('GET', '/peminjaman/saya')).map(aRiwayat),
  ajukan: (b, files) => { const f = new FormData(); Object.entries(b).forEach(([k, v]) => f.append(k, v)); Object.entries(files).forEach(([k, v]) => v && f.append(k, v)); return http('POST', '/peminjaman', f, true); },
  antrean: async () => (await http('GET', '/peminjaman?status=menunggu')).map(aAntrean),
  putuskan: (id, status, catatan) => http('PATCH', '/peminjaman/' + id, { status: status === 'ok' ? 'disetujui' : 'ditolak', catatan_admin: catatan }),
  setAkses: (nomor, dapat) => http('PATCH', '/ruangan/' + nomor, { dapat_dipinjam: dapat }),
  laporan: async st => { const r = await http('GET', '/laporan?status=' + ({ all: '', ok: 'disetujui', no: 'ditolak', wait: 'menunggu' })[st]);
    return { total: r.total, rows: r.data.map(x => [x.kode, x.tanggal.split('-').reverse().join('/'), x.jam, x.ruang, x.peminjam, x.organisasi, x.kegiatan, S2[x.status], x.verifikator || '—']) }; },
  dashboard: () => http('GET', '/dashboard'),
};

/* ---------- Mode dummy (tanpa backend) ---------- */
const dummy = {
  login: (role, u) => delay({ token: 'dummy-token', role: role === 'adm' ? 'admin' : 'mahasiswa' }),
  ruangan: () => delay(DUMMY_ROOMS),
  jadwal: () => delay(DUMMY_EVENTS),
  riwayatSaya: () => delay(store.get('riwayat', DUMMY_RIWAYAT)),
  ajukan: b => { const rm = DUMMY_ROOMS.find(r => r.n === b.ruang), l = store.get('riwayat', DUMMY_RIWAYAT);
    l.unshift({ id: 'PJM-2611-' + String(Date.now()).slice(-4), r: rm.id + ' · ' + rm.nama, tgl: 'Sel, 18 Nov 2026', jam: `${b.mulai}:00-${b.selesai}:00`, keg: b.kegiatan, s: 'wait' });
    store.set('riwayat', l); return delay({ ok: true }); },
  antrean: () => delay(DUMMY_ANTREAN),
  putuskan: () => delay({ ok: true }),
  setAkses: () => delay({ ok: true }),
  laporan: st => { const rows = DUMMY_LAPORAN.filter(r => st === 'all' || r[7] === st); return delay({ rows, total: st === 'all' ? 148 : rows.length }); },
  dashboard: () => delay({ total: 148, menunggu: 12, ruangTerpakai: 9, ruangTotal: 27, okupansi: 62, perRuangan: DUMMY_PER_ROOM }),
};

const API = CONFIG.PAKAI_BACKEND ? backend : dummy;
