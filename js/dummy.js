/* DATA CONTOH (dummy). Dipakai hanya saat CONFIG.PAKAI_BACKEND = false di api.js */
const DUMMY_META = { today: '2026-11-18', now_hour: 10, now_label: '10:24', mode_demo: true };

const DUMMY_ROOMS = Array.from({ length: 30 }, (_, i) => 301 + i).map(n => {
  const x = { n, id: 'D1.' + n, nama: 'Ruang Kelas Reguler', kat: 'Ruang Kelas', st: 'ok', ket: '—', pinjam: true, permanen: false, aktif: null };
  if (n === 302) Object.assign(x, { nama: 'Ruang Dosen 2', kat: 'Ruang Dosen', st: 'lock', pinjam: false, permanen: true, ket: 'Terkunci permanen (non-peminjaman)', lbl: 'Dosen 2' });
  if (n === 303) Object.assign(x, { nama: 'Ruang Dosen', kat: 'Ruang Dosen', st: 'lock', pinjam: false, permanen: true, ket: 'Terkunci permanen (non-peminjaman)', lbl: 'Dosen' });
  if (n === 304) Object.assign(x, { nama: 'Ruang Rapat', kat: 'Ruang Rapat', ket: 'Khusus agenda rapat / organisasi', lbl: 'Rapat' });
  if (n === 318) Object.assign(x, { st: 'lock', pinjam: false, permanen: false, ket: 'Dikunci sementara · Perbaikan AC s.d. 20 Nov', lbl: 'Perbaikan' });
  if (n === 322) Object.assign(x, { nama: 'Ruang Lab Komputer 1', kat: 'Ruang Lab Komputer', lbl: 'Lab Kom 1' });
  if (n === 323) Object.assign(x, { nama: 'Ruang Lab Komputer 2', kat: 'Ruang Lab Komputer', lbl: 'Lab Kom 2' });
  if (n === 324) Object.assign(x, { nama: 'Ruang Operator Lab Komputer', kat: 'Ruang Operator', st: 'lock', pinjam: false, permanen: true, ket: 'Terkunci permanen (non-peminjaman)', lbl: 'Operator Lab' });
  if ([306, 312, 322].includes(n)) x.st = 'used';
  x.lbl = x.lbl || 'Kelas';
  return x;
});

const DUMMY_EVENTS = [
  [301, 7, 10, 'Kuliah · Kalkulus I', 'used'],
  [304, 13, 15, 'Rapat · BEM FMIPA', 'used'],
  [305, 8, 10, 'Kuliah · Fisika Dasar', 'used'],
  [306, 10, 12, 'Kuliah · Statistika', 'used'],
  [308, 13, 16, 'Menunggu Verifikasi · HIMATIKA', 'wait'],
  [312, 9, 11, 'Ujian · Kimia Organik', 'used'],
  [315, 13, 15, 'Menunggu Verifikasi · HIMATIF', 'wait'],
  [315, 15, 17, 'Kuliah · Biologi Sel', 'used'],
  [322, 8, 12, 'Praktikum · Algoritma & Pemrograman', 'used'],
  [323, 13, 15, 'Pelatihan Python · HIMASTAT', 'used'],
];

const DUMMY_RIWAYAT = [
  { id: 'PJM-2611-0193', ruangNo: 315, r: 'D1.315 · Ruang Kelas Reguler', tglRaw: '2026-11-18', tgl: 'Rab, 18 Nov 2026', jam: '13:00-15:00', durasi: 2, org: 'HIMATIF', keg: 'Seminar Karier: Jalan Menjadi Software Engineer', p: 45, dsn: 'Dr. Budi Santoso, M.Kom', s: 'wait', cat: null, ver: null, adaPerm: true, adaIzin: false, ago: '10 mnt lalu' },
  { id: 'PJM-2611-0152', ruangNo: 304, r: 'D1.304 · Ruang Rapat', tglRaw: '2026-11-21', tgl: 'Sab, 21 Nov 2026', jam: '15:00-17:00', durasi: 2, org: 'HIMATIF', keg: 'Rapat Pleno HIMATIF', p: 15, dsn: 'Dr. Budi Santoso, M.Kom', s: 'ok', cat: 'Kunci ruangan diambil di pos satpam Gedung D1.', ver: 'Dewi Lestari', adaPerm: true, adaIzin: false, ago: '3 hari lalu' },
  { id: 'PJM-2611-0119', ruangNo: 322, r: 'D1.322 · Ruang Lab Komputer 1', tglRaw: '2026-11-15', tgl: 'Min, 15 Nov 2026', jam: '08:00-12:00', durasi: 4, org: 'HIMATIF', keg: 'Workshop Git & GitHub', p: 30, dsn: 'Dr. Budi Santoso, M.Kom', s: 'done', cat: null, ver: 'Dewi Lestari', adaPerm: true, adaIzin: false, ago: '5 hari lalu' },
  { id: 'PJM-2611-0087', ruangNo: 312, r: 'D1.312 · Ruang Kelas Reguler', tglRaw: '2026-11-12', tgl: 'Kam, 12 Nov 2026', jam: '09:00-11:00', durasi: 2, org: 'HIMATIF', keg: 'Latihan Debat Ilmiah', p: 20, dsn: 'Dr. Budi Santoso, M.Kom', s: 'no', cat: 'Ruang 312 dipakai Ujian Tengah Semester Kimia Organik pada jam tersebut. Silakan pilih ruang lain, misalnya D1.314 atau D1.316 yang masih kosong.', ver: 'Dewi Lestari', adaPerm: true, adaIzin: false, ago: '8 hari lalu' },
  { id: 'PJM-2610-0241', ruangNo: 304, r: 'D1.304 · Ruang Rapat', tglRaw: '2026-10-30', tgl: 'Jum, 30 Okt 2026', jam: '13:00-14:00', durasi: 1, org: 'HIMATIF', keg: 'Nonton Bareng Final Lomba', p: 40, dsn: 'Dr. Budi Santoso, M.Kom', s: 'no', cat: 'Ruang 304 khusus agenda rapat/organisasi. Untuk nonton bareng, ajukan ruang kelas reguler dengan surat izin kegiatan dari Wakil Dekan III.', ver: 'Dewi Lestari', adaPerm: true, adaIzin: false, ago: '30 hari lalu' },
  { id: 'PJM-2610-0198', ruangNo: 320, r: 'D1.320 · Ruang Kelas Reguler', tglRaw: '2026-10-20', tgl: 'Sel, 20 Okt 2026', jam: '10:00-12:00', durasi: 2, org: 'HIMATIF', keg: 'Asistensi Struktur Data', p: 25, dsn: 'Dr. Budi Santoso, M.Kom', s: 'done', cat: null, ver: 'Dewi Lestari', adaPerm: true, adaIzin: false, ago: '40 hari lalu' },
];

const DUMMY_ANTREAN = [
  { id: 'PJM-2611-0193', nm: 'Rizky Pratama', nim: '2208107010042', r: 'D1.315', rNama: 'Ruang Kelas Reguler', tglRaw: '2026-11-18', tgl: '18 Nov 2026', jam: '13:00-15:00', durasi: 2, keg: 'Seminar Karier: Jalan Menjadi Software Engineer', org: 'HIMATIF', prodi: 'S1 Informatika', wa: '0812-3456-7890', p: 45, dsn: 'Dr. Budi Santoso, M.Kom', ago: '10 mnt lalu', st: 'wait', stDec: 'menunggu', cat: null, ver: null, bentrok: null, adaPerm: true, adaIzin: false },
  { id: 'PJM-2611-0190', nm: 'Nabila Putri', nim: '2108108010021', r: 'D1.308', rNama: 'Ruang Kelas Reguler', tglRaw: '2026-11-18', tgl: '18 Nov 2026', jam: '13:00-16:00', durasi: 3, keg: 'Rapat Kerja HIMATIKA', org: 'HIMATIKA', prodi: 'S1 Matematika', wa: '0813-1111-2222', p: 30, dsn: 'Dr. Ratna Dewi, M.Si', ago: '42 mnt lalu', st: 'wait', stDec: 'menunggu', cat: null, ver: null, bentrok: null, adaPerm: true, adaIzin: false },
  { id: 'PJM-2611-0188', nm: 'M. Fadhil', nim: '2308104010007', r: 'D1.323', rNama: 'Ruang Lab Komputer 2', tglRaw: '2026-11-19', tgl: '19 Nov 2026', jam: '08:00-10:00', durasi: 2, keg: 'Pelatihan R untuk Statistik', org: 'HIMASTAT', prodi: 'S1 Statistika', wa: '0857-2222-3333', p: 25, dsn: 'Ahmad Fauzi, M.Stat', ago: '1 jam lalu', st: 'wait', stDec: 'menunggu', cat: null, ver: null, bentrok: null, adaPerm: true, adaIzin: false },
  { id: 'PJM-2611-0182', nm: 'Fajar Ramadhan', nim: '2208107010020', r: 'D1.304', rNama: 'Ruang Rapat', tglRaw: '2026-11-18', tgl: '18 Nov 2026', jam: '13:00-15:00', durasi: 2, keg: 'Rapat BEM FMIPA', org: 'BEM FMIPA', prodi: 'S1 Informatika', wa: '0812-7777-1010', p: 12, dsn: 'Dr. Irwan Hakim, M.Si', ago: '1 hari lalu', st: 'ok', stDec: 'disetujui', cat: 'Gunakan proyektor HDMI di meja rapat.', ver: 'Dewi Lestari', bentrok: null, adaPerm: true, adaIzin: false },
  { id: 'PJM-2611-0087', nm: 'Rizky Pratama', nim: '2208107010042', r: 'D1.312', rNama: 'Ruang Kelas Reguler', tglRaw: '2026-11-12', tgl: '12 Nov 2026', jam: '09:00-11:00', durasi: 2, keg: 'Latihan Debat Ilmiah', org: 'HIMATIF', prodi: 'S1 Informatika', wa: '0812-3456-7890', p: 20, dsn: 'Dr. Budi Santoso, M.Kom', ago: '8 hari lalu', st: 'no', stDec: 'ditolak', cat: 'Ruang 312 dipakai Ujian Tengah Semester Kimia Organik.', ver: 'Dewi Lestari', bentrok: null, adaPerm: true, adaIzin: false },
];

const DUMMY_LAPORAN = [
  ['PJM-2611-0193', '18/11/2026', '13:00-15:00', 'D1.315', 'Rizky Pratama', 'HIMATIF', 'Seminar Karier', 'wait', '—'],
  ['PJM-2611-0182', '18/11/2026', '13:00-15:00', 'D1.304', 'Fajar Ramadhan', 'BEM FMIPA', 'Rapat BEM FMIPA', 'ok', 'Dewi Lestari'],
  ['PJM-2611-0176', '18/11/2026', '13:00-15:00', 'D1.323', 'Laila Husna', 'HIMASTAT', 'Pelatihan Python', 'ok', 'Dewi Lestari'],
  ['PJM-2611-0164', '17/11/2026', '08:00-10:00', 'D1.322', 'Nabila Putri', 'HIMATIKA', 'Pelatihan LaTeX', 'ok', 'Dewi Lestari'],
  ['PJM-2611-0141', '14/11/2026', '10:00-12:00', 'D1.320', 'Andi Saputra', 'HIMABIO', 'Diskusi Ilmiah', 'ok', 'Dewi Lestari'],
  ['PJM-2611-0119', '15/11/2026', '08:00-12:00', 'D1.322', 'Rizky Pratama', 'HIMATIF', 'Workshop Git & GitHub', 'ok', 'Dewi Lestari'],
  ['PJM-2611-0087', '12/11/2026', '09:00-11:00', 'D1.312', 'Rizky Pratama', 'HIMATIF', 'Latihan Debat Ilmiah', 'no', 'Dewi Lestari'],
  ['PJM-2611-0052', '07/11/2026', '13:00-16:00', 'D1.308', 'Siti Aisyah', 'Panitia PKKMB', 'Rapat Koordinasi', 'ok', 'Hendra S.'],
];

const DUMMY_PER_ROOM = [0, 0, 0, 4, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 2, 0, 3, 2, 0, 0, 0, 0, 0, 0, 0];
