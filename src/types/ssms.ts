export type UserRole =
  | 'kepala_sekolah'
  | 'operator'
  | 'tata_usaha'
  | 'bendahara'
  | 'waka_kurikulum'
  | 'waka_kesiswaan'
  | 'wali_kelas'
  | 'guru'
  | 'perpustakaan'
  | 'inventaris'
  | 'pending';

export const ROLE_LABELS: Record<UserRole, string> = {
  kepala_sekolah: 'Kepala Sekolah',
  operator: 'Operator Sekolah',
  tata_usaha: 'Tata Usaha',
  bendahara: 'Bendahara',
  waka_kurikulum: 'Waka Kurikulum',
  waka_kesiswaan: 'Waka Kesiswaan',
  wali_kelas: 'Wali Kelas',
  guru: 'Guru Mata Pelajaran',
  perpustakaan: 'Petugas Perpustakaan',
  inventaris: 'Petugas Inventaris',
  pending: 'Menunggu Persetujuan',
};

export const ASSIGNABLE_ROLES: Exclude<UserRole, 'pending'>[] = [
  'kepala_sekolah',
  'operator',
  'tata_usaha',
  'bendahara',
  'waka_kurikulum',
  'waka_kesiswaan',
  'wali_kelas',
  'guru',
  'perpustakaan',
  'inventaris',
];

export type ModuleId =
  | 'dashboard'
  | 'school_profile'
  | 'students'
  | 'qr_cards'
  | 'mutations'
  | 'inventory'
  | 'library'
  | 'homeroom'
  | 'finance'
  | 'student_affairs'
  | 'curriculum'
  | 'planning'
  | 'letters'
  | 'reports'
  | 'gtk'
  | 'access_security';

export const ROLE_ALLOWED_MODULES: Record<UserRole, ModuleId[]> = {
  kepala_sekolah: [
    'dashboard', 'school_profile', 'students', 'qr_cards', 'mutations',
    'inventory', 'library', 'homeroom', 'finance', 'student_affairs',
    'curriculum', 'planning', 'letters', 'reports', 'gtk', 'access_security',
  ],
  operator: [
    'dashboard', 'school_profile', 'students', 'qr_cards', 'mutations',
    'inventory', 'library', 'homeroom', 'finance', 'student_affairs',
    'curriculum', 'planning', 'letters', 'reports', 'gtk', 'access_security',
  ],
  tata_usaha: ['dashboard', 'school_profile', 'students', 'qr_cards', 'mutations', 'letters', 'gtk', 'inventory'],
  bendahara: ['dashboard', 'finance', 'planning'],
  waka_kurikulum: ['dashboard', 'curriculum', 'reports', 'gtk', 'students', 'planning'],
  waka_kesiswaan: ['dashboard', 'student_affairs', 'students', 'qr_cards', 'homeroom', 'planning'],
  wali_kelas: ['dashboard', 'homeroom', 'students', 'qr_cards', 'reports', 'student_affairs'],
  guru: ['dashboard', 'curriculum', 'reports', 'students'],
  perpustakaan: ['dashboard', 'library', 'qr_cards', 'students'],
  inventaris: ['dashboard', 'inventory', 'qr_cards'],
  pending: [],
};

export interface SchoolProfile {
  name: string;
  npsn: string;
  nss: string;
  address: string;
  village: string;
  district: string;
  regency: string;
  province: string;
  postalCode: string;
  email: string;
  phone: string;
  principalName: string;
  principalNip: string;
  logoUrl: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  vision: string;
  mission: string;
  updatedAt?: string;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  assignedClassId?: string;
  nip?: string;
  status: 'active' | 'inactive';
  photoUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StaffInvite {
  id: string;
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'pending'>;
  assignedClassId?: string;
  nip?: string;
  createdBy?: string;
  createdAt?: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  gradeLevel: string;
  major: string;
  waliKelasId: string;
  waliKelasName: string;
  academicYear: string;
  room: string;
  capacity: number;
  createdAt?: string;
  updatedAt?: string;
}

export type StudentStatus = 'aktif' | 'baru' | 'pindah_masuk' | 'pindah_keluar' | 'lulus' | 'nonaktif';

export interface Student {
  id: string;
  nis: string;
  nisn: string;
  nik: string;
  fullName: string;
  gender: 'L' | 'P';
  birthPlace: string;
  birthDate: string;
  religion: string;
  address: string;
  fatherName: string;
  motherName: string;
  parentPhone: string;
  originSchool: string;
  entryYear: string;
  classId: string;
  className: string;
  status: StudentStatus;
  photoUrl?: string;
  qrCodeValue: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StudentHistory {
  id: string;
  studentId: string;
  studentName: string;
  action: string;
  summary: string;
  changedBy: string;
  changedByName: string;
  createdAt: string;
}

export type MutationType = 'baru' | 'pindah_masuk' | 'pindah_keluar' | 'lulus' | 'mengundurkan_diri' | 'lainnya';

export interface StudentMutation {
  id: string;
  studentId: string;
  studentName: string;
  nis: string;
  nisn: string;
  type: MutationType;
  date: string;
  letterNumber: string;
  schoolOriginOrDest: string;
  classId: string;
  className: string;
  reason: string;
  notes: string;
  createdBy?: string;
  createdAt?: string;
}

export interface QrScanLog {
  id: string;
  targetType: 'siswa' | 'aset' | 'buku';
  targetId: string;
  targetCode: string;
  targetName: string;
  purpose: 'absensi' | 'perpustakaan' | 'verifikasi' | 'inventaris';
  scannedBy: string;
  scannedByName: string;
  notes: string;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  classId: string;
  className: string;
  studentId: string;
  studentName: string;
  status: 'H' | 'S' | 'I' | 'A';
  method: 'manual' | 'qr';
  notes: string;
  recordedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export const ASSET_CATEGORIES = [
  'Tanah',
  'Gedung',
  'Ruang Kelas',
  'Meja dan Kursi',
  'Komputer',
  'Laptop',
  'Printer',
  'Proyektor',
  'Buku',
  'Peralatan Laboratorium',
  'Peralatan Olahraga',
  'Peralatan Kantor',
  'Peralatan Lainnya',
] as const;

export interface AssetItem {
  id: string;
  assetNumber: string;
  code: string;
  qrCodeValue: string;
  name: string;
  category: string;
  brand: string;
  spec: string;
  quantity: number;
  price: number;
  purchaseDate: string;
  fundingSource: string;
  location: string;
  condition: 'baik' | 'rusak_ringan' | 'rusak_berat' | 'dihapus';
  pic: string;
  photoUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssetLog {
  id: string;
  assetId: string;
  assetName: string;
  type: 'mutasi' | 'perbaikan' | 'kerusakan' | 'penghapusan';
  description: string;
  cost: number;
  date: string;
  pic: string;
  createdBy: string;
  createdAt: string;
}

export interface BookItem {
  id: string;
  code: string;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  year: string;
  category: string;
  shelf: string;
  stockTotal: number;
  stockAvailable: number;
  condition: 'baik' | 'rusak' | 'hilang';
  price: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface LibraryLoan {
  id: string;
  bookId: string;
  bookCode: string;
  bookTitle: string;
  studentId: string;
  studentNis: string;
  studentName: string;
  className: string;
  loanDate: string;
  dueDate: string;
  returnDate?: string;
  status: 'dipinjam' | 'dikembalikan' | 'terlambat' | 'hilang' | 'rusak';
  fineAmount: number;
  extensions: number;
  notes: string;
  recordedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FinanceTransaction {
  id: string;
  txNumber: string;
  receiptNumber: string;
  date: string;
  type: 'masuk' | 'keluar';
  ledger: 'bku' | 'kas' | 'bank' | 'pajak';
  accountCode: string;
  fundingSource: string;
  category: string;
  description: string;
  amount: number;
  taxAmount: number;
  status: 'draft' | 'verified';
  locked: boolean;
  proofName?: string;
  proofUrl?: string;
  sourceImport?: string;
  createdBy?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BudgetItem {
  id: string;
  academicYear: string;
  accountCode: string;
  fundingSource: string;
  programName: string;
  category: string;
  plannedAmount: number;
  realizedAmount: number;
  quarter: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StudentAffairsRecord {
  id: string;
  type: 'osis' | 'ekskul' | 'prestasi' | 'pelanggaran' | 'pembinaan' | 'konseling' | 'pip' | 'lomba' | 'dokumentasi';
  studentId?: string;
  studentName: string;
  className: string;
  title: string;
  category: string;
  date: string;
  points: number;
  status: string;
  description: string;
  handler: string;
  createdBy?: string;
  createdAt?: string;
}

export interface GtkMember {
  id: string;
  nip: string;
  nuptk: string;
  nik: string;
  fullName: string;
  gender: 'L' | 'P';
  position: string;
  education: string;
  employmentStatus: 'PNS' | 'PPPK' | 'GTY' | 'GTT' | 'Honorer' | 'Tenaga Kependidikan';
  extraDuty: string;
  teachingHours: number;
  skNumber: string;
  phone: string;
  email: string;
  status: 'aktif' | 'cuti' | 'pindah' | 'pensiun';
  createdAt?: string;
  updatedAt?: string;
}

export interface GtkAttendance {
  id: string;
  gtkId: string;
  gtkName: string;
  date: string;
  status: 'H' | 'S' | 'I' | 'A' | 'DL';
  notes: string;
  recordedBy: string;
  createdAt?: string;
}

export interface SubjectItem {
  id: string;
  code: string;
  name: string;
  group: string;
  gradeLevel: string;
  teacherId: string;
  teacherName: string;
  hoursPerWeek: number;
  kkm: number;
  createdAt?: string;
}

export interface ScheduleItem {
  id: string;
  type: 'pelajaran' | 'ujian';
  classId: string;
  className: string;
  day: string;
  timeStart: string;
  timeEnd: string;
  subjectName: string;
  teacherName: string;
  room: string;
  academicYear: string;
  semester: string;
  createdAt?: string;
}

export interface CurriculumDoc {
  id: string;
  type: 'prota' | 'prosem' | 'modul_ajar' | 'tp' | 'cp' | 'asesmen' | 'supervisi';
  title: string;
  subjectName: string;
  gradeLevel: string;
  semester: string;
  academicYear: string;
  teacherName: string;
  summary: string;
  status: 'draft' | 'disetujui' | 'revisi';
  createdBy?: string;
  createdAt?: string;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  studentName: string;
  nis: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  formative: number;
  summative: number;
  finalScore: number;
  predicate: 'A' | 'B' | 'C' | 'D';
  description: string;
  homeroomNote: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface PlanningItem {
  id: string;
  type: 'eds' | 'swot' | 'rkjm' | 'rkt' | 'rkas' | 'prioritas' | 'monev';
  title: string;
  indicator: string;
  pic: string;
  schedule: string;
  targetValue: number;
  realizedValue: number;
  budgetPlan: number;
  budgetRealized: number;
  status: 'terlaksana' | 'berjalan' | 'belum';
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  notes: string;
  academicYear: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LetterRecord {
  id: string;
  letterNumber: string;
  direction: 'masuk' | 'keluar';
  category: 'Surat Tugas' | 'Surat Undangan' | 'Surat Keterangan' | 'Surat Keputusan' | 'Surat Pindah' | 'Surat Aktif' | 'Surat Dinas';
  date: string;
  senderOrRecipient: string;
  subject: string;
  disposition: string;
  status: 'baru' | 'diproses' | 'selesai' | 'diarsipkan';
  summary: string;
  attachmentName?: string;
  createdBy?: string;
  createdAt?: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  userRole: string;
  module: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  category: 'Akademik' | 'Kesiswaan' | 'Keuangan' | 'Rapat' | 'Ujian' | 'Libur';
  location: string;
  pic: string;
  description: string;
  createdAt?: string;
}

export interface HomeroomNote {
  id: string;
  classId: string;
  studentId: string;
  studentName: string;
  type: 'perilaku' | 'perkembangan' | 'prestasi' | 'pelanggaran' | 'komunikasi_ortu' | 'catatan_rapor';
  date: string;
  title: string;
  description: string;
  parentResponse?: string;
  createdBy?: string;
  createdAt?: string;
}

export const DEFAULT_SCHOOL_LOGO = '/src/assets/images/school_emblem_logo_1798163128215.jpg';
export const CAMPUS_HERO_IMAGE = '/src/assets/images/school_campus_hero_1798163126804.jpg';
export const PRINCIPAL_AVATAR_IMAGE = '/src/assets/images/principal_avatar_1798163128178.jpg';
export const STUDENT_AVATAR_SAMPLE = '/src/assets/images/student_avatar_sample_1798163128473.jpg';

export const DEFAULT_SCHOOL_PROFILE: SchoolProfile = {
  name: 'SMA Negeri 1 Harapan Nusantara',
  npsn: '20104589',
  nss: '301016001045',
  address: 'Jl. Pendidikan Raya No. 12',
  village: 'Harapan Jaya',
  district: 'Cempaka',
  regency: 'Kota Nusantara',
  province: 'DKI Jakarta',
  postalCode: '10510',
  email: 'tu@sman1harapannusantara.sch.id',
  phone: '(021) 425-8890',
  principalName: 'Dr. H. Ahmad Hidayat, M.Pd.',
  principalNip: '19720815 199802 1 003',
  logoUrl: DEFAULT_SCHOOL_LOGO,
  academicYear: '2026/2027',
  semester: 'Ganjil',
  vision: 'Terwujudnya lulusan berkarakter, unggul dalam prestasi akademik dan non-akademik, berwawasan digital, serta peduli lingkungan.',
  mission: '1. Menyelenggarakan pembelajaran mendalam yang berpusat pada peserta didik.\n2. Mengembangkan tata kelola administrasi sekolah berbasis sistem digital terpadu dan transparan.\n3. Menumbuhkan budaya literasi, disiplin, dan keteladanan di seluruh warga sekolah.\n4. Membangun kemitraan strategis bersama orang tua, masyarakat, dan dunia pendidikan.',
};
