import { doc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { DEFAULT_SCHOOL_PROFILE, STUDENT_AVATAR_SAMPLE } from '../types/ssms';
import { nowIso, todayIso } from './utils';

export async function seedInitialSchoolData(uid: string, displayName: string): Promise<void> {
  const ts = nowIso();
  const today = todayIso();
  const batch = writeBatch(db);

  // School profile
  batch.set(doc(db, 'school_config', 'profile'), {
    ...DEFAULT_SCHOOL_PROFILE,
    updatedAt: ts,
  });

  // Classes (Rombel)
  const classes = [
    { id: 'kls_x_a', name: 'X-A', gradeLevel: '10', major: 'Umum', waliKelasId: uid, waliKelasName: 'Siti Rahmawati, S.Pd.', academicYear: '2026/2027', room: 'R.101', capacity: 36 },
    { id: 'kls_xi_ipa1', name: 'XI-IPA 1', gradeLevel: '11', major: 'IPA', waliKelasId: '', waliKelasName: 'Budi Santoso, M.Pd.', academicYear: '2026/2027', room: 'R.201', capacity: 36 },
    { id: 'kls_xii_ips1', name: 'XII-IPS 1', gradeLevel: '12', major: 'IPS', waliKelasId: '', waliKelasName: 'Dewi Lestari, S.Pd.', academicYear: '2026/2027', room: 'R.301', capacity: 34 },
  ];
  classes.forEach((c) => batch.set(doc(db, 'classes', c.id), { ...c, createdAt: ts, updatedAt: ts }));

  // Students (Database Induk)
  const students = [
    { id: 'std_26001', nis: '26001', nisn: '0091234501', nik: '3171011205090001', fullName: 'Raka Pratama Wijaya', gender: 'L', birthPlace: 'Jakarta', birthDate: '2010-05-12', religion: 'Islam', address: 'Jl. Melati No. 14, Harapan Jaya', fatherName: 'Hendra Wijaya', motherName: 'Ratna Sari', parentPhone: '081234560001', originSchool: 'SMPN 2 Nusantara', entryYear: '2026', classId: 'kls_x_a', className: 'X-A', status: 'aktif', photoUrl: STUDENT_AVATAR_SAMPLE, qrCodeValue: 'SSMS-STU:26001:std_26001' },
    { id: 'std_26002', nis: '26002', nisn: '0091234502', nik: '3171015408090002', fullName: 'Nadia Putri Azzahra', gender: 'P', birthPlace: 'Bekasi', birthDate: '2010-08-14', religion: 'Islam', address: 'Jl. Cempaka Timur No. 7', fatherName: 'Darmawan', motherName: 'Siti Aminah', parentPhone: '081234560002', originSchool: 'SMPN 4 Nusantara', entryYear: '2026', classId: 'kls_x_a', className: 'X-A', status: 'baru', photoUrl: '', qrCodeValue: 'SSMS-STU:26002:std_26002' },
    { id: 'std_25011', nis: '25011', nisn: '0081234511', nik: '3171011903080011', fullName: 'Fajar Ramadhan', gender: 'L', birthPlace: 'Bandung', birthDate: '2009-03-19', religion: 'Islam', address: 'Jl. Anggrek Blok B3', fatherName: 'Wahyu Hidayat', motherName: 'Lina Marlina', parentPhone: '081234560011', originSchool: 'SMPN 1 Bandung', entryYear: '2025', classId: 'kls_xi_ipa1', className: 'XI-IPA 1', status: 'pindah_masuk', photoUrl: '', qrCodeValue: 'SSMS-STU:25011:std_25011' },
    { id: 'std_25012', nis: '25012', nisn: '0081234512', nik: '3171016211080012', fullName: 'Clara Oktaviani', gender: 'P', birthPlace: 'Surabaya', birthDate: '2009-11-22', religion: 'Kristen', address: 'Jl. Kenanga No. 22', fatherName: 'Yohanes K.', motherName: 'Maria S.', parentPhone: '081234560012', originSchool: 'SMP Harapan', entryYear: '2025', classId: 'kls_xi_ipa1', className: 'XI-IPA 1', status: 'aktif', photoUrl: '', qrCodeValue: 'SSMS-STU:25012:std_25012' },
    { id: 'std_24021', nis: '24021', nisn: '0071234521', nik: '3171010506070021', fullName: 'Dimas Aditya Saputra', gender: 'L', birthPlace: 'Jakarta', birthDate: '2008-06-05', religion: 'Islam', address: 'Jl. Mawar No. 9', fatherName: 'Agus Saputra', motherName: 'Yulianti', parentPhone: '081234560021', originSchool: 'SMPN 2 Nusantara', entryYear: '2024', classId: 'kls_xii_ips1', className: 'XII-IPS 1', status: 'aktif', photoUrl: '', qrCodeValue: 'SSMS-STU:24021:std_24021' },
  ];
  students.forEach((s) => batch.set(doc(db, 'students', s.id), { ...s, createdBy: uid, createdAt: ts, updatedAt: ts }));

  // GTK
  const gtk = [
    { id: 'gtk_01', nip: '197208151998021003', nuptk: '4147750652200013', nik: '3171011508720001', fullName: 'Dr. H. Ahmad Hidayat, M.Pd.', gender: 'L', position: 'Kepala Sekolah', education: 'S3 Manajemen Pendidikan', employmentStatus: 'PNS', extraDuty: 'Manajerial', teachingHours: 6, skNumber: 'SK/821/DISDIK/2023', phone: '08118899001', email: 'kepsek@sman1harapannusantara.sch.id', status: 'aktif' },
    { id: 'gtk_02', nip: '198504102010012014', nuptk: '7742763664210042', nik: '3171015004850002', fullName: 'Siti Rahmawati, S.Pd.', gender: 'P', position: 'Guru Matematika', education: 'S1 Pendidikan Matematika', employmentStatus: 'PNS', extraDuty: 'Wali Kelas X-A', teachingHours: 24, skNumber: 'SK/421/GURU/2024', phone: '08118899002', email: 'siti@sman1harapannusantara.sch.id', status: 'aktif' },
    { id: 'gtk_03', nip: '198902182015031008', nuptk: '9550767668110023', nik: '3171011802890003', fullName: 'Budi Santoso, M.Pd.', gender: 'L', position: 'Guru Fisika', education: 'S2 Pendidikan Fisika', employmentStatus: 'PPPK', extraDuty: 'Waka Kurikulum', teachingHours: 18, skNumber: 'SK/421/GURU/2025', phone: '08118899003', email: 'budi@sman1harapannusantara.sch.id', status: 'aktif' },
    { id: 'gtk_04', nip: '-', nuptk: '1234768669210099', nik: '3171016407920004', fullName: 'Rina Kurniasih, S.E.', gender: 'P', position: 'Bendahara Sekolah', education: 'S1 Akuntansi', employmentStatus: 'Tenaga Kependidikan', extraDuty: 'Pengelola BOS', teachingHours: 0, skNumber: 'SK/102/TU/2025', phone: '08118899004', email: 'bendahara@sman1harapannusantara.sch.id', status: 'aktif' },
  ];
  gtk.forEach((g) => batch.set(doc(db, 'gtk', g.id), { ...g, createdAt: ts, updatedAt: ts }));

  // Subjects
  const subjects = [
    { id: 'mp_mtk', code: 'MTK-10', name: 'Matematika', group: 'Wajib', gradeLevel: '10', teacherId: 'gtk_02', teacherName: 'Siti Rahmawati, S.Pd.', hoursPerWeek: 4, kkm: 75 },
    { id: 'mp_bin', code: 'BIN-10', name: 'Bahasa Indonesia', group: 'Wajib', gradeLevel: '10', teacherId: 'gtk_02', teacherName: 'Siti Rahmawati, S.Pd.', hoursPerWeek: 4, kkm: 75 },
    { id: 'mp_fis', code: 'FIS-11', name: 'Fisika', group: 'Peminatan', gradeLevel: '11', teacherId: 'gtk_03', teacherName: 'Budi Santoso, M.Pd.', hoursPerWeek: 4, kkm: 78 },
  ];
  subjects.forEach((m) => batch.set(doc(db, 'subjects', m.id), { ...m, createdAt: ts }));

  // Assets
  const assets = [
    { id: 'ast_001', assetNumber: 'INV/2026/001', code: 'KMP-LAB-01', qrCodeValue: 'SSMS-AST:KMP-LAB-01:ast_001', name: 'Komputer All-in-One Lab', category: 'Komputer', brand: 'Lenovo', spec: 'Core i5, RAM 16GB, SSD 512GB', quantity: 20, price: 8500000, purchaseDate: '2026-02-15', fundingSource: 'BOS Reguler', location: 'Lab Komputer 1', condition: 'baik', pic: 'Operator Sekolah', photoUrl: '' },
    { id: 'ast_002', assetNumber: 'INV/2026/002', code: 'PRY-101', qrCodeValue: 'SSMS-AST:PRY-101:ast_002', name: 'Proyektor LCD X-A', category: 'Proyektor', brand: 'Epson', spec: 'EB-E01 3300 Lumens', quantity: 1, price: 5200000, purchaseDate: '2025-07-10', fundingSource: 'BOS Reguler', location: 'R.101', condition: 'rusak_ringan', pic: 'Petugas Inventaris', photoUrl: '' },
    { id: 'ast_003', assetNumber: 'INV/2026/003', code: 'MJK-101', qrCodeValue: 'SSMS-AST:MJK-101:ast_003', name: 'Set Meja dan Kursi Siswa', category: 'Meja dan Kursi', brand: 'Lokal Standar', spec: 'Kayu Jati & Besi Powder Coat', quantity: 36, price: 650000, purchaseDate: '2024-06-20', fundingSource: 'DAK Pendidikan', location: 'R.101', condition: 'baik', pic: 'Wali Kelas X-A', photoUrl: '' },
  ];
  assets.forEach((a) => batch.set(doc(db, 'assets', a.id), { ...a, createdAt: ts, updatedAt: ts }));

  // Library books
  const books = [
    { id: 'bk_001', code: 'PERP-MTK-001', isbn: '978-602-244-801-1', title: 'Matematika SMA Kelas X Kurikulum Merdeka', author: 'Dicky Susanto dkk.', publisher: 'Kemendikbudristek', year: '2024', category: 'Buku Teks', shelf: 'Rak A-01', stockTotal: 40, stockAvailable: 38, condition: 'baik', price: 45000 },
    { id: 'bk_002', code: 'PERP-FIK-002', isbn: '978-979-3062-79-2', title: 'Laskar Pelangi', author: 'Andrea Hirata', publisher: 'Bentang Pustaka', year: '2020', category: 'Fiksi Sastra', shelf: 'Rak C-04', stockTotal: 12, stockAvailable: 11, condition: 'baik', price: 89000 },
    { id: 'bk_003', code: 'PERP-SCI-003', isbn: '978-602-427-901-3', title: 'Fisika Dasar untuk SMA/MA', author: 'Marthen Kanginan', publisher: 'Erlangga', year: '2023', category: 'Referensi Sains', shelf: 'Rak B-02', stockTotal: 25, stockAvailable: 25, condition: 'baik', price: 112000 },
  ];
  books.forEach((b) => batch.set(doc(db, 'books', b.id), { ...b, createdAt: ts, updatedAt: ts }));

  // Finance transactions
  const txs = [
    { id: 'tx_001', txNumber: 'BKU-2026-001', receiptNumber: 'KWT-2026-001', date: today, type: 'masuk', ledger: 'bank', accountCode: '4.1.01', fundingSource: 'BOS Reguler', category: 'Penerimaan Dana BOS', description: 'Penyaluran Dana BOS Reguler Tahap I Tahun 2026', amount: 185000000, taxAmount: 0, status: 'verified', locked: true, createdBy: uid, verifiedBy: uid, verifiedAt: ts },
    { id: 'tx_002', txNumber: 'BKU-2026-002', receiptNumber: 'KWT-2026-002', date: today, type: 'keluar', ledger: 'bku', accountCode: '5.1.02', fundingSource: 'BOS Reguler', category: 'Belanja Operasional', description: 'Pengadaan ATK dan Kertas Ujian Semester Ganjil', amount: 4250000, taxAmount: 0, status: 'draft', locked: false, createdBy: uid },
  ];
  txs.forEach((t) => batch.set(doc(db, 'transactions', t.id), { ...t, createdAt: ts, updatedAt: ts }));

  // Planning programs
  const plans = [
    { id: 'pln_001', type: 'rkas', title: 'Digitalisasi Administrasi & Kartu Pelajar QR', indicator: '100% siswa memiliki kartu QR aktif', pic: 'Operator Sekolah', schedule: 'Semester Ganjil 2026', targetValue: 100, realizedValue: 82, budgetPlan: 12000000, budgetRealized: 9500000, status: 'berjalan', priority: 'Tinggi', notes: 'Menunggu pencetakan gelombang akhir kelas X.', academicYear: '2026/2027', createdBy: uid },
    { id: 'pln_002', type: 'rkt', title: 'Pembaruan Koleksi Buku Kurikulum Merdeka', indicator: '300 eksemplar baru terinput katalog', pic: 'Petugas Perpustakaan', schedule: 'Triwulan III 2026', targetValue: 100, realizedValue: 100, budgetPlan: 18000000, budgetRealized: 17400000, status: 'terlaksana', priority: 'Sedang', notes: 'Seluruh buku telah diberi label barcode.', academicYear: '2026/2027', createdBy: uid },
    { id: 'pln_003', type: 'rkjm', title: 'Rehabilitasi Atap Laboratorium IPA', indicator: 'Kondisi ruang lab 100% layak pakai', pic: 'Petugas Inventaris', schedule: 'Triwulan IV 2026', targetValue: 100, realizedValue: 0, budgetPlan: 45000000, budgetRealized: 0, status: 'belum', priority: 'Tinggi', notes: 'Menunggu persetujuan RAB final.', academicYear: '2026/2027', createdBy: uid },
  ];
  plans.forEach((p) => batch.set(doc(db, 'planning', p.id), { ...p, createdAt: ts, updatedAt: ts }));

  // Calendar events
  const events = [
    { id: 'evt_001', title: 'Rapat Koordinasi Awal Semester Ganjil', date: today, category: 'Rapat', location: 'Aula Sekolah', pic: 'Kepala Sekolah', description: 'Evaluasi program dan pembagian tugas mengajar.' },
    { id: 'evt_002', title: 'Penilaian Akhir Semester (PAS) Ganjil', date: '2026-12-28', endDate: '2027-01-05', category: 'Ujian', location: 'Seluruh Ruang Kelas', pic: 'Waka Kurikulum', description: 'Ujian terpadu berbasis komputer dan tertulis.' },
  ];
  events.forEach((e) => batch.set(doc(db, 'calendar_events', e.id), { ...e, createdAt: ts, updatedAt: ts }));

  // Letters
  batch.set(doc(db, 'letters', 'ltr_001'), {
    letterNumber: '421.3/014/SMAN1/2026',
    direction: 'keluar',
    category: 'Surat Tugas',
    date: today,
    senderOrRecipient: 'Budi Santoso, M.Pd.',
    subject: 'Surat Tugas Workshop Kurikulum Merdeka Tingkat Kota',
    disposition: 'Dilaksanakan dengan baik dan laporkan hasilnya',
    status: 'selesai',
    summary: 'Penugasan mengikuti lokakarya penyusunan modul ajar di Dinas Pendidikan.',
    createdBy: uid,
    createdAt: ts,
  });

  // Audit log
  batch.set(doc(db, 'audit_logs', 'log_init'), {
    userId: uid,
    userEmail: '',
    userName: displayName,
    userRole: 'kepala_sekolah',
    module: 'Sistem',
    action: 'INISIALISASI',
    summary: 'Memuat data contoh awal sekolah terpadu ke database utama Firestore.',
    createdAt: ts,
  });

  await batch.commit();
}
