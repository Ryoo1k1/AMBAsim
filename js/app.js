/* ===== Data contoh (nanti bisa diganti API/backend) ===== */
const $ = (s, r = document) => r.querySelector(s);
const page = document.body.dataset.page, app = $('#app');
let ROOMS = []; // diisi dari API.ruangan() saat halaman dimuat
const STATUS = { wait: ['Menunggu Verifikasi', 'b-wait', '●'], ok: ['Disetujui', 'b-ok', '✓'], no: ['Ditolak', 'b-no', '✕'], done: ['Disetujui · Selesai', 'b-ok', '✓'] };
const badge = k => `<span class="badge ${STATUS[k][1]}">${STATUS[k][2]} ${STATUS[k][0]}</span>`;
const toast = t => { const e = $('#toast'); e.textContent = t; e.style.display = 'block'; setTimeout(() => e.style.display = 'none', 2500); };
const go = u => location.href = u;

/* ===== Layout ===== */
const NAV = [['beranda', 'Beranda'], ['jadwal', 'Cek Jadwal & Ruangan'], ['riwayat', 'Riwayat Peminjaman'], ['#', 'Profil Mahasiswa']];
const ADM = [['dashboard', 'Dashboard'], ['verifikasi', 'Verifikasi Peminjaman'], ['ruangan', 'Kelola Ruangan D1 Lt. 3'], ['#', 'Jadwal Rutin / Blokir'], ['laporan', 'Rekapitulasi Laporan']];
const student = body => `<header class="nav"><div class="row"><div class="logo">🎓</div><div class="t">Peminjaman Ruangan<div class="mut" style="font-weight:400">FMIPA · Gedung D1</div></div></div>
  <nav>${NAV.map(([h, t]) => `<a href="${h === '#' ? '#' : h + '.html'}" class="${(h === page || (page === 'pengajuan' && h === 'jadwal')) ? 'on' : ''}">${t}</a>`).join('')}</nav>
  <div class="row"><div class="av">RP</div><div><b>Rizky Pratama</b><div class="mut">2208107010042</div></div></div></header><main class="wrap">${body}</main>`;
const admin = (title, sub, body, act = '') => `<div class="adm"><aside class="side"><div class="row" style="margin-bottom:14px"><div class="logo">🎓</div><div><b style="color:var(--navy)">Admin Ruangan</b><div class="mut">FMIPA · Gedung D1 Lt. 3</div></div></div>
  ${ADM.map(([h, t]) => `<a href="${h === '#' ? '#' : h + '.html'}" class="${h === page ? 'on' : ''}">${t}${h === 'verifikasi' ? '<span class="pill">12</span>' : ''}</a>`).join('')}
  <div class="card row" style="margin-top:auto;padding:12px"><div class="av">DL</div><div><b>Dewi Lestari, S.Kom</b><div class="mut">Staf Sarpras FMIPA</div></div><a href="index.html" title="Keluar">⎋</a></div></aside>
  <section class="main"><div class="top"><div><h1>${title}</h1><div class="mut">${sub}</div></div><div class="row">${act}</div></div>${body}</section></div>`;
const grid = (cls = '') => `<div class="rooms ${cls}">${ROOMS.map(r => `<div class="rm s-${r.st}">${r.st === 'lock' ? '🔒' : r.st === 'used' ? '●' : '●'} ${r.n}<small>${r.lbl}</small></div>`).join('')}</div>`;

/* ===== Halaman ===== */
const P = {
  async index() {
    app.innerHTML = `<div class="login"><div class="lf"><div class="row"><div class="logo" style="background:#fff;color:var(--navy)">🎓</div><b>FMIPA</b></div><div class="mut" style="color:#bfdbfe">GEDUNG D1 · LANTAI 3</div>
    <h1>Sistem Peminjaman Ruangan FMIPA</h1><p style="color:#dbeafe;max-width:420px">Cek ketersediaan 30 ruangan, ajukan peminjaman, dan unggah surat dalam satu tempat — tanpa antre ke Tata Usaha.</p>
    <div class="row">${[['27', 'Ruang dapat dipinjam'], ['07.00–18.00', 'Jam layanan'], ['1×24 jam', 'Estimasi verifikasi']].map(([a, b]) => `<div class="card" style="background:#ffffff1a;border-color:#ffffff33;color:#fff;padding:12px"><b>${a}</b><div class="mut" style="color:#bfdbfe">${b}</div></div>`).join('')}</div></div>
    <div class="lr"><form id="f"><div class="seg"><button type="button" class="on" data-r="mhs">Mahasiswa</button><button type="button" data-r="adm">Admin</button></div>
    <div><h1>Selamat datang kembali</h1><p class="mut">Masuk untuk mengelola peminjaman ruanganmu.</p></div><button type="button" class="btn">Masuk dengan SSO Kampus</button>
    <div class="mut" style="text-align:center">atau masuk manual</div><label>NIM / Email Institusi<input id="u" placeholder="2208107010042 atau nama@mhs.fmipa.ac.id" required></label>
    <label>Kata Sandi<input type="password" id="pw" value="password12" required></label><div class="row sp"><label style="display:flex;gap:8px;grid:none"><input type="checkbox" checked style="width:auto"> Ingat saya</label><a href="#">Lupa kata sandi?</a></div>
    <button class="btn p">Masuk</button><div class="mut" style="background:#eff6ff;padding:12px;border-radius:8px;color:var(--navy)">Hak akses ditentukan dari tab: Mahasiswa → Beranda & pengajuan; Admin → Dashboard pengelola.</div></form></div></div>`;
    let role = 'mhs'; app.querySelectorAll('.seg button').forEach(b => b.onclick = () => { role = b.dataset.r; app.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b)); });
    $('#f').onsubmit = async e => { e.preventDefault(); try { const r = await API.login(role, $('#u').value, $('#pw').value); localStorage.setItem('token', r.token); localStorage.setItem('role', r.role); go(r.role === 'admin' ? 'dashboard.html' : 'beranda.html'); } catch (er) { toast(er.message); } };
  },
  async beranda() {
    const recent = (await API.riwayatSaya()).slice(0, 3), bc = { wait: '#f59e0b', ok: '#10b981', done: '#10b981', no: '#ef4444' };
    app.innerHTML = student(`<div class="hero"><div style="opacity:.85">Selasa, 18 November 2026</div><h1 style="margin:6px 0">Halo, Rizky! Butuh ruangan untuk kegiatanmu?</h1><div style="opacity:.9">27 dari 30 ruangan di Gedung D1 Lantai 3 dapat dipinjam.</div>
    <div class="card"><label>Tanggal<input type="date" value="2026-11-18"></label><label>Jam Mulai<select><option>13:00</option></select></label><label>Jam Selesai<select><option>15:00</option></select></label><a class="btn p" href="jadwal.html" style="padding:11px 18px;color:#fff">Cek Ketersediaan →</a></div></div>
    <div class="row sp" style="margin:28px 0 12px"><div><h2>Pengajuan Terakhir</h2><div class="mut">Status 3 pengajuan terbaru kamu</div></div><a href="riwayat.html">Lihat semua riwayat →</a></div>
    <div class="g" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">${recent.map(x => `<div class="card pc" style="border-left-color:${bc[x.s]}"><div class="row sp"><span class="mut">${x.id}</span>${badge(x.s)}</div><h2 style="margin:10px 0 2px">${x.r}</h2><div class="mut">${x.keg}</div><div class="mut" style="margin:8px 0">📅 ${x.tgl} · 🕐 ${x.jam}</div></div>`).join('')}</div>
    <div class="card" style="margin-top:24px"><div class="row sp" style="margin-bottom:12px"><div><h2>Ketersediaan Gedung D1 Lantai 3 — Hari Ini</h2><div class="mut">Status per pukul 10:24 WIB</div></div><span class="mut">23 Tersedia · 3 Terpakai · 4 Tidak Dapat Dipinjam</span></div>${grid()}</div>`);
  },
  async jadwal() {
    const EVENTS = await API.jadwal('2026-11-18');
    const H = Array.from({ length: 11 }, (_, i) => 7 + i), NOW = 10; let sel = null; // {room, s, e}
    const evAt = (n, h) => EVENTS.find(e => e[0] === n && h >= e[1] && h < e[2]);
    const draw = () => {
      let rows = '';
      ROOMS.forEach(r => {
        rows += `<div class="r">${r.id} ${r.st === 'lock' ? '🔒' : ''}<small>${r.nama}</small></div>`;
        if (!r.pinjam) { rows += `<div class="c lock" style="grid-column:span 11">🔒 ${r.n === 318 ? 'Dikunci Sementara · Perbaikan AC (s.d. 20 Nov)' : 'Tidak Dapat Dipinjam · ' + r.nama}</div>`; return; }
        for (let h = 7; h < 18; h++) {
          const ev = evAt(r.n, h);
          if (ev) { if (h === ev[1] || (h === 7 && ev[1] < 7)) rows += `<div class="c ${ev[4]}" style="grid-column:span ${ev[2] - ev[1]}">${ev[3]}</div>`; continue; }
          if (h < NOW) rows += '<div class="c past"></div>';
          else if (sel && sel.room === r.n && h >= sel.s && h <= sel.e) rows += `<div class="c sel" data-r="${r.n}" data-h="${h}">✓ ${h}:00</div>`;
          else rows += `<div class="c free" data-r="${r.n}" data-h="${h}">+</div>`;
        }
      });
      $('#mx').innerHTML = `<div class="h">RUANGAN</div>${H.map(h => `<div class="h">${String(h).padStart(2, '0')}:00</div>`).join('')}${rows}`;
      $('#bar').innerHTML = sel ? `<div><b>D1.${sel.room}</b> · Selasa, 18 Nov 2026 · ${sel.s}:00 – ${sel.e + 1}:00 <span class="badge b-lock">${sel.e - sel.s + 1} slot dipilih</span></div><div class="row"><a href="#" id="x" style="color:#fff">Batalkan Pilihan</a><button class="btn p" id="nx">Lanjut Pemesanan →</button></div>` : '';
      $('#bar').style.display = sel ? 'flex' : 'none';
      if (sel) { $('#x').onclick = e => { e.preventDefault(); sel = null; draw(); }; $('#nx').onclick = () => { store.set('draft', { room: sel.room, s: sel.s, e: sel.e + 1 }); go('pengajuan.html'); }; }
    };
    app.innerHTML = student(`<div class="mut">Beranda / Cek Jadwal & Ruangan</div><h1>Kalender & Jadwal Ruangan</h1><p class="mut" style="margin-bottom:16px">Gedung D1 · Lantai 3 · Ruang 301–330. Pilih slot hijau untuk memesan (maks. 4 jam per pengajuan).</p>
    <div class="g" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px">${[['17', 'Ruang kosong seharian', '#ecfdf5', '#047857'], ['9', 'Ruang memiliki jadwal', '#fef2f2', '#b91c1c'], ['1', 'Menunggu verifikasi', '#fffbeb', '#b45309'], ['4', 'Tidak dapat dipinjam', '#f1f5f9', '#334155']].map(([n, t, b, c]) => `<div class="card" style="background:${b};color:${c}"><h1>${n}</h1>${t}</div>`).join('')}</div>
    <div class="card"><div class="row sp" style="margin-bottom:12px"><div><h2>Jadwal Harian — Selasa, 18 November 2026</h2><div class="mut">Sumbu vertikal: Ruang 301–330 · horizontal: 07.00–18.00</div></div><span class="mut">🟩 Tersedia 🟥 Terpakai 🟨 Menunggu ⬜ Tidak dapat dipinjam 🟦 Dipilih</span></div><div class="mxw"><div class="mx" id="mx"></div></div></div><div class="bar" id="bar"></div>`);
    $('#mx').onclick = e => {
      const c = e.target.closest('[data-r]'); if (!c) return; const r = +c.dataset.r, h = +c.dataset.h;
      if (!sel || sel.room !== r) sel = { room: r, s: h, e: h };
      else if (h === sel.e + 1 && h - sel.s < 4) sel.e = h; else if (h === sel.s - 1 && sel.e - h < 4) sel.s = h; else if (h >= sel.s && h <= sel.e) { sel = sel.s === sel.e ? null : (h === sel.s ? { ...sel, s: h + 1 } : { ...sel, e: h - 1 }); } else sel = { room: r, s: h, e: h };
      draw();
    }; draw();
  },
  async pengajuan() {
    const d = store.get('draft', { room: 315, s: 13, e: 15 }), rm = ROOMS.find(r => r.n === d.room);
    app.innerHTML = student(`<a href="jadwal.html">← Kembali ke Jadwal Ruangan</a><h1 style="margin-top:8px">Ajukan Peminjaman Ruangan</h1><p class="mut" style="margin-bottom:16px">Pengajuan diverifikasi Bagian Sarpras maksimal 1×24 jam kerja.</p>
    <form class="two" id="f"><div class="card g"><h2>Data Diri Peminjam</h2><div class="g" style="grid-template-columns:1fr 1fr"><label>Nama Lengkap 🔒<input readonly value="Rizky Pratama"></label><label>NIM 🔒<input readonly value="2208107010042"></label>
    <label>Program Studi<select id="prd"><option>S1 Informatika</option><option>S1 Matematika</option><option>S1 Statistika</option><option>S1 Biologi</option></select></label><label>No. WhatsApp Aktif *<input id="wa" required value="0812-3456-7890"></label></div>
    <label>Nama Ormawa / Kepanitiaan / Mata Kuliah *<input required id="org" placeholder="cth. HIMATIF"></label><label>Nama Kegiatan *<input required id="keg" placeholder="cth. Seminar Karier"></label>
    <div class="g" style="grid-template-columns:1fr 1fr"><label>Jumlah Peserta *<input id="pes" type="number" min="1" required value="45"></label><label>Dosen Pembina<input id="dsn" placeholder="Nama dosen"></label></div>
    <h2>Unggah Dokumen Surat</h2><label>Surat Permohonan Peminjaman <span class="badge b-no">Wajib</span><input type="file" id="fl" accept=".pdf,.jpg,.jpeg" required></label><label>Surat Izin Kegiatan <span class="badge b-lock">Opsional</span><input id="fl2" type="file" accept=".pdf,.jpg,.jpeg"></label>
    <div class="mut" id="er" style="color:#b91c1c"></div><label style="grid:none;display:flex;gap:10px;background:#fffbeb;padding:12px;border-radius:8px;border:1px solid #fde68a"><input type="checkbox" required style="width:auto">Saya bertanggung jawab atas kebersihan, ketertiban, dan keutuhan fasilitas ${rm.id} selama kegiatan berlangsung, serta bersedia menanggung kerusakan yang terjadi.</label></div>
    <aside class="card g"><div class="row sp"><h2>Ringkasan Peminjaman</h2><a href="jadwal.html">Ubah</a></div><div style="background:#eff6ff;padding:14px;border-radius:10px"><h1 style="color:var(--navy)">${rm.id}</h1><div class="mut">${rm.nama} · Gedung D1 Lt. 3</div></div>
    <div class="row sp"><span class="mut">Tanggal</span><b>Selasa, 18 November 2026</b></div><div class="row sp"><span class="mut">Waktu</span><b>${d.s}:00 – ${d.e}:00 WIB</b></div><div class="row sp"><span class="mut">Durasi</span><b>${d.e - d.s} jam</b></div>
    <button class="btn p">Ajukan Peminjaman</button><div class="mut" style="text-align:center">Status pengajuan dapat dipantau di menu Riwayat Peminjaman.</div></aside></form>`);
    $('#f').onsubmit = async e => {
      e.preventDefault(); const f = $('#fl').files[0];
      if (f && f.size > 5 * 1024 * 1024) { $('#er').textContent = 'Ukuran file melebihi 5 MB. Kompres file lalu unggah ulang.'; return; }
      const body = { ruang: d.room, tanggal: '2026-11-18', mulai: d.s, selesai: d.e, prodi: $('#prd').value, wa: $('#wa').value, organisasi: $('#org').value, kegiatan: $('#keg').value, peserta: +$('#pes').value, dosen: $('#dsn').value };
      try { await API.ajukan(body, { surat_permohonan: f, surat_izin: $('#fl2').files[0] }); } catch (er) { $('#er').textContent = er.message; return; }
      toast('Pengajuan terkirim'); setTimeout(() => go('riwayat.html'), 700);
    };
  },
  async riwayat() {
    let tab = 'all', q = ''; const data = await API.riwayatSaya();
    const draw = () => {
      const f = data.filter(x => (tab === 'all' || (tab === 'ok' ? ['ok', 'done'].includes(x.s) : x.s === tab)) && (x.id + x.keg).toLowerCase().includes(q));
      const cnt = k => data.filter(x => k === 'all' || (k === 'ok' ? ['ok', 'done'].includes(x.s) : x.s === k)).length;
      $('#tb').innerHTML = [['all', 'Semua'], ['wait', 'Menunggu Verifikasi'], ['ok', 'Disetujui'], ['no', 'Ditolak']].map(([k, t]) => `<button data-k="${k}" class="${tab === k ? 'on' : ''}">${t} (${cnt(k)})</button>`).join('');
      $('#bd').innerHTML = f.map(x => `<tr><td>${x.id}</td><td><b>${x.r}</b><div class="mut">Gedung D1 Lt. 3</div></td><td><b>${x.tgl}</b><div class="mut">${x.jam}</div></td><td>${x.keg}</td><td>${badge(x.s)}</td><td>${x.s === 'wait' ? '<button class="btn">Lihat Detail</button>' : x.s === 'no' ? '<a class="btn p" style="color:#fff" href="jadwal.html">Ajukan Ulang</a>' : '<button class="btn ok" onclick="toast(\'Bukti peminjaman diunduh (demo)\')">Unduh Bukti Peminjaman</button>'}</td></tr>${x.cat ? `<tr><td colspan="6" style="border:0;padding:0"><div class="note">💬 ${x.cat}</div></td></tr>` : ''}`).join('') || '<tr><td colspan="6" class="mut">Belum ada pengajuan yang cocok.</td></tr>';
      document.querySelectorAll('#tb button').forEach(b => b.onclick = () => { tab = b.dataset.k; draw(); });
    };
    app.innerHTML = student(`<div class="row sp" style="margin-bottom:16px"><div><h1>Riwayat Peminjaman</h1><p class="mut">Pantau status pengajuan dan unduh bukti peminjaman yang sudah disetujui.</p></div><a class="btn p" style="color:#fff" href="jadwal.html">+ Ajukan Peminjaman Baru</a></div>
    <div class="card"><div class="tabs" id="tb"></div><input id="q" placeholder="Cari kode booking / kegiatan" style="max-width:300px;margin-bottom:12px"><table><thead><tr><th>KODE BOOKING</th><th>RUANGAN</th><th>TANGGAL & JAM</th><th>NAMA KEGIATAN</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody id="bd"></tbody></table></div>`);
    $('#q').oninput = e => { q = e.target.value.toLowerCase(); draw(); }; draw();
  },
  async dashboard() {
    const D = await API.dashboard(), Q = (await API.antrean()).slice(0, 5), max = 20;
    app.innerHTML = admin('Dashboard', 'Selasa, 18 November 2026 · Diperbarui 10:24', `<div class="g" style="grid-template-columns:repeat(4,1fr)">${[['Total Pengajuan Bulan Ini', D.total, '▲ 18% dari Oktober (126)'], ['Menunggu Verifikasi', D.menunggu, '3 di antaranya untuk besok'], ['Ruangan Terpakai Hari Ini', D.ruangTerpakai + ' / ' + D.ruangTotal, 'Puncak pukul 13:00–15:00'], ['Okupansi D1 Lt. 3', D.okupansi + '%', 'Rata-rata jam terpakai bulan ini']].map(([a, b, c]) => `<div class="card"><div class="mut">${a}</div><h1 style="font-size:34px;margin:6px 0">${b}</h1><div class="mut">${c}</div></div>`).join('')}</div>
    <div class="g" style="grid-template-columns:2fr 1fr;margin:16px 0"><div class="card"><div class="row sp"><div><h2>Antrean Pengajuan Terbaru</h2><div class="mut">Urut berdasarkan waktu masuk</div></div><a href="verifikasi.html">Lihat semua (12) →</a></div>
    <table><thead><tr><th>PEMOHON</th><th>RUANGAN & JADWAL</th><th>KEGIATAN</th><th>MASUK</th><th></th></tr></thead><tbody>${Q.map(x => `<tr><td><b>${x.nm}</b><div class="mut">${x.nim}</div></td><td><b>${x.r} · ${x.tgl}</b><div class="mut">${x.jam}</div></td><td>${x.keg}</td><td class="mut">${x.ago}</td><td><a class="btn" href="verifikasi.html">Review</a></td></tr>`).join('')}</tbody></table></div>
    <div class="card"><h2>Status Ruangan Saat Ini</h2><div class="mut" style="margin-bottom:12px">Pukul 10:24 WIB · Ruang 301–330</div>${grid('" style="grid-template-columns:repeat(6,1fr)')}</div></div>
    <div class="card"><h2>Peminjaman Disetujui per Ruangan — November 2026</h2><div class="mut" style="margin-bottom:12px">Total 148 pengajuan · D1.304 Ruang Rapat paling sering dipinjam</div><div class="chart">${D.perRuangan.map((v, i) => `<i class="${v === Math.max(...D.perRuangan) ? 'hi' : ''}" style="height:${v / max * 100}%" title="D1.${301 + i}: ${v}x"></i>`).join('')}</div></div>`, '<a class="btn p" style="color:#fff" href="ruangan.html">+ Blokir Jadwal</a>');
  },
  async verifikasi() {
    const items = (await API.antrean()).map(x => ({ ...x, st: 'wait' })); let cur = 0, tab = 'wait';
    const draw = () => {
      const list = items.filter(x => x.st === tab), x = list[cur] || list[0];
      $('#l').innerHTML = `<div class="tabs" style="margin:0;padding:0 14px">${[['wait', 'Menunggu'], ['ok', 'Disetujui'], ['no', 'Ditolak']].map(([k, t]) => `<button data-k="${k}" class="${tab === k ? 'on' : ''}">${t} (${items.filter(i => i.st === k).length})</button>`).join('')}</div>` +
        list.map((i, n) => `<div class="list ${i === x ? 'on' : ''}" data-n="${n}"><div class="row sp"><span class="mut" style="color:var(--blue)">${i.id}</span><span class="mut">${i.ago}</span></div><b>${i.nm} · ${i.org}</b><div class="mut">${i.r} · ${i.tgl} · ${i.jam}</div></div>`).join('') || '<div class="list mut">Tidak ada pengajuan.</div>';
      $('#d').innerHTML = !x ? '<div class="mut">Pilih pengajuan di sebelah kiri.</div>' : `<div class="row sp"><h1>${x.id} ${badge(x.st)}</h1></div><div class="g" style="grid-template-columns:1fr 1fr;margin:16px 0">
      <div class="card"><h2>Data Peminjam</h2>${[['Nama', x.nm], ['NIM', x.nim], ['Prodi', x.prodi], ['WhatsApp', x.wa], ['Organisasi', x.org]].map(([a, b]) => `<div class="row sp"><span class="mut">${a}</span><b>${b}</b></div>`).join('')}</div>
      <div class="card"><h2>Rincian Jadwal</h2>${[['Ruangan', x.r], ['Tanggal', x.tgl + ' Nov 2026'], ['Waktu', x.jam], ['Kegiatan', x.keg], ['Peserta', x.p + ' orang']].map(([a, b]) => `<div class="row sp"><span class="mut">${a}</span><b>${b}</b></div>`).join('')}</div></div>
      <div class="badge b-ok" style="display:block;padding:12px;margin-bottom:16px">✓ Tidak ada bentrok jadwal — slot ${x.jam} di ${x.r} masih kosong.</div>
      <div class="card" style="background:var(--bg);margin-bottom:16px">📄 <b>Surat_Permohonan_${x.org.replace(/\W/g, '')}.pdf</b> <span class="mut">· pratinjau dokumen (ganti dengan viewer PDF saat ada backend)</span></div>
      <label>Catatan Admin <span class="mut">(wajib diisi jika menolak)</span><textarea id="cat" rows="3" placeholder="cth. Kunci ruangan diambil di pos satpam Gedung D1."></textarea></label>
      <div class="row sp" style="margin-top:16px"><span class="mut">Keputusan dikirim ke mahasiswa via WhatsApp & email</span><div class="row"><button class="btn no" id="tl">Tolak</button><button class="btn ok" id="st">Setujui Peminjaman</button></div></div>`;
      const decide = async s => { if (s === 'no' && !$('#cat').value.trim()) { $('#cat').style.borderColor = 'var(--red)'; return toast('Isi catatan admin dulu untuk menolak'); } try { await API.putuskan(x.id, s, $('#cat').value.trim()); } catch (er) { return toast(er.message); } x.st = s; cur = 0; toast(s === 'ok' ? 'Pengajuan disetujui' : 'Pengajuan ditolak'); draw(); };
      if (x) { $('#st').onclick = () => decide('ok'); $('#tl').onclick = () => decide('no'); }
      document.querySelectorAll('#l .tabs button').forEach(b => b.onclick = () => { tab = b.dataset.k; cur = 0; draw(); });
      document.querySelectorAll('.list[data-n]').forEach(e => e.onclick = () => { cur = +e.dataset.n; draw(); });
    };
    app.innerHTML = admin('Verifikasi Peminjaman', 'Periksa data & surat permohonan sebelum menyetujui', '<div class="two" style="grid-template-columns:340px 1fr"><div class="card" style="padding:0" id="l"></div><div class="card" id="d"></div></div>');
    draw();
  },
  async ruangan() {
    const draw = () => { $('#t').innerHTML = ROOMS.map((r, i) => `<tr style="${r.pinjam ? '' : 'background:var(--bg)'}"><td><b>${r.id}</b> ${r.st === 'lock' && r.n !== 318 ? '🔒' : ''}</td><td>${r.nama}</td><td>${r.kat}</td><td class="row"><button class="tg ${r.pinjam ? 'on' : ''}" data-i="${i}" aria-label="Ubah akses"></button><b style="color:${r.pinjam ? '#047857' : '#475569'}">${r.pinjam ? 'Dapat Dipinjam' : 'Tidak Dapat Dipinjam'}</b></td><td class="mut">${r.ket}</td></tr>`).join('');
      document.querySelectorAll('.tg').forEach(b => b.onclick = async () => { const r = ROOMS[+b.dataset.i]; try { await API.setAkses(r.n, !r.pinjam); } catch (er) { return toast(er.message); } r.pinjam = !r.pinjam; r.st = r.pinjam ? 'ok' : 'lock'; r.ket = r.pinjam ? '—' : 'Dikunci sementara'; toast(`${r.id} ${r.pinjam ? 'dibuka' : 'dikunci'} untuk peminjaman`); draw(); }); };
    app.innerHTML = admin('Manajemen Ruangan — Gedung D1 Lantai 3', '30 ruangan · 26 dapat dipinjam · 3 terkunci permanen · 1 dikunci sementara',
      `<div class="card"><h2 style="margin-bottom:12px">Inventaris Ruangan <span class="badge b-lock">30</span></h2><table><thead><tr><th>RUANG</th><th>NAMA RUANGAN</th><th>KATEGORI</th><th>STATUS AKSES PEMINJAMAN</th><th>KETERANGAN</th></tr></thead><tbody id="t"></tbody></table></div>`,
      '<button class="btn" onclick="toast(\'Daftar diunduh (demo)\')">Unduh Daftar</button><button class="btn p">+ Tambah Jadwal Blokir Rutin</button>'); draw();
  },
  async laporan() {
    let st = 'all'; const draw = async () => { const L = await API.laporan(st), f = L.rows;
      $('#t').innerHTML = f.map((r, i) => `<tr><td>${i + 1}</td><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td><td>${badge(r[7])}</td><td>${r[8]}</td></tr>`).join('') || '<tr><td colspan="10" class="mut">Tidak ada data untuk filter ini.</td></tr>'; $('#n').textContent = `Menampilkan 1–${f.length} dari ${L.total} data`; };
    app.innerHTML = admin('Rekapitulasi Laporan', 'Data peminjaman Gedung D1 Lantai 3 · siap dicetak / diunduh', `<div class="card row" style="margin-bottom:16px"><label style="flex:1">Rentang Tanggal<input value="01 Nov 2026 – 30 Nov 2026" readonly></label><label style="flex:1">Status<select id="s"><option value="all">Semua Status</option><option value="ok">Disetujui</option><option value="no">Ditolak</option><option value="wait">Menunggu</option></select></label></div>
    <div class="g" style="grid-template-columns:repeat(5,1fr);margin-bottom:16px">${[['148', 'Total pengajuan', ''], ['121', 'Disetujui (82%)', '#047857'], ['15', 'Ditolak (10%)', '#b91c1c'], ['12', 'Menunggu (8%)', '#b45309'], ['412 jam', 'Total jam terpakai', 'var(--navy)']].map(([a, b, c]) => `<div class="card"><h1 style="color:${c}">${a}</h1><div class="mut">${b}</div></div>`).join('')}</div>
    <div class="card"><div class="row sp"><div><b>FAKULTAS MATEMATIKA DAN ILMU PENGETAHUAN ALAM</b><div class="mut">Rekapitulasi Peminjaman Ruangan — Gedung D1 Lantai 3 · Periode 1–30 November 2026</div></div><button class="btn" onclick="print()">🖨 Cetak</button></div>
    <table style="margin-top:16px"><thead><tr><th>NO</th><th>KODE</th><th>TANGGAL</th><th>JAM</th><th>RUANG</th><th>PEMINJAM</th><th>ORGANISASI</th><th>KEGIATAN</th><th>STATUS</th><th>VERIFIKATOR</th></tr></thead><tbody id="t"></tbody></table><div class="mut" id="n" style="margin-top:12px"></div></div>`,
      '<button class="btn" onclick="print()">Export PDF</button><button class="btn ok" onclick="toast(\'Export Excel (demo)\')">Export Excel (.xlsx)</button>');
    $('#s').onchange = e => { st = e.target.value; draw(); }; draw();
  }
};
(async () => {
  try { if (page !== 'index') ROOMS = await API.ruangan(); await P[page](); }
  catch (er) { app.innerHTML = `<div class="wrap"><div class="card"><h2>Data gagal dimuat</h2><p class="mut">${er.message}. Cek BASE_URL di js/api.js dan pastikan backend menyala (CORS aktif).</p></div></div>`; }
})();
