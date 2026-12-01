/* DATA CONTOH (dummy). Dipakai hanya saat CONFIG.PAKAI_BACKEND = false di api.js */
const DUMMY_ROOMS = Array.from({ length: 30 }, (_, i) => 301 + i).map(n => {
  const x = { n, id: 'D1.' + n, nama: 'Ruang Kelas Reguler', kat: 'Ruang Kelas', st: 'ok', ket: '—', pinjam: true };
  if (n === 302) Object.assign(x, { nama: 'Ruang Dosen 2', kat: 'Ruang Dosen', st: 'lock', pinjam: false, ket: 'Terkunci permanen (non-peminjaman)', lbl: 'Dosen 2' });
  if (n === 303) Object.assign(x, { nama: 'Ruang Dosen', kat: 'Ruang Dosen', st: 'lock', pinjam: false, ket: 'Terkunci permanen (non-peminjaman)', lbl: 'Dosen' });
  if (n === 304) Object.assign(x, { nama: 'Ruang Rapat', kat: 'Ruang Rapat', ket: 'Khusus agenda rapat / organisasi', lbl: 'Rapat' });
  if (n === 318) Object.assign(x, { st: 'lock', pinjam: false, ket: 'Dikunci sementara · Perbaikan AC s.d. 20 Nov', lbl: 'Perbaikan' });
  if (n === 322) Object.assign(x, { nama: 'Ruang Lab Komputer 1', kat: 'Ruang Lab Komputer', lbl: 'Lab Kom 1' });
  if (n === 323) Object.assign(x, { nama: 'Ruang Lab Komputer 2', kat: 'Ruang Lab Komputer', lbl: 'Lab Kom 2' });
  if (n === 324) Object.assign(x, { nama: 'Ruang Operator Lab Komputer', kat: 'Ruang Operator', st: 'lock', pinjam: false, ket: 'Terkunci permanen (non-peminjaman)', lbl: 'Operator Lab' });
  if ([306, 312, 322].includes(n)) x.st = 'used';
  x.lbl = x.lbl || 'Kelas'; return x;
});
// jadwal hari ini: [nomor, mulai, selesai, teks, tipe]
const DUMMY_EVENTS = [[301,7,10,'Kuliah · Kalkulus I','used'],[304,13,15,'Rapat · BEM FMIPA','used'],[305,8,10,'Kuliah · Fisika Dasar','used'],[306,10,12,'Kuliah · Statistika','used'],
  [308,13,16,'Menunggu Verifikasi · HIMATIF','wait'],[312,9,11,'Ujian · Kimia Organik','used'],[315,15,17,'Kuliah · Biologi Sel','used'],[322,8,12,'Praktikum · Algoritma & Pemrograman','used'],[323,13,15,'Pelatihan · HIMASTAT','used']];
const DUMMY_RIWAYAT = [
  { id: 'PJM-2611-0193', r: 'D1.315 · Ruang Kelas', tgl: 'Sel, 18 Nov 2026', jam: '13:00-15:00', keg: 'Seminar Karier: Jalan Menjadi Software Engineer', s: 'wait' },
  { id: 'PJM-2611-0152', r: 'D1.304 · Ruang Rapat', tgl: 'Jum, 21 Nov 2026', jam: '15:00-17:00', keg: 'Rapat Pleno HIMATIF', s: 'ok' },
  { id: 'PJM-2611-0119', r: 'D1.322 · Lab Komputer 1', tgl: 'Sab, 15 Nov 2026', jam: '08:00-12:00', keg: 'Workshop Git & GitHub', s: 'done' },
  { id: 'PJM-2611-0087', r: 'D1.312 · Ruang Kelas', tgl: 'Rab, 12 Nov 2026', jam: '09:00-11:00', keg: 'Latihan Debat Ilmiah', s: 'no', cat: 'Catatan Admin (Dewi Lestari, 11 Nov 2026 14:20): Ruang 312 dipakai Ujian Tengah Semester Kimia Organik pada jam tersebut. Silakan pilih ruang lain, misalnya D1.314 atau D1.316 yang masih kosong.' },
  { id: 'PJM-2610-0241', r: 'D1.304 · Ruang Rapat', tgl: 'Kam, 30 Okt 2026', jam: '13:00-14:00', keg: 'Nonton Bareng Final Lomba', s: 'no', cat: 'Catatan Admin: Ruang 304 khusus agenda rapat/organisasi. Untuk nonton bareng, ajukan ruang kelas reguler dengan surat izin kegiatan dari Wakil Dekan III.' },
  { id: 'PJM-2610-0198', r: 'D1.320 · Ruang Kelas', tgl: 'Sen, 20 Okt 2026', jam: '10:00-12:00', keg: 'Asistensi Struktur Data', s: 'done' }];
const DUMMY_ANTREAN = [
  { id: 'PJM-2611-0193', nm: 'Rizky Pratama', nim: '2208107010042', r: 'D1.315', tgl: 'Sel 18 Nov', jam: '13:00-15:00', keg: 'Seminar Karier HIMATIF', org: 'HIMATIF', prodi: 'S1 Informatika', wa: '0812-3456-7890', p: 45, ago: '10 mnt lalu' },
  { id: 'PJM-2611-0190', nm: 'Nabila Putri', nim: '2108108010021', r: 'D1.308', tgl: 'Sel 18 Nov', jam: '13:00-16:00', keg: 'Rapat Kerja HIMATIKA', org: 'HIMATIKA', prodi: 'S1 Matematika', wa: '0813-1111-2222', p: 30, ago: '42 mnt lalu' },
  { id: 'PJM-2611-0188', nm: 'M. Fadhil', nim: '2308104010007', r: 'D1.323', tgl: 'Rab 19 Nov', jam: '08:00-10:00', keg: 'Pelatihan R untuk Statistik', org: 'HIMASTAT', prodi: 'S1 Statistika', wa: '0857-2222-3333', p: 25, ago: '1 jam lalu' },
  { id: 'PJM-2611-0185', nm: 'Siti Aisyah', nim: '2208105010033', r: 'D1.304', tgl: 'Kam 20 Nov', jam: '10:00-12:00', keg: 'Rapat Koordinasi PKKMB', org: 'Panitia PKKMB', prodi: 'S1 Biologi', wa: '0821-4444-5555', p: 15, ago: '2 jam lalu' },
  { id: 'PJM-2611-0181', nm: 'Andi Saputra', nim: '2108106010014', r: 'D1.326', tgl: 'Jum 21 Nov', jam: '14:00-17:00', keg: 'Lomba Cerdas Cermat Biologi', org: 'HIMABIO', prodi: 'S1 Biologi', wa: '0812-9999-0000', p: 60, ago: '3 jam lalu' }];
const DUMMY_LAPORAN = [['PJM-2611-0193','18/11/2026','13:00-15:00','D1.315','Rizky Pratama','HIMATIF','Seminar Karier','wait','—'],['PJM-2611-0182','18/11/2026','13:00-15:00','D1.304','Fajar Ramadhan','BEM FMIPA','Rapat BEM FMIPA','ok','Dewi Lestari'],
  ['PJM-2611-0176','18/11/2026','13:00-15:00','D1.323','Laila Husna','HIMASTAT','Pelatihan Python','ok','Dewi Lestari'],['PJM-2611-0164','17/11/2026','08:00-10:00','D1.322','Nabila Putri','HIMATIKA','Pelatihan LaTeX','ok','Dewi Lestari'],
  ['PJM-2611-0141','14/11/2026','10:00-12:00','D1.320','Andi Saputra','HIMABIO','Diskusi Ilmiah','ok','Dewi Lestari'],['PJM-2611-0119','15/11/2026','08:00-12:00','D1.322','Rizky Pratama','HIMATIF','Workshop Git & GitHub','ok','Dewi Lestari'],
  ['PJM-2611-0087','12/11/2026','09:00-11:00','D1.312','Rizky Pratama','HIMATIF','Latihan Debat Ilmiah','no','Dewi Lestari'],['PJM-2611-0052','07/11/2026','13:00-16:00','D1.308','Siti Aisyah','Panitia PKKMB','Rapat Koordinasi','ok','Hendra S.']];
const DUMMY_PER_ROOM = [6,0,0,18,4,5,3,9,2,4,7,5,3,4,8,6,2,1,3,7,2,15,13,0,5,6,2,3,1,4];
