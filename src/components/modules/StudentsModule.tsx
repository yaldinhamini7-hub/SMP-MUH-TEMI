import React, { useMemo, useState } from 'react';
import {
  Plus, Search, Edit2, Trash2, Upload, Download, Printer, FileText, History,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { STUDENT_AVATAR_SAMPLE, type Student, type StudentStatus } from '../../types/ssms';
import {
  compressImageToDataUrl,
  exportTableToPdf,
  exportToExcel,
  formatDateId,
  nowIso,
  parseSpreadsheetFile,
  printCurrentView,
  safeId,
  todayIso,
} from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';
import { OfficialLetterhead } from '../OfficialLetterhead';
import { QrCodeImg } from '../QrCodeTools';

const STATUS_LABELS: Record<StudentStatus, string> = {
  aktif: 'Aktif',
  baru: 'Siswa Baru',
  pindah_masuk: 'Pindah Masuk',
  pindah_keluar: 'Pindah Keluar',
  lulus: 'Lulus',
  nonaktif: 'Arsip Nonaktif',
};

const emptyForm = (defaultClassId = '', defaultClassName = ''): Omit<Student, 'id' | 'qrCodeValue'> => ({
  nis: '',
  nisn: '',
  nik: '',
  fullName: '',
  gender: 'L',
  birthPlace: '',
  birthDate: '',
  religion: 'Islam',
  address: '',
  fatherName: '',
  motherName: '',
  parentPhone: '',
  originSchool: '',
  entryYear: String(new Date().getFullYear()),
  classId: defaultClassId,
  className: defaultClassName,
  status: 'aktif',
  photoUrl: '',
});

export function StudentsModule() {
  const { data, saveRecord, deleteRecord, confirmAction, notify, firebaseUser, account, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || ['tata_usaha', 'waka_kesiswaan'].includes(effectiveRole);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [biodataStudent, setBiodataStudent] = useState<Student | null>(null);
  const [historyStudentId, setHistoryStudentId] = useState<string | null>(null);

  const scopedStudents = useMemo(() => {
    let list = data.students;
    if (effectiveRole === 'wali_kelas' && account?.assignedClassId && !isAdmin) {
      list = list.filter((s) => s.classId === account.assignedClassId);
    }
    return list;
  }, [data.students, effectiveRole, account, isAdmin]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedStudents.filter((s) => {
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        (s.nisn || '').toLowerCase().includes(q) ||
        (s.className || '').toLowerCase().includes(q)
      );
    });
  }, [scopedStudents, search, classFilter, statusFilter]);

  const openCreate = () => {
    const defCls = data.classes[0];
    setEditingId(null);
    setForm(emptyForm(defCls?.id || 'kls_umum', defCls?.name || 'Umum'));
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditingId(s.id);
    setForm({
      nis: s.nis,
      nisn: s.nisn || '',
      nik: s.nik || '',
      fullName: s.fullName,
      gender: s.gender,
      birthPlace: s.birthPlace || '',
      birthDate: s.birthDate || '',
      religion: s.religion || 'Islam',
      address: s.address || '',
      fatherName: s.fatherName || '',
      motherName: s.motherName || '',
      parentPhone: s.parentPhone || '',
      originSchool: s.originSchool || '',
      entryYear: s.entryYear || String(new Date().getFullYear()),
      classId: s.classId,
      className: s.className || '',
      status: s.status,
      photoUrl: s.photoUrl || '',
    });
    setFormOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageToDataUrl(file, 220, 0.72);
      setForm((prev) => ({ ...prev, photoUrl: url }));
    } catch {
      notify('error', 'Gagal memproses foto siswa.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nis.trim() || !form.fullName.trim()) {
      notify('error', 'NIS dan Nama Lengkap wajib diisi.');
      return;
    }
    const duplicate = data.students.find(
      (s) => s.nis.trim() === form.nis.trim() && s.id !== editingId
    );
    if (duplicate) {
      notify('error', `NIS ${form.nis} sudah terdaftar atas nama ${duplicate.fullName}.`);
      return;
    }

    const id = editingId || safeId('std');
    const cls = data.classes.find((c) => c.id === form.classId);
    const qrCodeValue = `SSMS-STU:${form.nis.trim()}:${id}`;
    const payload = {
      ...form,
      nis: form.nis.trim(),
      fullName: form.fullName.trim(),
      className: cls?.name || form.className || 'Umum',
      qrCodeValue,
      createdBy: firebaseUser?.uid || '',
      updatedAt: nowIso(),
      ...(editingId ? {} : { createdAt: nowIso() }),
    };

    await saveRecord(
      'students',
      id,
      payload,
      'Data Induk Siswa',
      editingId ? 'UBAH' : 'TAMBAH',
      `${editingId ? 'Memperbarui' : 'Menambahkan'} data siswa ${payload.fullName} (NIS ${payload.nis}).`
    );

    await saveRecord('student_history', safeId('sh'), {
      studentId: id,
      studentName: payload.fullName,
      action: editingId ? 'Pembaruan Biodata' : 'Registrasi Siswa Baru',
      summary: `Status: ${STATUS_LABELS[payload.status]} · Kelas: ${payload.className}`,
      changedBy: firebaseUser?.uid || '',
      changedByName: account?.displayName || 'Petugas',
      createdAt: nowIso(),
    });

    setFormOpen(false);
    notify('success', `Data siswa ${payload.fullName} berhasil disimpan.`);
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      if (rows.length === 0) {
        notify('error', 'Berkas Excel kosong atau tidak terbaca.');
        return;
      }
      let imported = 0;
      const defaultCls = data.classes[0];
      for (const r of rows.slice(0, 50)) {
        const nis = String(r.NIS ?? r.nis ?? '').trim();
        const fullName = String(r['Nama Lengkap'] ?? r.Nama ?? r.fullName ?? '').trim();
        if (!nis || !fullName) continue;
        if (data.students.some((s) => s.nis === nis)) continue;
        const id = safeId('std');
        const clsName = String(r.Kelas ?? r.className ?? defaultCls?.name ?? 'Umum').trim();
        const matchedCls = data.classes.find((c) => c.name.toLowerCase() === clsName.toLowerCase()) || defaultCls;
        await saveRecord('students', id, {
          nis,
          nisn: String(r.NISN ?? r.nisn ?? ''),
          nik: String(r.NIK ?? r.nik ?? ''),
          fullName,
          gender: String(r.JK ?? r.gender ?? 'L').toUpperCase().startsWith('P') ? 'P' : 'L',
          birthPlace: String(r['Tempat Lahir'] ?? ''),
          birthDate: String(r['Tanggal Lahir'] ?? ''),
          religion: String(r.Agama ?? 'Islam'),
          address: String(r.Alamat ?? ''),
          fatherName: String(r['Nama Ayah'] ?? ''),
          motherName: String(r['Nama Ibu'] ?? ''),
          parentPhone: String(r['No HP Ortu'] ?? r.parentPhone ?? ''),
          originSchool: String(r['Asal Sekolah'] ?? ''),
          entryYear: String(r['Tahun Masuk'] ?? new Date().getFullYear()),
          classId: matchedCls?.id || 'kls_umum',
          className: matchedCls?.name || clsName,
          status: 'aktif',
          qrCodeValue: `SSMS-STU:${nis}:${id}`,
          createdBy: firebaseUser?.uid || '',
          createdAt: nowIso(),
          updatedAt: nowIso(),
        });
        imported++;
      }
      notify('success', `Berhasil mengimpor ${imported} data siswa dari Excel.`);
    } catch {
      notify('error', 'Format berkas Excel tidak sesuai. Gunakan kolom NIS, NISN, Nama Lengkap, JK, Kelas.');
    }
    e.target.value = '';
  };

  const handleExportExcel = () => {
    exportToExcel(
      `database-siswa-${todayIso()}.xlsx`,
      'Data Siswa',
      filtered.map((s) => ({
        NIS: s.nis,
        NISN: s.nisn,
        NIK: s.nik,
        'Nama Lengkap': s.fullName,
        JK: s.gender,
        'Tempat Lahir': s.birthPlace,
        'Tanggal Lahir': s.birthDate,
        Agama: s.religion,
        Kelas: s.className,
        Status: STATUS_LABELS[s.status],
        'Nama Ayah': s.fatherName,
        'Nama Ibu': s.motherName,
        'Telepon Ortu': s.parentPhone,
        Alamat: s.address,
        'Asal Sekolah': s.originSchool,
        'Tahun Masuk': s.entryYear,
        'Kode QR': s.qrCodeValue,
      }))
    );
    notify('success', 'Data siswa berhasil diekspor ke Excel.');
  };

  const handleExportPdf = () => {
    const clsLabel = classFilter === 'all' ? 'Semua Kelas' : (data.classes.find((c) => c.id === classFilter)?.name || 'Kelas');
    exportTableToPdf({
      title: `DAFTAR PESERTA DIDIK — ${clsLabel.toUpperCase()}`,
      subtitle: `Tahun Pelajaran ${data.schoolProfile.academicYear} · Total: ${filtered.length} siswa`,
      profile: data.schoolProfile,
      columns: ['No', 'NIS', 'NISN', 'Nama Lengkap', 'L/P', 'Kelas', 'Status', 'No HP Ortu'],
      rows: filtered.map((s, idx) => [
        idx + 1, s.nis, s.nisn || '-', s.fullName, s.gender, s.className || '-', STATUS_LABELS[s.status], s.parentPhone || '-',
      ]),
      filename: `daftar-siswa-${todayIso()}.pdf`,
    });
  };

  const studentHistories = useMemo(
    () => data.studentHistory.filter((h) => h.studentId === historyStudentId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data.studentHistory, historyStudentId]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Database Induk Siswa"
        subtitle="Pusat seluruh data peserta didik yang terhubung ke Kartu QR, Mutasi, Wali Kelas, Perpustakaan, Kesiswaan, dan Rapor."
        actions={
          <>
            {canEdit && (
              <>
                <label className={`${btnSecondary} cursor-pointer`}>
                  <Upload className="w-4 h-4" /> Import Excel
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportExcel} className="hidden" />
                </label>
                <button type="button" onClick={handleExportExcel} className={btnSecondary}>
                  <Download className="w-4 h-4" /> Export Excel
                </button>
              </>
            )}
            <button type="button" onClick={handleExportPdf} className={btnSecondary}>
              <Printer className="w-4 h-4" /> Cetak Daftar PDF
            </button>
            {canEdit && (
              <button type="button" onClick={openCreate} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Tambah Siswa
              </button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row gap-3 no-print">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa, NIS, NISN, atau kelas..."
            className={`${inputCls} pl-9`}
          />
        </div>
        <select className={`${inputCls} md:w-48`} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="all">Semua Kelas</option>
          {data.classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select className={`${inputCls} md:w-48`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">Semua Status</option>
          {(Object.keys(STATUS_LABELS) as StudentStatus[]).map((st) => (
            <option key={st} value={st}>{STATUS_LABELS[st]}</option>
          ))}
        </select>
      </div>

      {/* Data Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data siswa yang cocok"
          description="Tambahkan peserta didik baru secara manual atau impor berkas Excel dengan kolom NIS, NISN, Nama Lengkap, JK, dan Kelas."
          action={canEdit ? <button type="button" onClick={openCreate} className={btnPrimary}><Plus className="w-4 h-4" /> Tambah Siswa Pertama</button> : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] text-[#0F2140] border-b border-slate-200 text-xs font-semibold">
                <tr>
                  <th className="px-4 py-3">NIS / NISN</th>
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3">L/P</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Telepon Ortu</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F8FAFD] transition-colors">
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      <div className="font-semibold text-[#0F2140]">{s.nis}</div>
                      <div className="text-slate-500">{s.nisn || '-'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0F2140]">{s.fullName}</div>
                      <div className="text-xs text-slate-500">{s.birthPlace ? `${s.birthPlace}, ` : ''}{s.birthDate || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{s.gender}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#0F2140]">{s.className || '-'}</td>
                    <td className="px-4 py-3 text-xs">
                      <span className={`font-semibold ${
                        ['aktif', 'baru', 'pindah_masuk'].includes(s.status)
                          ? 'text-emerald-700'
                          : s.status === 'lulus'
                          ? 'text-[#2E7DD1]'
                          : 'text-slate-500'
                      }`}>
                        {STATUS_LABELS[s.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">{s.parentPhone || '-'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" title="Cetak Biodata" onClick={() => setBiodataStudent(s)} className="p-1.5 text-slate-500 hover:text-[#0F2140] hover:bg-slate-100 rounded-lg">
                          <FileText className="w-4 h-4" />
                        </button>
                        <button type="button" title="Riwayat Perubahan" onClick={() => setHistoryStudentId(s.id)} className="p-1.5 text-slate-500 hover:text-[#0F2140] hover:bg-slate-100 rounded-lg">
                          <History className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <button type="button" title="Edit Siswa" onClick={() => openEdit(s)} className="p-1.5 text-slate-500 hover:text-[#2E7DD1] hover:bg-blue-50 rounded-lg">
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            title="Hapus Siswa"
                            onClick={() =>
                              confirmAction({
                                title: 'Hapus Data Siswa',
                                message: `Yakin ingin menghapus data ${s.fullName} (NIS ${s.nis}) secara permanen?`,
                                onConfirm: () => deleteRecord('students', s.id, 'Data Induk Siswa', `Menghapus siswa ${s.fullName} (NIS ${s.nis})`),
                              })
                            }
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 bg-[#F8FAFD] border-t border-slate-200 text-xs text-slate-500 tabular-nums">
            Menampilkan {filtered.length} dari {scopedStudents.length} peserta didik
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal open={formOpen} title={editingId ? 'Edit Data Induk Siswa' : 'Tambah Siswa Baru'} onClose={() => setFormOpen(false)} size="xl">
        <form onSubmit={handleSave} className="space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-4 border-b border-slate-200">
            <img
              src={form.photoUrl || STUDENT_AVATAR_SAMPLE}
              alt="Foto siswa"
              referrerPolicy="no-referrer"
              className="w-16 h-20 object-cover rounded-lg border border-slate-200 bg-slate-50"
            />
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#0F2140]">Pas Foto Siswa (Untuk Kartu Pelajar & Biodata)</p>
              <label className={`${btnSecondary} cursor-pointer text-xs`}>
                <Upload className="w-3.5 h-3.5" /> Unggah Foto
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="NIS (Nomor Induk Sekolah)" required>
              <input className={`${inputCls} font-mono`} required value={form.nis} onChange={(e) => setForm({ ...form, nis: e.target.value })} />
            </Field>
            <Field label="NISN">
              <input className={`${inputCls} font-mono`} value={form.nisn} onChange={(e) => setForm({ ...form, nisn: e.target.value })} />
            </Field>
            <Field label="NIK">
              <input className={`${inputCls} font-mono`} value={form.nik} onChange={(e) => setForm({ ...form, nik: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Nama Lengkap" required>
                <input className={inputCls} required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              </Field>
            </div>
            <Field label="Jenis Kelamin" required>
              <select className={inputCls} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' })}>
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </Field>
            <Field label="Tempat Lahir">
              <input className={inputCls} value={form.birthPlace} onChange={(e) => setForm({ ...form, birthPlace: e.target.value })} />
            </Field>
            <Field label="Tanggal Lahir">
              <input type="date" className={inputCls} value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
            </Field>
            <Field label="Agama">
              <select className={inputCls} value={form.religion} onChange={(e) => setForm({ ...form, religion: e.target.value })}>
                {['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </Field>
            <Field label="Kelas / Rombel" required>
              <select className={inputCls} value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                {data.classes.length === 0 && <option value="kls_umum">Umum</option>}
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Status Siswa" required>
              <select className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}>
                {(Object.keys(STATUS_LABELS) as StudentStatus[]).map((st) => (
                  <option key={st} value={st}>{STATUS_LABELS[st]}</option>
                ))}
              </select>
            </Field>
            <Field label="Tahun Masuk">
              <input className={`${inputCls} font-mono`} value={form.entryYear} onChange={(e) => setForm({ ...form, entryYear: e.target.value })} />
            </Field>
            <Field label="Nama Ayah">
              <input className={inputCls} value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} />
            </Field>
            <Field label="Nama Ibu">
              <input className={inputCls} value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} />
            </Field>
            <Field label="No. Telepon Orang Tua">
              <input className={`${inputCls} font-mono`} value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Alamat Lengkap">
                <input className={inputCls} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </Field>
            </div>
            <Field label="Asal Sekolah">
              <input className={inputCls} value={form.originSchool} onChange={(e) => setForm({ ...form, originSchool: e.target.value })} />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondary}>Batal</button>
            <button type="submit" className={btnPrimary}>Simpan Data Siswa</button>
          </div>
        </form>
      </Modal>

      {/* Printable Biodata Dialog */}
      <Modal open={!!biodataStudent} title="Cetak Biodata Resmi Siswa" onClose={() => setBiodataStudent(null)} size="lg">
        {biodataStudent && (
          <div className="space-y-4">
            <div className="flex justify-end no-print">
              <button type="button" onClick={printCurrentView} className={btnPrimary}>
                <Printer className="w-4 h-4" /> Cetak Biodata
              </button>
            </div>
            <div className="border border-slate-200 rounded-lg p-6 bg-white print-container">
              <OfficialLetterhead profile={data.schoolProfile} documentTitle="BIODATA INDUK PESERTA DIDIK" />
              <div className="flex flex-col sm:flex-row gap-6 mt-4">
                <div className="shrink-0 space-y-3 text-center">
                  <img
                    src={biodataStudent.photoUrl || STUDENT_AVATAR_SAMPLE}
                    alt={biodataStudent.fullName}
                    referrerPolicy="no-referrer"
                    className="w-28 h-36 object-cover rounded border border-slate-300 mx-auto"
                  />
                  <QrCodeImg value={biodataStudent.qrCodeValue} size={96} className="mx-auto" />
                </div>
                <table className="flex-1 text-sm">
                  <tbody className="divide-y divide-slate-100">
                    {[
                      ['NIS / NISN', `${biodataStudent.nis} / ${biodataStudent.nisn || '-'}`],
                      ['NIK', biodataStudent.nik || '-'],
                      ['Nama Lengkap', biodataStudent.fullName],
                      ['Jenis Kelamin', biodataStudent.gender === 'L' ? 'Laki-laki' : 'Perempuan'],
                      ['Tempat, Tanggal Lahir', `${biodataStudent.birthPlace || '-'}, ${formatDateId(biodataStudent.birthDate)}`],
                      ['Agama', biodataStudent.religion || '-'],
                      ['Alamat Lengkap', biodataStudent.address || '-'],
                      ['Nama Ayah / Ibu', `${biodataStudent.fatherName || '-'} / ${biodataStudent.motherName || '-'}`],
                      ['Telepon Orang Tua', biodataStudent.parentPhone || '-'],
                      ['Asal Sekolah', biodataStudent.originSchool || '-'],
                      ['Tahun Masuk', biodataStudent.entryYear || '-'],
                      ['Kelas Saat Ini', biodataStudent.className || '-'],
                      ['Status Siswa', STATUS_LABELS[biodataStudent.status]],
                    ].map(([k, v]) => (
                      <tr key={k}>
                        <td className="py-1.5 pr-4 text-slate-600 w-44">{k}</td>
                        <td className="py-1.5 font-semibold text-[#0F2140]">: {v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-8 flex justify-end text-xs text-[#0F2140]">
                <div className="text-center w-56">
                  <p>{data.schoolProfile.regency}, {formatDateId(todayIso())}</p>
                  <p className="mt-1">Kepala Sekolah,</p>
                  <p className="mt-14 font-bold underline">{data.schoolProfile.principalName}</p>
                  <p>NIP. {data.schoolProfile.principalNip}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Change History Modal */}
      <Modal open={!!historyStudentId} title="Riwayat Perubahan Data Siswa" onClose={() => setHistoryStudentId(null)} size="md">
        {studentHistories.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">Belum ada riwayat perubahan tercatat untuk siswa ini.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {studentHistories.map((h) => (
              <li key={h.id} className="py-3">
                <div className="flex justify-between items-center text-xs text-slate-500">
                  <span className="font-semibold text-[#0F2140]">{h.action}</span>
                  <span className="font-mono">{formatDateId(h.createdAt)}</span>
                </div>
                <p className="text-sm text-slate-700 mt-1">{h.summary}</p>
                <p className="text-xs text-slate-400 mt-0.5">Oleh: {h.changedByName}</p>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
