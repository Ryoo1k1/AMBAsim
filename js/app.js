/* ============================================================
   AMBAsim — Logika Tampilan Semua Halaman (Mahasiswa & Admin)
   ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const page = document.body.dataset.page;
const app = $('#app');

let ROOMS = [];
let META = { today: '2026-11-18', now_hour: 10, now_label: '10:24', mode_demo: true };
let USER = store.get('user', null);
let ADMIN_PENDING = 0;
let activeBlobUrls = [];

const PRODI_LIST = [
  'S1 Informatika',
  'S1 Matematika',
  'S1 Statistika',
  'S1 Biologi',
  'S1 Kimia',
  'S1 Fisika',
  'S1 Farmasi',
];

const HARI_NAMA = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

const STATUS = {
  wait: ['Menunggu Verifikasi', 'b-wait', '●'],
  ok: ['Disetujui', 'b-ok', '✓'],
  no: ['Ditolak', 'b-no', '✕'],
  done: ['Disetujui · Selesai', 'b-ok', '✓'],
};

const esc = s =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const badge = k => {
  const st = STATUS[k] || STATUS.wait;
  return `<span class="badge ${st[1]}">${st[2]} ${st[0]}</span>`;
};

let toastTimer = null;
const toast = (t, isErr = false) => {
  const e = $('#toast');
  e.textContent = t;
  e.style.background = isErr ? '#991b1b' : '#0f172a';
  e.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    e.style.display = 'none';
  }, 3000);
};

const go = u => {
  location.href = u;
};

const initials = name =>
  String(name || 'US')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('') || 'US';

const logout = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('role');
  localStorage.removeItem('user');
  go('index.html');
};

const qsParam = k => new URLSearchParams(location.search).get(k);

const addDays = (iso, delta) => {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + delta);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/* ===== Modal ===== */
function closeModal() {
  const m = $('#modal-root');
  if (m) m.remove();
  activeBlobUrls.forEach(u => URL.revokeObjectURL(u));
  activeBlobUrls = [];
}

function openModal(innerHtml, maxWidth = 760) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.id = 'modal-root';
  wrap.className = 'modal-backdrop no-print';
  wrap.innerHTML = `<div class="modal-box" style="width:min(${maxWidth}px, 100%)">${innerHtml}</div>`;
  wrap.onclick = e => {
    if (e.target === wrap) closeModal();
  };
  document.body.appendChild(wrap);
  return wrap;
}

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

async function openDocModal(kode, jenis, label) {
  try {
    const { blob, type } = await API.suratBlob(kode, jenis);
    const url = URL.createObjectURL(blob);
    activeBlobUrls.push(url);
    const isPdf = type.includes('pdf') || (blob.type && blob.type.includes('pdf'));
    const filename = `${kode}_surat_${jenis}.${isPdf ? 'pdf' : 'jpg'}`;
    openModal(
      `<div class="row sp" style="margin-bottom:14px">
        <div><h2>${esc(label)}</h2><div class="mut">${esc(kode)} · Pratinjau dokumen</div></div>
        <div class="row">
          <a class="btn p sm" href="${url}" download="${esc(filename)}">Unduh Berkas</a>
          <button class="btn sm" id="m-close">Tutup</button>
        </div>
      </div>
      <div style="border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#f1f5f9">
        ${
          isPdf
            ? `<iframe src="${url}" style="width:100%;height:68vh;border:0;display:block"></iframe>`
            : `<img src="${url}" alt="${esc(label)}" style="max-width:100%;max-height:68vh;display:block;margin:0 auto">`
        }
      </div>
      <div class="mut" style="margin-top:8px;font-size:12px">Jika pratinjau tidak tampil otomatis pada peramban tertentu, gunakan tombol <b>Unduh Berkas</b> di atas.</div>`,
      860
    );
    $('#m-close').onclick = closeModal;
  } catch (er) {
    toast(er.message, true);
  }
}

function downloadCSV(filename, headers, rows) {
  const csvCell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const lines = [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ===== Layout Shells ===== */
const NAV = [
  ['beranda', 'Beranda'],
  ['jadwal', 'Cek Jadwal & Ruangan'],
  ['riwayat', 'Riwayat Peminjaman'],
  ['profil', 'Profil Mahasiswa'],
];

const ADM = [
  ['dashboard', 'Dashboard'],
  ['verifikasi', 'Verifikasi Peminjaman'],
  ['ruangan', 'Kelola Ruangan D1 Lt. 3'],
  ['blokir', 'Jadwal Rutin / Blokir'],
  ['laporan', 'Rekapitulasi Laporan'],
];

const student = body => {
  const u = USER || { nama: 'Mahasiswa', username: '—' };
  return `<header class="nav no-print">
    <div class="row" style="cursor:pointer" onclick="go('beranda.html')">
      <div class="logo">🎓</div>
      <div class="t">Peminjaman Ruangan<div class="mut" style="font-weight:400;font-size:12px">FMIPA · Gedung D1 Lt. 3</div></div>
    </div>
    <nav>${NAV.map(([h, t]) => `<a href="${h}.html" class="${h === page || (page === 'pengajuan' && h === 'jadwal') ? 'on' : ''}">${t}</a>`).join('')}</nav>
    <div class="row">
      <a href="profil.html" class="row" style="color:inherit;text-decoration:none" title="Profil & Pengaturan">
        <div class="av">${esc(initials(u.nama))}</div>
        <div style="line-height:1.2"><b>${esc(u.nama)}</b><div class="mut" style="font-size:12px">${esc(u.username)}</div></div>
      </a>
      <button class="btn sm no-print" id="btn-logout-stu" title="Keluar dari akun">Keluar</button>
    </div>
  </header>
  <main class="wrap">${body}</main>`;
};

const bindStudentShell = () => {
  const btn = $('#btn-logout-stu');
  if (btn) btn.onclick = logout;
};

const admin = (title, sub, body, act = '') => {
  const u = USER || { nama: 'Admin Sarpras', prodi: 'Staf Sarpras FMIPA' };
  return `<div class="adm">
    <aside class="side no-print">
      <div class="row" style="margin-bottom:14px;padding:4px 6px">
        <div class="logo">🎓</div>
        <div><b style="color:var(--navy)">Admin Ruangan</b><div class="mut" style="font-size:12px">FMIPA · Gedung D1 Lt. 3</div></div>
      </div>
      ${ADM.map(
        ([h, t]) =>
          `<a href="${h}.html" class="nav-item ${h === page ? 'on' : ''}"><span>${t}</span>${
            h === 'verifikasi' ? `<span class="pill" id="adm-pending-pill" style="${ADMIN_PENDING > 0 ? '' : 'display:none'}">${ADMIN_PENDING}</span>` : ''
          }</a>`
      ).join('')}
      <div class="card g" style="margin-top:auto;padding:12px;gap:10px">
        <div class="row" style="gap:10px;min-width:0">
          <div class="av">${esc(initials(u.nama))}</div>
          <div style="min-width:0"><b style="display:block;font-size:13px">${esc(u.nama)}</b><div class="mut" style="font-size:11px">${esc(u.prodi || 'Staf Sarpras FMIPA')}</div></div>
        </div>
        <button class="btn sm" id="btn-logout-adm" style="width:100%">Keluar dari Akun</button>
      </div>
    </aside>
    <section class="main">
      <div class="top">
        <div><h1>${title}</h1><div class="mut">${sub}</div></div>
        <div class="row no-print">${act}</div>
      </div>
      ${body}
    </section>
  </div>`;
};

const bindAdminShell = () => {
  const btn = $('#btn-logout-adm');
  if (btn) btn.onclick = logout;
};

const updateAdminPill = count => {
  ADMIN_PENDING = Math.max(0, count);
  const pill = $('#adm-pending-pill');
  if (!pill) return;
  pill.textContent = ADMIN_PENDING;
  pill.style.display = ADMIN_PENDING > 0 ? 'inline-block' : 'none';
};

const grid = (cls = '', clickable = false) =>
  `<div class="rooms ${cls}">${ROOMS.map(r => {
    const tip = `${r.id} · ${r.nama}${r.aktif ? ' — ' + r.aktif : !r.pinjam ? ' — ' + r.ket : ' — Tersedia'}`;
    return `<div class="rm s-${r.st}" ${clickable ? `data-room-tile="${r.n}"` : ''} title="${esc(tip)}">${
      r.st === 'lock' ? '🔒' : '●'
    } ${r.n}<small>${esc(r.lbl)}</small></div>`;
  }).join('')}</div>`;

/* ===== Halaman ===== */
const P = {
  async index() {
    let role = 'mhs';
    const existingRole = localStorage.getItem('role');
    const existingTok = localStorage.getItem('token');

    app.innerHTML = `<div class="login">
      <div class="lf">
        <div class="row"><div class="logo" style="background:#fff;color:var(--navy)">🎓</div><b>FMIPA · Sarpras</b></div>
        <div class="mut" style="color:#bfdbfe;letter-spacing:.06em;font-weight:700">GEDUNG D1 · LANTAI 3</div>
        <h1>Sistem Peminjaman Ruangan FMIPA</h1>
        <p style="color:#dbeafe;max-width:440px;font-size:15px">Cek ketersediaan 30 ruangan secara real-time, ajukan peminjaman, dan unggah surat dalam satu tempat — tanpa antre ke Tata Usaha.</p>
        <div class="row wrap-row">
          ${[
            ['27', 'Ruang dapat dipinjam'],
            ['07.00–18.00', 'Jam layanan'],
            ['1×24 jam', 'Estimasi verifikasi'],
          ]
            .map(
              ([a, b]) =>
                `<div class="card" style="background:#ffffff1a;border-color:#ffffff33;color:#fff;padding:12px 16px"><b style="font-size:18px">${a}</b><div class="mut" style="color:#bfdbfe">${b}</div></div>`
            )
            .join('')}
        </div>
      </div>
      <div class="lr">
        <form id="f">
          ${
            existingTok && existingRole
              ? `<div class="row sp" style="background:#ecfdf5;border:1px solid #a7f3d0;padding:10px 14px;border-radius:10px;color:#047857;font-size:13px">
                  <span>Sesi aktif sebagai <b>${esc(USER?.nama || existingRole)}</b></span>
                  <a href="${existingRole === 'admin' ? 'dashboard.html' : 'beranda.html'}">Lanjutkan →</a>
                </div>`
              : ''
          }
          <div class="seg">
            <button type="button" class="on" data-r="mhs">Mahasiswa</button>
            <button type="button" data-r="adm">Admin</button>
          </div>
          <div>
            <h1>Selamat datang kembali</h1>
            <p class="mut">Masuk untuk mengelola peminjaman ruanganmu.</p>
          </div>
          <button type="button" class="btn" id="btn-sso">🔑 Masuk dengan SSO Kampus (Demo Cepat)</button>
          <div class="mut" style="text-align:center">atau masuk manual</div>
          <label>NIM / Username / Email Institusi
            <input id="u" placeholder="2208107010042 atau dewi.lestari" required value="2208107010042">
          </label>
          <label>Kata Sandi
            <input type="password" id="pw" value="password12" required>
          </label>
          <div class="row sp">
            <label style="display:flex;gap:8px;grid:none;font-weight:500"><input type="checkbox" checked style="width:auto"> Ingat saya</label>
            <a href="#" id="btn-forgot">Lupa kata sandi?</a>
          </div>
          <button class="btn p" id="btn-submit" style="padding:11px 16px">Masuk</button>
          <div class="mut" style="background:#eff6ff;padding:12px 14px;border-radius:10px;color:var(--navy);font-size:12px">
            <b>Akun Demo (sandi: <code>password12</code>):</b><br>
            Mahasiswa: <code>2208107010042</code> (Rizky) · <code>2108108010021</code> (Nabila)<br>
            Admin: <code>dewi.lestari</code> · <code>hendra.s</code>
          </div>
        </form>
      </div>
    </div>`;

    if (CONFIG.PAKAI_BACKEND) {
      API.meta().catch(() => {});
    }

    const doLogin = async (rRole, username, password) => {
      const btn = $('#btn-submit');
      btn.disabled = true;
      btn.textContent = 'Memproses...';
      const coldTimer = setTimeout(() => {
        if (btn.disabled) btn.textContent = 'Menghubungkan server (mohon tunggu)...';
      }, 3000);
      try {
        const res = await API.login(rRole, username, password);
        clearTimeout(coldTimer);
        localStorage.setItem('token', res.token);
        localStorage.setItem('role', res.role);
        store.set('user', {
          nama: res.nama,
          username: res.username || username,
          email: res.email || '',
          prodi: res.prodi || '',
          wa: res.wa || '',
          role: res.role,
        });
        go(res.role === 'admin' ? 'dashboard.html' : 'beranda.html');
      } catch (er) {
        clearTimeout(coldTimer);
        toast(er.message, true);
        btn.disabled = false;
        btn.textContent = 'Masuk';
      }
    };

    app.querySelectorAll('.seg button').forEach(b => {
      b.onclick = () => {
        role = b.dataset.r;
        app.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
        $('#u').value = role === 'adm' ? 'dewi.lestari' : '2208107010042';
        $('#pw').value = 'password12';
      };
    });

    $('#btn-sso').onclick = () => {
      const demoAccounts =
        role === 'adm'
          ? [
              ['dewi.lestari', 'Dewi Lestari', 'Staf Sarpras FMIPA'],
              ['hendra.s', 'Hendra S.', 'Staf Sarpras FMIPA'],
            ]
          : [
              ['2208107010042', 'Rizky Pratama', 'S1 Informatika'],
              ['2108108010021', 'Nabila Putri', 'S1 Matematika'],
              ['2308104010007', 'M. Fadhil', 'S1 Statistika'],
            ];
      openModal(
        `<div class="row sp" style="margin-bottom:14px">
          <div><h2>Simulasi SSO Kampus</h2><div class="mut">Pilih akun ${role === 'adm' ? 'Admin Sarpras' : 'Mahasiswa FMIPA'} untuk masuk instan</div></div>
          <button class="btn sm" id="sso-close">Tutup</button>
        </div>
        <div class="g" style="gap:10px">
          ${demoAccounts
            .map(
              ([un, nm, sub]) => `<button type="button" class="card row sp" data-sso="${esc(un)}" style="cursor:pointer;text-align:left;padding:14px 16px">
                <div><b>${esc(nm)}</b><div class="mut">${esc(un)} · ${esc(sub)}</div></div>
                <span class="btn p sm">Masuk →</span>
              </button>`
            )
            .join('')}
        </div>`,
        480
      );
      $('#sso-close').onclick = closeModal;
      $$('[data-sso]').forEach(btn => {
        btn.onclick = () => {
          closeModal();
          doLogin(role, btn.dataset.sso, 'password12');
        };
      });
    };

    $('#btn-forgot').onclick = e => {
      e.preventDefault();
      openModal(
        `<div class="row sp" style="margin-bottom:12px">
          <h2>Bantuan Akses & Kata Sandi</h2>
          <button class="btn sm" id="fg-close">Tutup</button>
        </div>
        <p style="margin-bottom:10px">Untuk akun institusi resmi, pemulihan kata sandi dilakukan melalui portal <b>SSO Universitas</b> atau loket <b>Tata Usaha / Sarpras FMIPA (Gedung D1 Lt. 1)</b>.</p>
        <div class="card" style="background:#eff6ff;border-color:#bfdbfe;padding:14px">
          <b>Untuk keperluan presentasi / pengujian lokal:</b><br>
          Seluruh akun contoh menggunakan kata sandi <code>password12</code>.
        </div>`,
        480
      );
      $('#fg-close').onclick = closeModal;
    };

    $('#f').onsubmit = e => {
      e.preventDefault();
      doLogin(role, $('#u').value.trim(), $('#pw').value);
    };
  },

  async beranda() {
    const recent = (await API.riwayatSaya()).slice(0, 3);
    const bc = { wait: '#f59e0b', ok: '#10b981', done: '#10b981', no: '#ef4444' };
    const firstName = (USER?.nama || 'Mahasiswa').split(' ')[0];
    const openCnt = ROOMS.filter(r => r.pinjam).length;
    const availNow = ROOMS.filter(r => r.st === 'ok').length;
    const usedNow = ROOMS.filter(r => r.st === 'used').length;
    const lockNow = ROOMS.filter(r => r.st === 'lock').length;

    const hourOpts = (from, to, def) =>
      Array.from({ length: to - from + 1 }, (_, i) => from + i)
        .map(h => `<option value="${h}" ${h === def ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`)
        .join('');

    app.innerHTML = student(`
      <div class="hero">
        <div style="opacity:.9">${esc(fmtTglPanjang(META.today))}</div>
        <h1 style="margin:6px 0">Halo, ${esc(firstName)}! Butuh ruangan untuk kegiatanmu?</h1>
        <div style="opacity:.92">${openCnt} dari ${ROOMS.length} ruangan di Gedung D1 Lantai 3 dapat dipinjam.</div>
        <form class="card" id="quick-search">
          <label>Tanggal<input type="date" id="qs-tgl" value="${esc(META.today)}" min="${esc(META.today)}"></label>
          <label>Jam Mulai<select id="qs-m">${hourOpts(7, 17, 13)}</select></label>
          <label>Jam Selesai<select id="qs-s">${hourOpts(8, 18, 15)}</select></label>
          <button class="btn p" style="padding:11px 20px;white-space:nowrap">Cek Ketersediaan →</button>
        </form>
      </div>
      <div class="row sp" style="margin:28px 0 12px">
        <div><h2>Pengajuan Terakhir</h2><div class="mut">Status ${recent.length} pengajuan terbaru kamu</div></div>
        <a href="riwayat.html">Lihat semua riwayat →</a>
      </div>
      <div class="g" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
        ${
          recent.length
            ? recent
                .map(
                  x => `<div class="card pc" data-recent="${esc(x.id)}" style="border-left-color:${bc[x.s]};cursor:pointer">
                    <div class="row sp"><span class="mut">${esc(x.id)}</span>${badge(x.s)}</div>
                    <h2 style="margin:10px 0 4px">${esc(x.r)}</h2>
                    <div class="mut">${esc(x.keg)}</div>
                    <div class="mut" style="margin-top:8px">📅 ${esc(x.tgl)} · 🕐 ${esc(x.jam)}</div>
                  </div>`
                )
                .join('')
            : '<div class="card mut">Belum ada pengajuan peminjaman. Mulai cek jadwal untuk mengajukan ruangan.</div>'
        }
      </div>
      <div class="card" style="margin-top:24px">
        <div class="row sp wrap-row" style="margin-bottom:14px">
          <div>
            <h2>Ketersediaan Gedung D1 Lantai 3 — Hari Ini</h2>
            <div class="mut">Status per pukul ${esc(META.now_label)} WIB · klik kotak ruangan untuk lihat jadwal detail</div>
          </div>
          <div class="legend">
            <span><i class="swatch s-ok"></i>${availNow} Tersedia</span>
            <span><i class="swatch s-used"></i>${usedNow} Terpakai</span>
            <span><i class="swatch s-lock"></i>${lockNow} Tidak Dapat Dipinjam</span>
          </div>
        </div>
        ${grid('', true)}
      </div>
    `);
    bindStudentShell();

    $('#quick-search').onsubmit = e => {
      e.preventDefault();
      const tgl = $('#qs-tgl').value || META.today;
      const m = +$('#qs-m').value;
      const s = +$('#qs-s').value;
      if (s <= m) return toast('Jam selesai harus lebih besar dari jam mulai', true);
      if (s - m > 4) return toast('Durasi maksimal adalah 4 jam per pengajuan', true);
      go(`jadwal.html?tanggal=${encodeURIComponent(tgl)}&mulai=${m}&selesai=${s}`);
    };

    $$('[data-recent]').forEach(el => {
      el.onclick = () => go(`riwayat.html?kode=${encodeURIComponent(el.dataset.recent)}`);
    });

    $$('[data-room-tile]').forEach(el => {
      el.onclick = () => {
        const no = +el.dataset.roomTile;
        const rm = ROOMS.find(r => r.n === no);
        if (rm && !rm.pinjam) return toast(`${rm.id}: ${rm.ket}`, true);
        go(`jadwal.html?ruang=${no}`);
      };
    });
  },

  async jadwal() {
    let activeDate = qsParam('tanggal') || META.today;
    let activeMonth = activeDate.slice(0, 7);
    let viewMode = 'matriks'; // 'matriks' | 'kartu'
    let catFilter = 'all';
    let searchQ = qsParam('ruang') || '';
    let EVENTS = [];
    let MONTH_MAP = {};
    let sel = null; // { room, s, e } (e is inclusive hour index: e.g. 13..14 means 13:00-15:00)

    const paramM = +(qsParam('mulai') || 0);
    const paramS = +(qsParam('selesai') || 0);
    let onlyFreeQuery = Boolean(paramM >= 7 && paramS > paramM && paramS <= 18);

    const loadDay = async tgl => {
      activeDate = tgl;
      if (tgl.slice(0, 7) !== activeMonth) {
        activeMonth = tgl.slice(0, 7);
        MONTH_MAP = (await API.jadwalBulan(activeMonth)).hari || {};
      }
      EVENTS = await API.jadwal(tgl);
      sel = null;
      // Jika ada parameter dari Quick Search Beranda, pilih slot otomatis jika cocok & tersedia
      if (searchQ && paramM >= 7 && paramS > paramM && paramS <= 18 && paramS - paramM <= 4) {
        const rm = ROOMS.find(r => r.n === +searchQ);
        if (rm && rm.pinjam && activeDate >= META.today) {
          const conflict = EVENTS.some(ev => ev[0] === rm.n && paramM < ev[2] && ev[1] < paramS);
          const past = activeDate === META.today && paramM < META.now_hour;
          if (!conflict && !past) sel = { room: rm.n, s: paramM, e: paramS - 1 };
        }
      }
      render();
    };

    const loadMonth = async bulan => {
      activeMonth = bulan;
      MONTH_MAP = (await API.jadwalBulan(bulan)).hari || {};
      renderCalendar();
    };

    MONTH_MAP = (await API.jadwalBulan(activeMonth)).hari || {};
    EVENTS = await API.jadwal(activeDate);

    const evAt = (n, h) => EVENTS.find(e => e[0] === n && h >= e[1] && h < e[2]);
    const isPastSlot = h => activeDate < META.today || (activeDate === META.today && h < META.now_hour);

    const catCount = key => {
      if (key === 'all') return ROOMS.length;
      if (key === 'kelas') return ROOMS.filter(r => r.kat === 'Ruang Kelas').length;
      if (key === 'rapat') return ROOMS.filter(r => r.kat === 'Ruang Rapat').length;
      if (key === 'lab') return ROOMS.filter(r => r.kat === 'Ruang Lab Komputer').length;
      return 0;
    };

    const filterRooms = () =>
      ROOMS.filter(r => {
        if (onlyFreeQuery) {
          if (!r.pinjam) return false;
          if (EVENTS.some(ev => ev[0] === r.n && paramM < ev[2] && ev[1] < paramS)) return false;
        }
        if (catFilter === 'kelas' && r.kat !== 'Ruang Kelas') return false;
        if (catFilter === 'rapat' && r.kat !== 'Ruang Rapat') return false;
        if (catFilter === 'lab' && r.kat !== 'Ruang Lab Komputer') return false;
        if (searchQ.trim()) {
          const q = searchQ.trim().toLowerCase();
          return (r.id + ' ' + r.n + ' ' + r.nama).toLowerCase().includes(q);
        }
        return true;
      });

    const H = Array.from({ length: 11 }, (_, i) => 7 + i);

    app.innerHTML = student(`
      <div class="row sp wrap-row" style="margin-bottom:16px">
        <div>
          <div class="mut" style="margin-bottom:4px"><a href="beranda.html" style="font-weight:500;color:var(--mut)">Beranda</a> / Cek Jadwal &amp; Ruangan</div>
          <h1>Kalender &amp; Jadwal Ruangan</h1>
          <p class="mut">Gedung D1 · Lantai 3 · Ruang 301–330. Pilih tanggal pada kalender, lalu klik slot hijau untuk memesan (maks. 4 jam).</p>
        </div>
        <div class="seg" style="width:auto;min-width:180px">
          <button type="button" class="on" data-view="matriks">Matriks</button>
          <button type="button" data-view="kartu">Kartu</button>
        </div>
      </div>

      <div class="jadwal-top">
        <div class="card" id="cal-card"></div>
        <div class="card" id="sum-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px"></div>
      </div>

      <div class="card">
        <div class="row sp wrap-row" style="margin-bottom:12px">
          <div>
            <h2 id="sched-title"></h2>
            <div class="mut">Sumbu vertikal: Ruang 301–330 · Sumbu horizontal: 07:00–18:00</div>
          </div>
          <div class="row">
            <button class="btn sm" id="btn-prev-day">‹ Sebelumnya</button>
            <button class="btn sm" id="btn-today">Hari Ini</button>
            <button class="btn sm" id="btn-next-day">Berikutnya ›</button>
          </div>
        </div>
        <div id="sched-body"></div>
      </div>
      <div class="bar" id="bar" style="display:none"></div>
    `);
    bindStudentShell();

    const renderCalendar = () => {
      const [yy, mm] = activeMonth.split('-').map(Number);
      const first = new Date(yy, mm - 1, 1);
      const monthLabel = first.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
      const daysInMonth = new Date(yy, mm, 0).getDate();
      const startOffset = (first.getDay() + 6) % 7; // Senin = 0
      const prevMonthDays = new Date(yy, mm - 1, 0).getDate();

      let cells = '';
      for (let i = startOffset - 1; i >= 0; i--) {
        cells += `<button type="button" class="cal-day out" disabled>${prevMonthDays - i}</button>`;
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${yy}-${String(mm).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const info = MONTH_MAP[iso] || { level: 'longgar' };
        const dots =
          info.level === 'padat'
            ? '<i class="dot-r"></i><i class="dot-r"></i><i class="dot-r"></i>'
            : info.level === 'sedang'
            ? '<i class="dot-a"></i><i class="dot-a"></i>'
            : '<i class="dot-g"></i>';
        const cls = ['cal-day', iso === activeDate ? 'sel' : '', iso === META.today ? 'today' : ''].filter(Boolean).join(' ');
        cells += `<button type="button" class="${cls}" data-cal-day="${iso}"><span>${d}</span><span class="cal-dots">${dots}</span></button>`;
      }
      const totalCells = startOffset + daysInMonth;
      const tail = (7 - (totalCells % 7)) % 7;
      for (let d = 1; d <= tail; d++) {
        cells += `<button type="button" class="cal-day out" disabled>${d}</button>`;
      }

      $('#cal-card').innerHTML = `
        <div class="cal-head">
          <button type="button" class="cal-btn" id="cal-prev" title="Bulan sebelumnya">‹</button>
          <b style="font-size:15px;text-transform:capitalize">${esc(monthLabel)}</b>
          <button type="button" class="cal-btn" id="cal-next" title="Bulan berikutnya">›</button>
        </div>
        <div class="cal-grid" style="margin-bottom:6px">
          ${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(d => `<div class="cal-dow">${d}</div>`).join('')}
        </div>
        <div class="cal-grid">${cells}</div>
        <div class="row mut" style="margin-top:12px;font-size:11px;gap:14px;border-top:1px solid var(--line);padding-top:10px">
          <span class="row" style="gap:5px"><i class="dot-g" style="width:6px;height:6px;border-radius:50%;display:inline-block"></i> Longgar</span>
          <span class="row" style="gap:5px"><i class="dot-a" style="width:6px;height:6px;border-radius:50%;display:inline-block"></i> Sedang</span>
          <span class="row" style="gap:5px"><i class="dot-r" style="width:6px;height:6px;border-radius:50%;display:inline-block"></i> Padat</span>
        </div>
      `;

      $('#cal-prev').onclick = () => {
        const d = new Date(yy, mm - 2, 1);
        loadMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      };
      $('#cal-next').onclick = () => {
        const d = new Date(yy, mm, 1);
        loadMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      };
      $$('[data-cal-day]').forEach(btn => {
        btn.onclick = () => loadDay(btn.dataset.calDay);
      });
    };

    const renderSummary = () => {
      const borrowable = ROOMS.filter(r => r.pinjam);
      const lockedCnt = ROOMS.length - borrowable.length;
      const busyRooms = new Set(EVENTS.filter(e => borrowable.some(r => r.n === e[0])).map(e => e[0]));
      const emptyAllDay = borrowable.length - busyRooms.size;
      const waitCnt = EVENTS.filter(e => e[4] === 'wait').length;

      $('#sum-card').innerHTML = `
        <div>
          <h2>Ringkasan ${esc(fmtTglPanjang(activeDate))}</h2>
          <div class="mut">${
            activeDate < META.today
              ? 'Tanggal sudah berlalu (hanya mode lihat jadwal)'
              : 'Tanggal aktif dipilih dari kalender · maks. 4 jam per pengajuan'
          }</div>
        </div>
        <div class="kpi4">
          <div class="kpi-box" style="background:#ecfdf5;border-color:#d1fae5;color:#047857"><div class="num">${emptyAllDay}</div><div class="lbl">Ruang kosong seharian</div></div>
          <div class="kpi-box" style="background:#fef2f2;border-color:#fee2e2;color:#b91c1c"><div class="num">${busyRooms.size}</div><div class="lbl">Ruang memiliki jadwal</div></div>
          <div class="kpi-box" style="background:#fffbeb;border-color:#fef3c7;color:#b45309"><div class="num">${waitCnt}</div><div class="lbl">Menunggu verifikasi</div></div>
          <div class="kpi-box" style="background:#f1f5f9;border-color:#e2e8f0;color:#334155"><div class="num">${lockedCnt}</div><div class="lbl">Tidak dapat dipinjam</div></div>
        </div>
        <div class="row sp wrap-row" style="gap:10px">
          <div class="pill-tabs">
            ${[
              ['all', `Semua (${catCount('all')})`],
              ['kelas', `Ruang Kelas (${catCount('kelas')})`],
              ['rapat', `Ruang Rapat (${catCount('rapat')})`],
              ['lab', `Lab Komputer (${catCount('lab')})`],
            ]
              .map(([k, lbl]) => `<button type="button" class="pill-tab ${catFilter === k ? 'on' : ''}" data-cat="${k}">${lbl}</button>`)
              .join('')}
            ${
              paramM >= 7 && paramS > paramM
                ? `<button type="button" class="pill-tab ${onlyFreeQuery ? 'on' : ''}" id="btn-free-filter">Kosong ${String(paramM).padStart(2, '0')}:00–${String(paramS).padStart(2, '0')}:00</button>`
                : ''
            }
          </div>
          <input id="room-q" value="${esc(searchQ)}" placeholder="🔍 Cari nomor ruangan, cth. 315" style="max-width:240px;padding:7px 12px;font-size:13px">
        </div>
        <div class="legend">
          <span><i class="swatch" style="background:#ecfdf5;border-color:#a7f3d0"></i>Tersedia</span>
          <span><i class="swatch" style="background:#fef2f2;border-color:#fca5a5"></i>Terpakai</span>
          <span><i class="swatch" style="background:#fffbeb;border-color:#fbbf24"></i>Menunggu Verifikasi</span>
          <span><i class="swatch" style="background:#f1f5f9;border-color:#cbd5e1"></i>Tidak Dapat Dipinjam</span>
          <span><i class="swatch" style="background:var(--blue);border-color:var(--blue)"></i>Slot Dipilih</span>
        </div>
      `;

      $$('[data-cat]').forEach(b => {
        b.onclick = () => {
          catFilter = b.dataset.cat;
          renderSummary();
          renderSchedule();
        };
      });
      if ($('#btn-free-filter')) {
        $('#btn-free-filter').onclick = () => {
          onlyFreeQuery = !onlyFreeQuery;
          renderSummary();
          renderSchedule();
        };
      }
      $('#room-q').oninput = e => {
        searchQ = e.target.value;
        renderSchedule();
      };
    };

    const renderBar = () => {
      const bar = $('#bar');
      if (!sel) {
        bar.style.display = 'none';
        bar.innerHTML = '';
        return;
      }
      const dur = sel.e - sel.s + 1;
      bar.style.display = 'flex';
      bar.innerHTML = `
        <div>
          <b>D1.${sel.room}</b> · ${esc(fmtTglPanjang(activeDate))} · ${String(sel.s).padStart(2, '0')}:00 – ${String(sel.e + 1).padStart(2, '0')}:00 WIB
          <span class="badge b-blue" style="margin-left:8px">${dur} slot (${dur} jam)</span>
        </div>
        <div class="row">
          <button class="btn sm" id="bar-cancel" style="background:transparent;color:#fff;border-color:#475569">Batalkan Pilihan</button>
          <button class="btn p sm" id="bar-next">Lanjut Pemesanan →</button>
        </div>`;
      $('#bar-cancel').onclick = () => {
        sel = null;
        renderSchedule();
        renderBar();
      };
      $('#bar-next').onclick = () => {
        store.set('draft', { room: sel.room, s: sel.s, e: sel.e + 1, tanggal: activeDate });
        go('pengajuan.html');
      };
    };

    const toggleSlot = (r, h) => {
      if (isPastSlot(h)) return toast('Slot waktu ini sudah berlalu.', true);
      if (!sel || sel.room !== r) {
        sel = { room: r, s: h, e: h };
      } else if (h === sel.e + 1) {
        if (h - sel.s >= 4) return toast('Maksimal 4 jam per pengajuan.', true);
        // Pastikan semua slot di antaranya kosong
        for (let x = sel.s; x <= h; x++) if (evAt(r, x)) return toast('Slot tidak berurutan karena terhalang jadwal lain.', true);
        sel.e = h;
      } else if (h === sel.s - 1) {
        if (sel.e - h >= 4) return toast('Maksimal 4 jam per pengajuan.', true);
        sel.s = h;
      } else if (h >= sel.s && h <= sel.e) {
        if (sel.s === sel.e) sel = null;
        else if (h === sel.s) sel.s = h + 1;
        else if (h === sel.e) sel.e = h - 1;
        else sel = { room: r, s: h, e: h };
      } else {
        sel = { room: r, s: h, e: h };
      }
      renderSchedule();
      renderBar();
    };

    const renderSchedule = () => {
      $('#sched-title').textContent = `Jadwal Harian — ${fmtTglPanjang(activeDate)}`;
      const list = filterRooms();
      if (!list.length) {
        $('#sched-body').innerHTML = '<div class="mut" style="padding:20px;text-align:center">Tidak ada ruangan yang cocok dengan filter atau pencarian.</div>';
        return;
      }

      if (viewMode === 'kartu') {
        $('#sched-body').innerHTML = `<div class="kartu-grid">${list
          .map(r => {
            const evs = EVENTS.filter(e => e[0] === r.n).sort((a, b) => a[1] - b[1]);
            const freeHours = r.pinjam ? H.filter(h => !evAt(r.n, h) && !isPastSlot(h)) : [];
            return `<div class="card" style="padding:16px">
              <div class="row sp" style="margin-bottom:6px">
                <div><b>${r.id}</b> ${!r.pinjam ? '🔒' : ''}<div class="mut" style="font-size:12px">${esc(r.nama)}</div></div>
                <span class="badge ${!r.pinjam ? 'b-lock' : evs.length ? 'b-wait' : 'b-ok'}">${
                  !r.pinjam ? 'Terkunci' : evs.length ? `${evs.length} Agenda` : 'Kosong'
                }</span>
              </div>
              ${
                !r.pinjam
                  ? `<div class="mut" style="margin-top:8px">${esc(r.ket)}</div>`
                  : `<div style="margin:10px 0;display:grid;gap:6px">
                      ${evs.map(e => `<div class="c ${e[4]}">${String(e[1]).padStart(2, '0')}:00–${String(e[2]).padStart(2, '0')}:00 · ${esc(e[3])}</div>`).join('')}
                    </div>
                    <div class="mut" style="font-size:11px;margin-bottom:6px">${
                      freeHours.length ? 'Klik jam tersedia untuk memesan:' : 'Tidak ada slot tersedia untuk dipesan.'
                    }</div>
                    <div class="row wrap-row" style="gap:5px">
                      ${freeHours
                        .map(h => {
                          const isSel = sel && sel.room === r.n && h >= sel.s && h <= sel.e;
                          return `<button type="button" class="slot-chip ${isSel ? 'sel' : ''}" data-slot-r="${r.n}" data-slot-h="${h}">${String(h).padStart(2, '0')}:00</button>`;
                        })
                        .join('')}
                    </div>`
              }
            </div>`;
          })
          .join('')}</div>`;
        $$('[data-slot-r]').forEach(b => {
          b.onclick = () => toggleSlot(+b.dataset.slotR, +b.dataset.slotH);
        });
        return;
      }

      // Matriks View (dengan pengelompokan sesuai Figma node 2-824)
      const groups = [
        ['RUANG KELAS & RAPAT · 301–321', r => r.n >= 301 && r.n <= 321],
        ['LAB KOMPUTER · 322–324', r => r.n >= 322 && r.n <= 324],
        ['RUANG KELAS · 325–330', r => r.n >= 325 && r.n <= 330],
      ];

      let rows = '';
      groups.forEach(([title, pred]) => {
        const sub = list.filter(pred);
        if (!sub.length) return;
        rows += `<div class="sec">${title}</div>`;
        sub.forEach(r => {
          rows += `<div class="r"><span>${r.id} ${!r.pinjam ? '🔒' : ''}</span><small>${esc(r.nama)}</small></div>`;
          if (!r.pinjam) {
            rows += `<div class="c lock" style="grid-column:span 11">🔒 ${
              r.permanen ? 'Tidak Dapat Dipinjam · ' + esc(r.nama) : esc(r.ket)
            }</div>`;
            return;
          }
          for (let h = 7; h < 18; h++) {
            const ev = evAt(r.n, h);
            if (ev) {
              if (h === ev[1] || (h === 7 && ev[1] < 7)) {
                const span = Math.min(18, ev[2]) - Math.max(7, ev[1]);
                rows += `<div class="c ${ev[4]}" style="grid-column:span ${span}" title="${esc(ev[3])} (${String(ev[1]).padStart(2, '0')}:00-${String(ev[2]).padStart(2, '0')}:00)">${esc(ev[3])}</div>`;
              }
              continue;
            }
            if (isPastSlot(h)) {
              rows += '<div class="c past" title="Waktu telah lewat"></div>';
            } else if (sel && sel.room === r.n && h >= sel.s && h <= sel.e) {
              rows += `<div class="c sel" data-r="${r.n}" data-h="${h}">✓ ${String(h).padStart(2, '0')}:00</div>`;
            } else {
              rows += `<div class="c free" data-r="${r.n}" data-h="${h}" title="Pilih D1.${r.n} pukul ${String(h).padStart(2, '0')}:00">+</div>`;
            }
          }
        });
      });

      // Indikator garis waktu merah saat melihat hari ini (sesuai garis 10:24 di Figma)
      let nowLineHtml = '';
      if (activeDate === META.today) {
        const [hh, mm] = (META.now_label || '10:24').split(':').map(Number);
        const fracHour = Math.min(18, Math.max(7, (hh || 10) + (mm || 0) / 60));
        const pct = ((fracHour - 7) / 11) * 100;
        nowLineHtml = `<div class="now-line" style="left:calc(169px + (100% - 169px) * ${(pct / 100).toFixed(4)})"><span class="now-pill">${esc(META.now_label)}</span></div>`;
      }

      $('#sched-body').innerHTML = `
        <div class="mxw">
          <div class="mx" id="mx">
            <div class="h first">RUANGAN</div>
            ${H.map(h => `<div class="h">${String(h).padStart(2, '0')}:00</div>`).join('')}
            ${rows}
            ${nowLineHtml}
          </div>
        </div>`;

      $('#mx').onclick = e => {
        const c = e.target.closest('[data-r]');
        if (!c) return;
        toggleSlot(+c.dataset.r, +c.dataset.h);
      };
    };

    const render = () => {
      renderCalendar();
      renderSummary();
      renderSchedule();
      renderBar();
    };

    $$('[data-view]').forEach(b => {
      b.onclick = () => {
        viewMode = b.dataset.view;
        $$('[data-view]').forEach(x => x.classList.toggle('on', x === b));
        renderSchedule();
      };
    });
    $('#btn-prev-day').onclick = () => loadDay(addDays(activeDate, -1));
    $('#btn-today').onclick = () => loadDay(META.today);
    $('#btn-next-day').onclick = () => loadDay(addDays(activeDate, 1));

    // Inisialisasi pilihan jika datang dari Beranda
    if (searchQ && paramM >= 7 && paramS > paramM && paramS <= 18 && paramS - paramM <= 4) {
      const rm = ROOMS.find(r => r.n === +searchQ);
      if (rm && rm.pinjam && activeDate >= META.today && !(activeDate === META.today && paramM < META.now_hour)) {
        const conflict = EVENTS.some(ev => ev[0] === rm.n && paramM < ev[2] && ev[1] < paramS);
        if (!conflict) sel = { room: rm.n, s: paramM, e: paramS - 1 };
      }
    }
    render();
  },

  async pengajuan() {
    const d = store.get('draft', { room: 314, s: 13, e: 15, tanggal: META.today });
    const tgl = d.tanggal || META.today;
    const rm = ROOMS.find(r => r.n === d.room) || ROOMS.find(r => r.pinjam) || ROOMS[0];
    const u = USER || { nama: 'Mahasiswa', username: '2208107010042', prodi: 'S1 Informatika', wa: '' };
    const prodis = Array.from(new Set([...PRODI_LIST, u.prodi].filter(Boolean)));
    const rebookHint = store.get('rebook_hint', null);
    if (rebookHint) store.del('rebook_hint');

    app.innerHTML = student(`
      <a href="jadwal.html?tanggal=${encodeURIComponent(tgl)}">← Kembali ke Jadwal Ruangan</a>
      <h1 style="margin-top:8px">Ajukan Peminjaman Ruangan</h1>
      <p class="mut" style="margin-bottom:16px">Pengajuan diverifikasi Bagian Sarpras maksimal 1×24 jam kerja.</p>
      <form class="two" id="f">
        <div class="card g">
          <h2>Data Diri Peminjam</h2>
          <div class="g" style="grid-template-columns:1fr 1fr">
            <label>Nama Lengkap 🔒<input readonly value="${esc(u.nama)}"></label>
            <label>NIM 🔒<input readonly value="${esc(u.username)}"></label>
            <label>Program Studi
              <select id="prd">${prodis.map(p => `<option ${p === u.prodi ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
            </label>
            <label>No. WhatsApp Aktif *<input id="wa" required value="${esc(u.wa || '')}" placeholder="cth. 0812-3456-7890"></label>
          </div>
          <label>Nama Ormawa / Kepanitiaan / Mata Kuliah *
            <input required id="org" value="${esc(rebookHint?.org || '')}" placeholder="cth. HIMATIF">
          </label>
          <label>Nama Kegiatan *
            <input required id="keg" value="${esc(rebookHint?.keg || '')}" placeholder="cth. Seminar Karier">
          </label>
          <div class="g" style="grid-template-columns:1fr 1fr">
            <label>Jumlah Peserta *<input id="pes" type="number" min="1" max="300" required value="${esc(rebookHint?.p || 45)}"></label>
            <label>Dosen Pembina<input id="dsn" value="${esc(rebookHint?.dsn && rebookHint.dsn !== '—' ? rebookHint.dsn : '')}" placeholder="Nama dosen (opsional)"></label>
          </div>
          <h2 style="margin-top:6px">Unggah Dokumen Surat</h2>
          <label>Surat Permohonan Peminjaman <span class="badge b-no" style="width:fit-content">Wajib · PDF/JPG/PNG ≤ 5 MB</span>
            <input type="file" id="fl" accept=".pdf,.jpg,.jpeg,.png" required>
            <span class="mut" id="fl-info"></span>
          </label>
          <label>Surat Izin Kegiatan <span class="badge b-lock" style="width:fit-content">Opsional · PDF/JPG/PNG ≤ 5 MB</span>
            <input type="file" id="fl2" accept=".pdf,.jpg,.jpeg,.png">
            <span class="mut" id="fl2-info"></span>
          </label>
          <div class="mut" id="er" style="color:#b91c1c;font-weight:600"></div>
          <label style="grid:none;display:flex;gap:10px;align-items:flex-start;background:#fffbeb;padding:12px 14px;border-radius:10px;border:1px solid #fde68a;font-weight:500">
            <input type="checkbox" required style="width:auto;margin-top:3px">
            <span>Saya bertanggung jawab atas kebersihan, ketertiban, dan keutuhan fasilitas <b>${esc(rm.id)}</b> selama kegiatan berlangsung, serta bersedia menanggung kerusakan yang terjadi.</span>
          </label>
        </div>
        <aside class="card g">
          <div class="row sp"><h2>Ringkasan Peminjaman</h2><a href="jadwal.html?tanggal=${encodeURIComponent(tgl)}">Ubah</a></div>
          <div style="background:#eff6ff;padding:14px;border-radius:10px">
            <h1 style="color:var(--navy)">${esc(rm.id)}</h1>
            <div class="mut">${esc(rm.nama)} · Gedung D1 Lt. 3</div>
          </div>
          <div class="row sp"><span class="mut">Tanggal</span><b>${esc(fmtTglPanjang(tgl))}</b></div>
          <div class="row sp"><span class="mut">Waktu</span><b>${String(d.s).padStart(2, '0')}:00 – ${String(d.e).padStart(2, '0')}:00 WIB</b></div>
          <div class="row sp"><span class="mut">Durasi</span><b>${d.e - d.s} jam</b></div>
          ${!rm.pinjam ? `<div class="note" style="margin:0">⚠ Ruangan ini tidak dapat dipinjam. Klik <b>Ubah</b> untuk memilih ruangan lain.</div>` : ''}
          <button class="btn p" id="btn-submit" ${!rm.pinjam ? 'disabled' : ''}>Ajukan Peminjaman</button>
          <div class="mut" style="text-align:center;font-size:12px">Status pengajuan dapat dipantau di menu Riwayat Peminjaman.</div>
        </aside>
      </form>
    `);
    bindStudentShell();

    const bindFileInfo = (inputId, infoId) => {
      $(inputId).onchange = () => {
        const f = $(inputId).files[0];
        $(infoId).textContent = f ? `Dipilih: ${f.name} (${(f.size / 1024 / 1024).toFixed(2)} MB)` : '';
      };
    };
    bindFileInfo('#fl', '#fl-info');
    bindFileInfo('#fl2', '#fl2-info');

    $('#f').onsubmit = async e => {
      e.preventDefault();
      $('#er').textContent = '';
      const f = $('#fl').files[0];
      const f2 = $('#fl2').files[0];
      if (!f) {
        $('#er').textContent = 'Surat permohonan wajib diunggah.';
        return;
      }
      if (f.size > 5 * 1024 * 1024 || (f2 && f2.size > 5 * 1024 * 1024)) {
        $('#er').textContent = 'Ukuran file melebihi 5 MB. Kompres file lalu unggah ulang.';
        return;
      }
      const btn = $('#btn-submit');
      btn.disabled = true;
      btn.textContent = 'Mengirim pengajuan...';
      const body = {
        ruang: rm.n,
        tanggal: tgl,
        mulai: d.s,
        selesai: d.e,
        prodi: $('#prd').value,
        wa: $('#wa').value.trim(),
        organisasi: $('#org').value.trim(),
        kegiatan: $('#keg').value.trim(),
        peserta: +$('#pes').value,
        dosen: $('#dsn').value.trim(),
      };
      try {
        const res = await API.ajukan(body, { surat_permohonan: f, surat_izin: f2 });
        store.del('draft');
        toast(`Pengajuan ${res.kode || ''} berhasil terkirim!`);
        setTimeout(() => go('riwayat.html'), 700);
      } catch (er) {
        $('#er').textContent = er.message;
        btn.disabled = false;
        btn.textContent = 'Ajukan Peminjaman';
      }
    };
  },

  async riwayat() {
    let tab = 'all';
    let q = '';
    let data = await API.riwayatSaya();
    const highlightKode = qsParam('kode');

    const openDetail = x => {
      openModal(
        `<div class="row sp" style="margin-bottom:14px">
          <div><div class="mut">${esc(x.id)} · Diajukan ${esc(x.ago || '')}</div><h2>${esc(x.keg)}</h2></div>
          ${badge(x.s)}
        </div>
        <div class="g" style="grid-template-columns:1fr 1fr;margin-bottom:14px">
          <div class="card" style="padding:14px">
            <div class="row sp"><span class="mut">Ruangan</span><b>${esc(x.r)}</b></div>
            <div class="row sp"><span class="mut">Tanggal</span><b>${esc(x.tgl)}</b></div>
            <div class="row sp"><span class="mut">Waktu</span><b>${esc(x.jam)}</b></div>
            <div class="row sp"><span class="mut">Durasi</span><b>${esc(x.durasi || '-')} jam</b></div>
          </div>
          <div class="card" style="padding:14px">
            <div class="row sp"><span class="mut">Organisasi</span><b>${esc(x.org)}</b></div>
            <div class="row sp"><span class="mut">Jumlah Peserta</span><b>${esc(x.p || '-')} orang</b></div>
            <div class="row sp"><span class="mut">Dosen Pembina</span><b>${esc(x.dsn)}</b></div>
            <div class="row sp"><span class="mut">Verifikator</span><b>${esc(x.ver || 'Menunggu')}</b></div>
          </div>
        </div>
        ${
          x.cat
            ? `<div class="note ${x.s === 'no' ? '' : 'ok-note'}" style="margin:0 0 14px">💬 <b>Catatan Admin:</b> ${esc(x.cat)}</div>`
            : ''
        }
        <div class="card" style="background:var(--bg);padding:14px;margin-bottom:16px">
          <b style="display:block;margin-bottom:8px">Dokumen Lampiran</b>
          <div class="row wrap-row">
            ${
              x.adaPerm
                ? `<button class="btn sm" id="m-perm">📄 Pratinjau Surat Permohonan</button>`
                : '<span class="mut">Tidak ada surat permohonan</span>'
            }
            ${x.adaIzin ? `<button class="btn sm" id="m-izin">📄 Pratinjau Surat Izin</button>` : ''}
          </div>
        </div>
        <div class="row sp">
          <div>
            ${x.s === 'wait' ? `<button class="btn no sm" id="m-cancel">Batalkan Pengajuan</button>` : ''}
            ${['ok', 'done'].includes(x.s) ? `<button class="btn ok sm" id="m-proof">Cetak / Unduh Bukti Peminjaman</button>` : ''}
          </div>
          <button class="btn sm" id="m-close">Tutup</button>
        </div>`
      );
      $('#m-close').onclick = closeModal;
      if ($('#m-perm')) $('#m-perm').onclick = () => openDocModal(x.id, 'permohonan', 'Surat Permohonan Peminjaman');
      if ($('#m-izin')) $('#m-izin').onclick = () => openDocModal(x.id, 'izin', 'Surat Izin Kegiatan');
      if ($('#m-proof')) $('#m-proof').onclick = () => openProof(x);
      if ($('#m-cancel')) {
        $('#m-cancel').onclick = async () => {
          try {
            await API.batalkan(x.id);
            data = data.filter(item => item.id !== x.id);
            closeModal();
            toast(`Pengajuan ${x.id} berhasil dibatalkan`);
            draw();
          } catch (er) {
            toast(er.message, true);
          }
        };
      }
    };

    const openProof = x => {
      openModal(
        `<div id="proof-sheet" style="padding:10px">
          <div class="row sp" style="border-bottom:2px solid var(--navy);padding-bottom:12px;margin-bottom:16px">
            <div>
              <div class="mut" style="font-weight:700;color:var(--navy)">FAKULTAS MATEMATIKA DAN ILMU PENGETAHUAN ALAM</div>
              <h2>BUKTI PERSETUJUAN PEMINJAMAN RUANGAN</h2>
              <div class="mut">Gedung D1 Lantai 3 · Bagian Sarana dan Prasarana</div>
            </div>
            <span class="badge b-ok">✓ DISETUJUI</span>
          </div>
          <div class="g" style="gap:8px;margin-bottom:16px">
            ${[
              ['Kode Booking', x.id],
              ['Peminjam', `${USER?.nama || ''} (${USER?.username || ''})`],
              ['Organisasi / Unit', x.org],
              ['Nama Kegiatan', x.keg],
              ['Ruangan', `${x.r} (Gedung D1 Lt. 3)`],
              ['Tanggal & Waktu', `${x.tgl} · ${x.jam} WIB`],
              ['Jumlah Peserta', `${x.p || '-'} orang`],
              ['Diverifikasi Oleh', x.ver || 'Admin Sarpras FMIPA'],
            ]
              .map(([k, v]) => `<div class="row sp" style="border-bottom:1px dashed var(--line);padding:6px 0"><span class="mut">${k}</span><b>${esc(v)}</b></div>`)
              .join('')}
          </div>
          ${x.cat ? `<div class="note ok-note" style="margin:0 0 14px">Catatan Sarpras: ${esc(x.cat)}</div>` : ''}
          <div class="mut" style="font-size:12px">Tunjukkan bukti ini kepada petugas pos satpam Gedung D1 saat pengambilan kunci ruangan.</div>
        </div>
        <div class="row sp no-print" style="margin-top:16px">
          <button class="btn sm" id="p-close">Tutup</button>
          <button class="btn p sm" id="p-print">🖨 Cetak / Simpan sebagai PDF</button>
        </div>`,
        640
      );
      $('#p-close').onclick = closeModal;
      $('#p-print').onclick = () => window.print();
    };

    const draw = () => {
      const f = data.filter(
        x =>
          (tab === 'all' || (tab === 'ok' ? ['ok', 'done'].includes(x.s) : x.s === tab)) &&
          (x.id + ' ' + x.keg + ' ' + x.r + ' ' + x.org).toLowerCase().includes(q)
      );
      const cnt = k => data.filter(x => k === 'all' || (k === 'ok' ? ['ok', 'done'].includes(x.s) : x.s === k)).length;
      $('#tb').innerHTML = [
        ['all', 'Semua'],
        ['wait', 'Menunggu Verifikasi'],
        ['ok', 'Disetujui'],
        ['no', 'Ditolak'],
      ]
        .map(([k, t]) => `<button data-k="${k}" class="${tab === k ? 'on' : ''}">${t} (${cnt(k)})</button>`)
        .join('');

      $('#bd').innerHTML =
        f
          .map(
            x => `<tr>
              <td class="nw"><b>${esc(x.id)}</b><div class="mut" style="font-size:11px">${esc(x.ago || '')}</div></td>
              <td><b>${esc(x.r)}</b><div class="mut">Gedung D1 Lt. 3</div></td>
              <td><b>${esc(x.tgl)}</b><div class="mut">${esc(x.jam)}</div></td>
              <td><b>${esc(x.keg)}</b><div class="mut">${esc(x.org)}</div></td>
              <td>${badge(x.s)}</td>
              <td>
                <div class="row wrap-row" style="gap:6px">
                  <button class="btn sm" data-det="${esc(x.id)}">Detail</button>
                  ${
                    x.s === 'no'
                      ? `<button class="btn p sm" data-rebook="${esc(x.id)}">Ajukan Ulang</button>`
                      : ['ok', 'done'].includes(x.s)
                      ? `<button class="btn ok sm" data-proof="${esc(x.id)}">Bukti</button>`
                      : ''
                  }
                </div>
              </td>
            </tr>${
              x.cat
                ? `<tr><td colspan="6" style="border:0;padding:0"><div class="note ${x.s === 'no' ? '' : 'ok-note'}">💬 ${esc(x.cat)}</div></td></tr>`
                : ''
            }`
          )
          .join('') || '<tr><td colspan="6" class="mut" style="text-align:center;padding:24px">Belum ada pengajuan yang cocok.</td></tr>';

      $$('#tb button').forEach(b => {
        b.onclick = () => {
          tab = b.dataset.k;
          draw();
        };
      });
      $$('[data-det]').forEach(b => {
        b.onclick = () => openDetail(data.find(x => x.id === b.dataset.det));
      });
      $$('[data-proof]').forEach(b => {
        b.onclick = () => openProof(data.find(x => x.id === b.dataset.proof));
      });
      $$('[data-rebook]').forEach(b => {
        b.onclick = () => {
          const item = data.find(x => x.id === b.dataset.rebook);
          if (item) store.set('rebook_hint', { org: item.org, keg: item.keg, p: item.p, dsn: item.dsn });
          go('jadwal.html');
        };
      });
    };

    app.innerHTML = student(`
      <div class="row sp wrap-row" style="margin-bottom:16px">
        <div>
          <h1>Riwayat Peminjaman</h1>
          <p class="mut">Pantau status pengajuan, lihat lampiran surat, dan unduh bukti peminjaman yang sudah disetujui.</p>
        </div>
        <a class="btn p" href="jadwal.html">+ Ajukan Peminjaman Baru</a>
      </div>
      <div class="card">
        <div class="tabs" id="tb"></div>
        <input id="q" placeholder="🔍 Cari kode booking, ruangan, atau kegiatan..." style="max-width:340px;margin-bottom:14px">
        <div style="overflow-x:auto">
          <table>
            <thead><tr><th>KODE BOOKING</th><th>RUANGAN</th><th>TANGGAL &amp; JAM</th><th>NAMA KEGIATAN</th><th>STATUS</th><th>AKSI</th></tr></thead>
            <tbody id="bd"></tbody>
          </table>
        </div>
      </div>
    `);
    bindStudentShell();
    $('#q').oninput = e => {
      q = e.target.value.toLowerCase();
      draw();
    };
    draw();

    if (highlightKode) {
      const target = data.find(x => x.id === highlightKode);
      if (target) openDetail(target);
    }
  },

  async profil() {
    const u = await API.me();
    USER = u;
    store.set('user', u);
    const riw = await API.riwayatSaya();
    const prodis = Array.from(new Set([...PRODI_LIST, u.prodi].filter(Boolean)));
    const waitCnt = riw.filter(x => x.s === 'wait').length;
    const okCnt = riw.filter(x => ['ok', 'done'].includes(x.s)).length;
    const noCnt = riw.filter(x => x.s === 'no').length;

    app.innerHTML = student(`
      <div class="row sp wrap-row" style="margin-bottom:18px">
        <div>
          <h1>Profil Mahasiswa</h1>
          <p class="mut">Kelola informasi kontak untuk keperluan verifikasi dan notifikasi peminjaman ruangan.</p>
        </div>
        <button class="btn no" id="btn-out">Keluar dari Akun</button>
      </div>
      <div class="two">
        <form class="card g" id="pf">
          <div class="row" style="gap:16px">
            <div class="av" style="width:54px;height:54px;font-size:18px">${esc(initials(u.nama))}</div>
            <div>
              <h2>${esc(u.nama)}</h2>
              <div class="mut">${esc(u.username)} · ${esc(u.email)}</div>
            </div>
          </div>
          <div class="g" style="grid-template-columns:1fr 1fr">
            <label>Nama Lengkap<input readonly value="${esc(u.nama)}"></label>
            <label>NIM<input readonly value="${esc(u.username)}"></label>
            <label>Email Institusi<input readonly value="${esc(u.email)}"></label>
            <label>Program Studi
              <select id="p-prd">${prodis.map(p => `<option ${p === u.prodi ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
            </label>
          </div>
          <label>No. WhatsApp Aktif *<input id="p-wa" required value="${esc(u.wa || '')}" placeholder="0812-xxxx-xxxx"></label>
          <div class="row sp">
            <span class="mut">Nomor WhatsApp otomatis diisikan pada formulir pengajuan baru.</span>
            <button class="btn p" id="p-save">Simpan Perubahan</button>
          </div>
        </form>
        <aside class="card g">
          <h2>Statistik Peminjaman Kamu</h2>
          <div class="row sp"><span class="mut">Total Pengajuan</span><b>${riw.length}</b></div>
          <div class="row sp"><span class="mut">Menunggu Verifikasi</span><span class="badge b-wait">${waitCnt}</span></div>
          <div class="row sp"><span class="mut">Disetujui / Selesai</span><span class="badge b-ok">${okCnt}</span></div>
          <div class="row sp"><span class="mut">Ditolak</span><span class="badge b-no">${noCnt}</span></div>
          <a class="btn p" href="jadwal.html" style="margin-top:8px">Ajukan Peminjaman Baru →</a>
        </aside>
      </div>
    `);
    bindStudentShell();
    $('#btn-out').onclick = logout;
    $('#pf').onsubmit = async e => {
      e.preventDefault();
      try {
        const updated = await API.updateMe({ prodi: $('#p-prd').value, wa: $('#p-wa').value.trim() });
        USER = updated;
        store.set('user', updated);
        toast('Profil berhasil diperbarui');
      } catch (er) {
        toast(er.message, true);
      }
    };
  },

  async dashboard() {
    const [D, antrean] = await Promise.all([API.dashboard(), API.antrean('menunggu')]);
    updateAdminPill(D.menunggu);
    const Q = antrean.slice(0, 5);
    const max = Math.max(5, ...D.perRuangan);

    app.innerHTML = admin(
      'Dashboard',
      `${fmtTglPanjang(META.today)} · Diperbarui ${META.now_label} WIB`,
      `<div class="g" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
        ${[
          ['Total Pengajuan Tercatat', D.total, `${D.disetujui ?? 0} disetujui · ${D.ditolak ?? 0} ditolak`],
          ['Menunggu Verifikasi', D.menunggu, `${D.menungguBesok ?? 0} di antaranya untuk besok`],
          ['Ruangan Terpakai Hari Ini', `${D.ruangTerpakai} / ${D.ruangTotal}`, 'Dari total ruangan yang dapat dipinjam'],
          ['Okupansi D1 Lt. 3 Hari Ini', `${D.okupansi}%`, 'Persentase jam terpakai (07.00–18.00)'],
        ]
          .map(
            ([a, b, c]) => `<div class="card">
              <div class="mut">${a}</div>
              <h1 style="font-size:32px;margin:6px 0">${b}</h1>
              <div class="mut" style="font-size:12px">${c}</div>
            </div>`
          )
          .join('')}
      </div>

      <div class="g" style="grid-template-columns:2fr 1fr;margin:18px 0;align-items:start">
        <div class="card">
          <div class="row sp" style="margin-bottom:10px">
            <div><h2>Antrean Pengajuan Terbaru</h2><div class="mut">Urut berdasarkan waktu masuk</div></div>
            <a href="verifikasi.html">Lihat semua (${D.menunggu}) →</a>
          </div>
          <div style="overflow-x:auto">
            <table>
              <thead><tr><th>PEMOHON</th><th>RUANGAN &amp; JADWAL</th><th>KEGIATAN</th><th>MASUK</th><th></th></tr></thead>
              <tbody>
                ${
                  Q.map(
                    x => `<tr>
                      <td><b>${esc(x.nm)}</b><div class="mut">${esc(x.nim)}</div></td>
                      <td><b>${esc(x.r)} · ${esc(x.tgl)}</b><div class="mut">${esc(x.jam)}</div></td>
                      <td>${esc(x.keg)}</td>
                      <td class="mut">${esc(x.ago)}</td>
                      <td><a class="btn sm" href="verifikasi.html?kode=${encodeURIComponent(x.id)}">Review</a></td>
                    </tr>`
                  ).join('') || '<tr><td colspan="5" class="mut">Tidak ada pengajuan menunggu verifikasi.</td></tr>'
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <h2>Status Ruangan Saat Ini</h2>
          <div class="mut" style="margin-bottom:12px">Pukul ${esc(META.now_label)} WIB · Ruang 301–330</div>
          ${grid('compact', true)}
        </div>
      </div>

      <div class="card">
        <div class="row sp wrap-row" style="margin-bottom:10px">
          <div>
            <h2>Peminjaman Disetujui per Ruangan</h2>
            <div class="mut">Total ${D.disetujui ?? 0} peminjaman disetujui · ${esc(D.topRuang || 'D1.304 Ruang Rapat')} paling sering dipinjam</div>
          </div>
        </div>
        <div class="chart-wrap">
          <div class="chart">
            ${D.perRuangan
              .map((v, i) => {
                const isMax = v > 0 && v === Math.max(...D.perRuangan);
                const hPct = v > 0 ? Math.max(8, Math.round((v / max) * 100)) : 2;
                return `<div class="chart-col" title="D1.${301 + i}: ${v}x disetujui">
                  ${v > 0 ? `<span style="font-size:10px;font-weight:700;color:var(--mut)">${v}</span>` : ''}
                  <div class="chart-bar ${isMax ? 'hi' : v === 0 ? 'zero' : ''}" style="height:${hPct}%"></div>
                </div>`;
              })
              .join('')}
          </div>
          <div class="chart-lbls">${D.perRuangan.map((_, i) => `<span>${String(i + 1).padStart(2, '0')}</span>`).join('')}</div>
        </div>
      </div>`,
      '<a class="btn p" href="blokir.html">+ Blokir Jadwal</a>'
    );
    bindAdminShell();

    $$('[data-room-tile]').forEach(el => {
      el.onclick = () => go(`ruangan.html`);
    });
  },

  async verifikasi() {
    let items = await API.antrean('');
    const targetKode = qsParam('kode');
    let tab = 'wait';
    let cur = 0;

    if (targetKode) {
      const idx = items.findIndex(x => x.id === targetKode);
      if (idx !== -1) {
        tab = items[idx].st === 'done' ? 'ok' : items[idx].st;
      }
    }

    const matchTab = (item, t) => (t === 'ok' ? ['ok', 'done'].includes(item.st) : item.st === t);
    let initialJumpDone = false;

    const draw = () => {
      const pendingCount = items.filter(i => i.st === 'wait').length;
      updateAdminPill(pendingCount);

      const list = items.filter(x => matchTab(x, tab));
      if (!initialJumpDone && targetKode) {
        initialJumpDone = true;
        const foundIdx = list.findIndex(x => x.id === targetKode);
        if (foundIdx >= 0) cur = foundIdx;
      }
      const x = list[cur] || list[0];

      $('#l').innerHTML =
        `<div class="tabs" style="margin:0;padding:0 14px">
          ${[
            ['wait', 'Menunggu'],
            ['ok', 'Disetujui'],
            ['no', 'Ditolak'],
          ]
            .map(([k, t]) => `<button data-k="${k}" class="${tab === k ? 'on' : ''}">${t} (${items.filter(i => matchTab(i, k)).length})</button>`)
            .join('')}
        </div>` +
        (list
          .map(
            (i, n) => `<div class="list ${i === x ? 'on' : ''}" data-n="${n}">
              <div class="row sp"><span class="mut" style="color:var(--blue);font-weight:700">${esc(i.id)}</span><span class="mut" style="font-size:11px">${esc(i.ago)}</span></div>
              <b style="display:block;margin:2px 0">${esc(i.nm)} · ${esc(i.org)}</b>
              <div class="mut" style="font-size:12px">${esc(i.r)} · ${esc(i.tgl)} · ${esc(i.jam)}</div>
              ${i.bentrok && i.st === 'wait' ? `<div style="color:#b91c1c;font-size:11px;font-weight:600;margin-top:4px">⚠ Bentrok jadwal</div>` : ''}
            </div>`
          )
          .join('') || '<div class="list mut">Tidak ada pengajuan pada kategori ini.</div>');

      if (!x) {
        $('#d').innerHTML = '<div class="mut" style="padding:20px">Pilih pengajuan di sebelah kiri untuk melihat rincian.</div>';
      } else {
        const conflictBanner =
          x.st === 'wait'
            ? x.bentrok
              ? `<div class="badge b-no" style="display:block;padding:12px 14px;margin-bottom:16px;border-radius:10px">⚠ Konflik jadwal terdeteksi — bentrok dengan "${esc(x.bentrok)}".</div>`
              : `<div class="badge b-ok" style="display:block;padding:12px 14px;margin-bottom:16px;border-radius:10px">✓ Tidak ada bentrok jadwal — slot ${esc(x.jam)} di ${esc(x.r)} masih kosong.</div>`
            : '';

        $('#d').innerHTML = `
          <div class="row sp wrap-row">
            <h1>${esc(x.id)} ${badge(x.st)}</h1>
            <span class="mut">Diajukan ${esc(x.ago)}</span>
          </div>
          <div class="g" style="grid-template-columns:1fr 1fr;margin:16px 0">
            <div class="card" style="padding:16px">
              <h2 style="margin-bottom:10px">Data Peminjam</h2>
              ${[
                ['Nama', x.nm],
                ['NIM', x.nim],
                ['Prodi', x.prodi],
                ['WhatsApp', x.wa],
                ['Organisasi', x.org],
              ]
                .map(([a, b]) => `<div class="row sp" style="padding:4px 0"><span class="mut">${a}</span><b>${esc(b)}</b></div>`)
                .join('')}
            </div>
            <div class="card" style="padding:16px">
              <h2 style="margin-bottom:10px">Rincian Jadwal</h2>
              ${[
                ['Ruangan', `${x.r}${x.rNama ? ' · ' + x.rNama : ''}`],
                ['Tanggal', x.tgl],
                ['Waktu', `${x.jam} WIB`],
                ['Kegiatan', x.keg],
                ['Peserta', `${x.p} orang`],
                ['Dosen Pembina', x.dsn || '—'],
              ]
                .map(([a, b]) => `<div class="row sp" style="padding:4px 0"><span class="mut">${a}</span><b style="text-align:right">${esc(b)}</b></div>`)
                .join('')}
            </div>
          </div>
          ${conflictBanner}
          <div class="card" style="background:var(--bg);margin-bottom:16px;padding:14px 16px">
            <div class="row sp wrap-row">
              <div>
                <b>Dokumen Lampiran Peminjam</b>
                <div class="mut" style="font-size:12px">${esc(x.permNama || 'Surat Permohonan')}</div>
              </div>
              <div class="row">
                ${x.adaPerm ? `<button class="btn sm p" id="v-perm">📄 Pratinjau Surat Permohonan</button>` : '<span class="mut">Tidak ada surat permohonan</span>'}
                ${x.adaIzin ? `<button class="btn sm" id="v-izin">📄 Pratinjau Surat Izin</button>` : ''}
              </div>
            </div>
          </div>
          ${
            x.st === 'wait'
              ? `<label>Catatan Admin <span class="mut" style="font-weight:400">(wajib diisi jika menolak; opsional jika menyetujui)</span>
                  <textarea id="cat" rows="3" placeholder="cth. Kunci ruangan diambil di pos satpam Gedung D1."></textarea>
                </label>
                <div class="row sp wrap-row" style="margin-top:16px">
                  <span class="mut">Status langsung diperbarui pada Riwayat Peminjaman mahasiswa</span>
                  <div class="row">
                    <button class="btn no" id="tl">Tolak</button>
                    <button class="btn ok" id="st" ${x.bentrok ? 'disabled title="Tidak dapat disetujui karena bentrok"' : ''}>Setujui Peminjaman</button>
                  </div>
                </div>`
              : `<div class="note ${x.st === 'no' ? '' : 'ok-note'}" style="margin:0">
                  <b>Keputusan oleh ${esc(x.ver || 'Admin')}:</b> ${x.st === 'no' ? 'Ditolak' : 'Disetujui'}<br>
                  ${x.cat ? `Catatan: ${esc(x.cat)}` : 'Tidak ada catatan tambahan.'}
                </div>`
          }
        `;

        if ($('#v-perm')) $('#v-perm').onclick = () => openDocModal(x.id, 'permohonan', 'Surat Permohonan Peminjaman');
        if ($('#v-izin')) $('#v-izin').onclick = () => openDocModal(x.id, 'izin', 'Surat Izin Kegiatan');

        if (x.st === 'wait') {
          const decide = async s => {
            const cat = $('#cat').value.trim();
            if (s === 'no' && !cat) {
              $('#cat').style.borderColor = 'var(--red)';
              $('#cat').focus();
              return toast('Isi catatan admin dulu untuk menolak pengajuan', true);
            }
            try {
              const res = await API.putuskan(x.id, s, cat);
              x.st = s;
              x.stDec = s === 'ok' ? 'disetujui' : 'ditolak';
              x.cat = cat || null;
              x.ver = res.verifikator || USER?.nama || 'Admin';
              cur = 0;
              toast(s === 'ok' ? `Pengajuan ${x.id} disetujui` : `Pengajuan ${x.id} ditolak`);
              draw();
            } catch (er) {
              toast(er.message, true);
            }
          };
          $('#st').onclick = () => decide('ok');
          $('#tl').onclick = () => decide('no');
        }
      }

      $$('#l .tabs button').forEach(b => {
        b.onclick = () => {
          tab = b.dataset.k;
          cur = 0;
          draw();
        };
      });
      $$('.list[data-n]').forEach(e => {
        e.onclick = () => {
          cur = +e.dataset.n;
          draw();
        };
      });
    };

    app.innerHTML = admin(
      'Verifikasi Peminjaman',
      'Periksa data pemohon, potensi bentrok, dan surat permohonan sebelum menyetujui',
      '<div class="two" style="grid-template-columns:340px 1fr"><div class="card" style="padding:0;overflow:hidden" id="l"></div><div class="card" id="d"></div></div>'
    );
    bindAdminShell();
    draw();
  },

  async ruangan() {
    const updateCounts = () => {
      const can = ROOMS.filter(r => r.pinjam).length;
      const perm = ROOMS.filter(r => r.permanen).length;
      const temp = ROOMS.filter(r => !r.pinjam && !r.permanen).length;
      return `${ROOMS.length} ruangan · ${can} dapat dipinjam · ${perm} terkunci permanen · ${temp} dikunci sementara`;
    };

    const draw = () => {
      $('.top .mut').textContent = updateCounts();
      $('#t').innerHTML = ROOMS.map(
        r => `<tr style="${r.pinjam ? '' : 'background:var(--bg)'}">
          <td><b>${r.id}</b> ${!r.pinjam ? '🔒' : ''}</td>
          <td>${esc(r.nama)}</td>
          <td>${esc(r.kat)}</td>
          <td>
            <div class="row">
              <button class="tg ${r.pinjam ? 'on' : ''}" data-room="${r.n}" ${r.permanen ? 'disabled title="Ruangan ini terkunci permanen"' : ''} aria-label="Ubah akses ${r.id}"></button>
              <b style="color:${r.pinjam ? '#047857' : '#475569'}">${r.pinjam ? 'Dapat Dipinjam' : r.permanen ? 'Terkunci Permanen' : 'Dikunci Sementara'}</b>
            </div>
          </td>
          <td class="mut">${esc(r.ket)}</td>
        </tr>`
      ).join('');

      $$('.tg:not(:disabled)').forEach(b => {
        b.onclick = async () => {
          const nomor = +b.dataset.room;
          const r = ROOMS.find(x => x.n === nomor);
          if (!r) return;
          if (r.pinjam) {
            // Minta alasan penguncian sementara lewat modal rapi
            openModal(
              `<div class="row sp" style="margin-bottom:12px">
                <h2>Kunci Sementara ${esc(r.id)}</h2>
                <button class="btn sm" id="lk-close">Batal</button>
              </div>
              <form id="lk-form" class="g">
                <label>Keterangan Penguncian *
                  <input id="lk-ket" value="Dikunci sementara · Maintenance / Persiapan Acara" required>
                </label>
                <div class="row sp">
                  <span class="mut">Mahasiswa tidak dapat memilih ${esc(r.id)} selama terkunci.</span>
                  <button class="btn no">Kunci Ruangan</button>
                </div>
              </form>`,
              480
            );
            $('#lk-close').onclick = closeModal;
            $('#lk-form').onsubmit = async e => {
              e.preventDefault();
              try {
                await API.setAkses(nomor, false, $('#lk-ket').value.trim());
                ROOMS = await API.ruangan();
                closeModal();
                toast(`${r.id} dikunci sementara`);
                draw();
              } catch (er) {
                toast(er.message, true);
              }
            };
          } else {
            try {
              await API.setAkses(nomor, true);
              ROOMS = await API.ruangan();
              toast(`${r.id} dibuka kembali untuk peminjaman`);
              draw();
            } catch (er) {
              toast(er.message, true);
            }
          }
        };
      });
    };

    app.innerHTML = admin(
      'Manajemen Ruangan — Gedung D1 Lantai 3',
      updateCounts(),
      `<div class="card">
        <h2 style="margin-bottom:12px">Inventaris Ruangan <span class="badge b-lock">${ROOMS.length}</span></h2>
        <div style="overflow-x:auto">
          <table>
            <thead><tr><th>RUANG</th><th>NAMA RUANGAN</th><th>KATEGORI</th><th>STATUS AKSES PEMINJAMAN</th><th>KETERANGAN</th></tr></thead>
            <tbody id="t"></tbody>
          </table>
        </div>
      </div>`,
      `<button class="btn" id="btn-csv">Unduh Daftar (.csv)</button><a class="btn p" href="blokir.html">+ Tambah Jadwal Blokir Rutin</a>`
    );
    bindAdminShell();
    $('#btn-csv').onclick = () => {
      downloadCSV(
        'daftar_ruangan_d1_lt3.csv',
        ['Ruang', 'Nama Ruangan', 'Kategori', 'Dapat Dipinjam', 'Permanen', 'Keterangan'],
        ROOMS.map(r => [r.id, r.nama, r.kat, r.pinjam ? 'Ya' : 'Tidak', r.permanen ? 'Ya' : 'Tidak', r.ket])
      );
      toast('Daftar ruangan berhasil diunduh');
    };
    draw();
  },

  async blokir() {
    let blocks = await API.listBlok();
    const borrowable = ROOMS.filter(r => r.pinjam);

    const draw = () => {
      const rutin = blocks.filter(b => b.tanggal === null);
      const khusus = blocks.filter(b => b.tanggal !== null);

      $('#b-rutin').innerHTML =
        rutin
          .map(
            b => `<tr>
              <td><b>${esc(HARI_NAMA[b.hari] || '-')}</b></td>
              <td><b>${esc(b.ruangan)}</b></td>
              <td>${esc(b.jam)} WIB</td>
              <td>${esc(b.teks)}</td>
              <td><button class="btn no sm" data-del="${b.id}">Hapus</button></td>
            </tr>`
          )
          .join('') || '<tr><td colspan="5" class="mut">Belum ada jadwal kuliah rutin.</td></tr>';

      $('#b-khusus').innerHTML =
        khusus
          .map(
            b => `<tr>
              <td><b>${esc(fmtTgl(b.tanggal))}</b></td>
              <td><b>${esc(b.ruangan)}</b></td>
              <td>${esc(b.jam)} WIB</td>
              <td>${esc(b.teks)}</td>
              <td><button class="btn no sm" data-del="${b.id}">Hapus</button></td>
            </tr>`
          )
          .join('') || '<tr><td colspan="5" class="mut">Belum ada blokir tanggal khusus.</td></tr>';

      $$('[data-del]').forEach(btn => {
        btn.onclick = async () => {
          try {
            await API.hapusBlok(+btn.dataset.del);
            blocks = blocks.filter(x => x.id !== +btn.dataset.del);
            toast('Jadwal blokir dihapus');
            draw();
          } catch (er) {
            toast(er.message, true);
          }
        };
      });
    };

    const hourOpts = (from, to, def) =>
      Array.from({ length: to - from + 1 }, (_, i) => from + i)
        .map(h => `<option value="${h}" ${h === def ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`)
        .join('');

    app.innerHTML = admin(
      'Jadwal Rutin & Blokir Ruangan',
      'Kelola jadwal kuliah rutin mingguan dan pemblokiran tanggal khusus (ujian, perawatan, acara fakultas)',
      `<div class="card" style="margin-bottom:18px">
        <h2 style="margin-bottom:12px">+ Tambah Jadwal Rutin / Blokir Baru</h2>
        <form id="bf" class="g">
          <div class="g" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
            <label>Jenis Blokir
              <select id="b-tipe">
                <option value="rutin">Kuliah / Praktikum Rutin (Mingguan)</option>
                <option value="tanggal">Blokir Tanggal Khusus (Sekali)</option>
              </select>
            </label>
            <label>Ruangan
              <select id="b-ruang">${borrowable.map(r => `<option value="${r.n}">${esc(r.id)} · ${esc(r.nama)}</option>`).join('')}</select>
            </label>
            <label id="wrap-hari">Hari Rutin
              <select id="b-hari">${HARI_NAMA.map((h, i) => `<option value="${i}">${h}</option>`).join('')}</select>
            </label>
            <label id="wrap-tgl" style="display:none">Tanggal Khusus
              <input type="date" id="b-tgl" value="${esc(META.today)}">
            </label>
            <label>Jam Mulai<select id="b-m">${hourOpts(7, 17, 8)}</select></label>
            <label>Jam Selesai<select id="b-s">${hourOpts(8, 18, 10)}</select></label>
          </div>
          <div class="row wrap-row" style="align-items:end">
            <label style="flex:1">Keterangan Jadwal / Kegiatan *
              <input id="b-teks" required placeholder="cth. Kuliah · Struktur Data / Ujian Tengah Semester">
            </label>
            <button class="btn p" style="height:41px">Simpan Jadwal Blokir</button>
          </div>
        </form>
      </div>

      <div class="g" style="gap:18px">
        <div class="card">
          <h2 style="margin-bottom:10px">Jadwal Kuliah &amp; Praktikum Rutin (Mingguan)</h2>
          <div style="overflow-x:auto">
            <table><thead><tr><th>HARI</th><th>RUANGAN</th><th>JAM</th><th>KETERANGAN</th><th>AKSI</th></tr></thead><tbody id="b-rutin"></tbody></table>
          </div>
        </div>
        <div class="card">
          <h2 style="margin-bottom:10px">Blokir Tanggal Khusus</h2>
          <div style="overflow-x:auto">
            <table><thead><tr><th>TANGGAL</th><th>RUANGAN</th><th>JAM</th><th>KETERANGAN</th><th>AKSI</th></tr></thead><tbody id="b-khusus"></tbody></table>
          </div>
        </div>
      </div>`
    );
    bindAdminShell();

    $('#b-tipe').onchange = e => {
      const isRutin = e.target.value === 'rutin';
      $('#wrap-hari').style.display = isRutin ? 'grid' : 'none';
      $('#wrap-tgl').style.display = isRutin ? 'none' : 'grid';
    };

    $('#bf').onsubmit = async e => {
      e.preventDefault();
      const tipe = $('#b-tipe').value;
      const m = +$('#b-m').value;
      const s = +$('#b-s').value;
      if (s <= m) return toast('Jam selesai harus lebih besar dari jam mulai', true);
      try {
        await API.tambahBlok({
          tipe,
          ruang: +$('#b-ruang').value,
          hari: tipe === 'rutin' ? +$('#b-hari').value : undefined,
          tanggal: tipe === 'tanggal' ? $('#b-tgl').value : undefined,
          mulai: m,
          selesai: s,
          teks: $('#b-teks').value.trim(),
        });
        blocks = await API.listBlok();
        $('#b-teks').value = '';
        toast('Jadwal blokir berhasil ditambahkan');
        draw();
      } catch (er) {
        toast(er.message, true);
      }
    };

    draw();
  },

  async laporan() {
    let filter = { status: 'all', dari: '2026-10-01', sampai: '2026-11-30', ruang: '', q: '' };
    let lastReport = { total: 0, rows: [], summary: {} };

    const draw = async () => {
      const L = await API.laporan(filter);
      lastReport = L;
      const sum = L.summary || { total: L.total, disetujui: 0, ditolak: 0, menunggu: 0, total_jam: 0 };
      const pct = n => (sum.total ? Math.round((n * 100) / sum.total) : 0);

      $('#kpi-lap').innerHTML = [
        [sum.total, 'Total pengajuan (periode)', ''],
        [sum.disetujui, `Disetujui (${pct(sum.disetujui)}%)`, '#047857'],
        [sum.ditolak, `Ditolak (${pct(sum.ditolak)}%)`, '#b91c1c'],
        [sum.menunggu, `Menunggu (${pct(sum.menunggu)}%)`, '#b45309'],
        [`${sum.total_jam} jam`, 'Total jam disetujui', 'var(--navy)'],
      ]
        .map(([a, b, c]) => `<div class="card"><h1 style="color:${c}">${a}</h1><div class="mut">${b}</div></div>`)
        .join('');

      $('#t').innerHTML =
        L.rows
          .map(
            (r, i) => `<tr>
              <td>${i + 1}</td>
              <td class="nw"><b>${esc(r[0])}</b></td>
              <td class="nw">${esc(r[1])}</td>
              <td class="nw">${esc(r[2])}</td>
              <td class="nw">${esc(r[3])}</td>
              <td>${esc(r[4])}</td>
              <td>${esc(r[5])}</td>
              <td>${esc(r[6])}</td>
              <td>${badge(r[7])}</td>
              <td>${esc(r[8])}</td>
            </tr>`
          )
          .join('') || '<tr><td colspan="10" class="mut" style="text-align:center;padding:24px">Tidak ada data untuk filter ini.</td></tr>';

      $('#n').textContent = L.rows.length ? `Menampilkan 1–${L.rows.length} dari ${L.total} data cocok` : 'Menampilkan 0 data';
      $('#lap-periode').textContent = `Rekapitulasi Peminjaman Ruangan — Gedung D1 Lantai 3 · Periode ${fmtTglPendek(filter.dari)} s.d. ${fmtTglPendek(filter.sampai)}`;
    };

    app.innerHTML = admin(
      'Rekapitulasi Laporan',
      'Data peminjaman Gedung D1 Lantai 3 · siap difilter, dicetak, dan diekspor',
      `<div class="card no-print" style="margin-bottom:16px">
        <div class="g" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
          <label>Dari Tanggal<input type="date" id="f-dari" value="${filter.dari}"></label>
          <label>Sampai Tanggal<input type="date" id="f-sampai" value="${filter.sampai}"></label>
          <label>Ruangan
            <select id="f-ruang">
              <option value="">Semua Ruangan</option>
              ${ROOMS.map(r => `<option value="${r.n}">${esc(r.id)} · ${esc(r.nama)}</option>`).join('')}
            </select>
          </label>
          <label>Status
            <select id="f-st">
              <option value="all">Semua Status</option>
              <option value="ok">Disetujui</option>
              <option value="no">Ditolak</option>
              <option value="wait">Menunggu</option>
            </select>
          </label>
          <label>Cari<input id="f-q" placeholder="Kode / kegiatan / peminjam"></label>
        </div>
      </div>

      <div class="g" id="kpi-lap" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:16px"></div>

      <div class="card">
        <div class="row sp wrap-row">
          <div>
            <b>FAKULTAS MATEMATIKA DAN ILMU PENGETAHUAN ALAM</b>
            <div class="mut" id="lap-periode"></div>
          </div>
          <button class="btn no-print" onclick="print()">🖨 Cetak</button>
        </div>
        <div style="overflow-x:auto">
          <table style="margin-top:16px">
            <thead><tr><th>NO</th><th>KODE</th><th>TANGGAL</th><th>JAM</th><th>RUANG</th><th>PEMINJAM</th><th>ORGANISASI</th><th>KEGIATAN</th><th>STATUS</th><th>VERIFIKATOR</th></tr></thead>
            <tbody id="t"></tbody>
          </table>
        </div>
        <div class="mut" id="n" style="margin-top:12px"></div>
      </div>`,
      `<button class="btn" onclick="print()">Export PDF</button><button class="btn ok" id="btn-excel">Export Excel (.csv)</button>`
    );
    bindAdminShell();

    $('#f-dari').onchange = e => { filter.dari = e.target.value; draw(); };
    $('#f-sampai').onchange = e => { filter.sampai = e.target.value; draw(); };
    $('#f-ruang').onchange = e => { filter.ruang = e.target.value; draw(); };
    $('#f-st').onchange = e => { filter.status = e.target.value; draw(); };
    $('#f-q').oninput = e => { filter.q = e.target.value; draw(); };

    $('#btn-excel').onclick = () => {
      downloadCSV(
        `laporan_peminjaman_${filter.dari}_${filter.sampai}.csv`,
        ['No', 'Kode', 'Tanggal', 'Jam', 'Ruang', 'Peminjam', 'Organisasi', 'Kegiatan', 'Status', 'Verifikator'],
        lastReport.rows.map((r, i) => [i + 1, r[0], r[1], r[2], r[3], r[4], r[5], r[6], STATUS[r[7]]?.[0] || r[7], r[8]])
      );
      toast('Laporan CSV berhasil diunduh (siap dibuka di Excel)');
    };

    draw();
  },
};

/* ===== Bootstrap Halaman ===== */
(async () => {
  const adminPages = ['dashboard', 'verifikasi', 'ruangan', 'blokir', 'laporan'];
  const studentPages = ['beranda', 'jadwal', 'pengajuan', 'riwayat', 'profil'];

  try {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');

    if (page !== 'index') {
      if (!token) {
        go('index.html');
        return;
      }
      if (adminPages.includes(page) && role === 'mahasiswa') {
        go('beranda.html');
        return;
      }
      if (studentPages.includes(page) && role === 'admin') {
        go('dashboard.html');
        return;
      }
      const [metaData, meData, roomsData] = await Promise.all([API.meta(), API.me(), API.ruangan()]);
      META = metaData;
      USER = meData;
      store.set('user', meData);
      ROOMS = roomsData;

      if (adminPages.includes(page) && page !== 'dashboard') {
        try {
          const pending = await API.antrean('menunggu');
          ADMIN_PENDING = pending.length;
        } catch (_) {}
      }
    }

    await P[page]();
  } catch (er) {
    app.innerHTML = `<div class="wrap"><div class="card"><h2>Data gagal dimuat</h2><p class="mut" style="margin:8px 0 14px">${esc(
      er.message
    )}. Cek <code>PROD_API_URL</code> / <code>BASE_URL</code> di <code>js/api.js</code> dan pastikan server backend aktif (jika memakai hosting gratis, server mungkin sedang bangun dari cold start).</p><div class="row"><button class="btn" onclick="location.reload()">Muat Ulang</button><a class="btn p" href="index.html">Kembali ke Halaman Masuk</a></div></div></div>`;
  }
})();
