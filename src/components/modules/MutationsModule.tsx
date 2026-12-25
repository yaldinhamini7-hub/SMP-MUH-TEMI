import React, { useMemo, useState } from 'react';
import { Plus, Printer, Download, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MutationType, StudentMutation } from '../../types/ssms';
import { exportTableToPdf, exportToExcel, formatDateId, generateCode, nowIso, printCurrentView, safeId, todayIso } from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';
import { OfficialLetterhead } from '../OfficialLetterhead';

const TYPE_LABELS: Record<MutationType, string> = {
  baru: 'Pendaftaran Siswa Baru',
  pindah_masuk: 'Penerimaan Pindahan',
  pindah_keluar: 'Pindah Sekolah',
  lulus: 'Lulus',
  mengundurkan_diri: 'Mengundurkan Diri',
  lainnya: 'Alasan Lainnya',
};

export function MutationsModule() {
  const { data, saveRecord, notify, firebaseUser, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || effectiveRole === 'tata_usaha';

  const [typeFilter, setTypeFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [letterModal, setLetterModal] = useState<{ mode: 'pindah' | 'aktif'; mutation?: StudentMutation; studentId?: string } | null>(null);
  const [form, setForm] = useState({
    studentId: '',
    type: 'pindah_keluar' as MutationType,
    date: todayIso(),
    letterNumber: generateCode('MUT'),
    schoolOriginOrDest: '',
    classId: '',
    reason: '',
    notes: '',
  });

  const filtered = useMemo(
    () => data.mutations.filter((m) => typeFilter === 'all' || m.type === typeFilter),
    [data.mutations, typeFilter]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = data.students.find((s) => s.id === form.studentId);
    if (!stu) {
      notify('error', 'Pilih siswa terlebih dahulu.');
      return;
    }
    const cls = data.classes.find((c) => c.id === form.classId) || data.classes.find((c) => c.id === stu.classId);
    const id = safeId('mut');
    await saveRecord(
      'mutations',
      id,
      {
        studentId: stu.id,
        studentName: stu.fullName,
        nis: stu.nis,
        nisn: stu.nisn || '',
        type: form.type,
        date: form.date,
        letterNumber: form.letterNumber,
        schoolOriginOrDest: form.schoolOriginOrDest,
        classId: cls?.id || stu.classId,
        className: cls?.name || stu.className,
        reason: form.reason,
        notes: form.notes,
        createdBy: firebaseUser?.uid || '',
        createdAt: nowIso(),
      },
      'Mutasi Siswa',
      'TAMBAH',
      `Mencatat mutasi (${TYPE_LABELS[form.type]}) untuk ${stu.fullName}.`
    );

    // Synchronize student's status in master database
    const newStatus =
      form.type === 'baru' ? 'baru'
      : form.type === 'pindah_masuk' ? 'pindah_masuk'
      : form.type === 'pindah_keluar' ? 'pindah_keluar'
      : form.type === 'lulus' ? 'lulus'
      : 'nonaktif';

    await saveRecord('students', stu.id, {
      status: newStatus,
      ...(cls ? { classId: cls.id, className: cls.name } : {}),
      updatedAt: nowIso(),
    });

    setModalOpen(false);
    notify('success', `Mutasi ${stu.fullName} berhasil dicatat dan status database induk siswa diperbarui.`);
  };

  const handleExportPdf = () => {
    exportTableToPdf({
      title: 'LAPORAN MUTASI & PERGERAKAN PESERTA DIDIK',
      subtitle: `Tahun Pelajaran ${data.schoolProfile.academicYear}`,
      profile: data.schoolProfile,
      columns: ['Tanggal', 'No. Surat', 'NIS', 'Nama Siswa', 'Jenis Mutasi', 'Asal/Tujuan', 'Kelas'],
      rows: filtered.map((m) => [
        formatDateId(m.date), m.letterNumber, m.nis, m.studentName, TYPE_LABELS[m.type], m.schoolOriginOrDest || '-', m.className,
      ]),
      filename: `laporan-mutasi-${todayIso()}.pdf`,
    });
  };

  const handleExportExcel = () => {
    exportToExcel(
      `mutasi-siswa-${todayIso()}.xlsx`,
      'Mutasi Siswa',
      filtered.map((m) => ({
        Tanggal: m.date,
        'No Surat': m.letterNumber,
        NIS: m.nis,
        NISN: m.nisn,
        Nama: m.studentName,
        Jenis: TYPE_LABELS[m.type],
        'Sekolah Asal/Tujuan': m.schoolOriginOrDest,
        Kelas: m.className,
        Alasan: m.reason,
      }))
    );
  };

  const letterStudent = letterModal?.mutation
    ? data.students.find((s) => s.id === letterModal.mutation?.studentId)
    : data.students.find((s) => s.id === letterModal?.studentId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mutasi & Keluar Masuk Siswa"
        subtitle="Setiap mutasi otomatis memperbarui status peserta didik di Database Induk dan siap dicetak menjadi surat resmi."
        actions={
          <>
            <button type="button" onClick={handleExportExcel} className={btnSecondary}>
              <Download className="w-4 h-4" /> Export Excel
            </button>
            <button type="button" onClick={handleExportPdf} className={btnSecondary}>
              <Printer className="w-4 h-4" /> Laporan Mutasi PDF
            </button>
            <button
              type="button"
              onClick={() => setLetterModal({ mode: 'aktif', studentId: data.students[0]?.id })}
              className={btnSecondary}
            >
              <FileText className="w-4 h-4" /> Cetak Surat Aktif
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setForm({
                    studentId: data.students[0]?.id || '',
                    type: 'pindah_keluar',
                    date: todayIso(),
                    letterNumber: generateCode('MUT'),
                    schoolOriginOrDest: '',
                    classId: data.classes[0]?.id || '',
                    reason: '',
                    notes: '',
                  });
                  setModalOpen(true);
                }}
                className={btnPrimary}
              >
                <Plus className="w-4 h-4" /> Catat Mutasi
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-2 no-print">
        {['all', 'baru', 'pindah_masuk', 'pindah_keluar', 'lulus', 'mengundurkan_diri'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              typeFilter === t ? 'bg-[#0F2140] text-white border-[#0F2140]' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t === 'all' ? 'Semua Mutasi' : TYPE_LABELS[t as MutationType]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada catatan mutasi"
          description="Catat siswa baru, pindah masuk, pindah keluar, atau kelulusan agar riwayat pergerakan peserta didik selalu terdokumentasi."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] text-[#0F2140] border-b border-slate-200 text-xs font-semibold">
                <tr>
                  <th className="px-4 py-3">Tanggal & No. Surat</th>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Jenis Mutasi</th>
                  <th className="px-4 py-3">Sekolah Asal / Tujuan</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3 text-right">Surat Resmi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-[#0F2140]">{formatDateId(m.date)}</p>
                      <p className="text-[11px] font-mono text-slate-500">{m.letterNumber}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F2140]">{m.studentName}</p>
                      <p className="text-xs font-mono text-slate-500">NIS {m.nis}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#0F2140]">{TYPE_LABELS[m.type]}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{m.schoolOriginOrDest || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{m.className || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setLetterModal({ mode: 'pindah', mutation: m })}
                        className="text-xs font-semibold text-[#2E7DD1] hover:text-[#0F2140] inline-flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> Cetak Surat
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Catat Mutasi / Keluar Masuk Siswa" onClose={() => setModalOpen(false)} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Pilih Siswa" required>
              <select className={inputCls} required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
                <option value="">-- Pilih Siswa --</option>
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>{s.nis} — {s.fullName} ({s.className})</option>
                ))}
              </select>
            </Field>
            <Field label="Jenis Mutasi" required>
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as MutationType })}>
                {(Object.keys(TYPE_LABELS) as MutationType[]).map((t) => (
                  <option key={t} value={t}>{TYPE_LABELS[t]}</option>
                ))}
              </select>
            </Field>
            <Field label="Tanggal Efektif" required>
              <input type="date" className={inputCls} required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
            <Field label="Nomor Surat Keterangan" required>
              <input className={`${inputCls} font-mono`} required value={form.letterNumber} onChange={(e) => setForm({ ...form, letterNumber: e.target.value })} />
            </Field>
            <Field label="Sekolah Asal / Tujuan">
              <input className={inputCls} value={form.schoolOriginOrDest} onChange={(e) => setForm({ ...form, schoolOriginOrDest: e.target.value })} placeholder="Nama sekolah asal atau tujuan" />
            </Field>
            <Field label="Penempatan Kelas">
              <select className={inputCls} value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Alasan / Keterangan">
            <textarea rows={2} className={inputCls} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button>
            <button type="submit" className={btnPrimary}>Simpan Mutasi</button>
          </div>
        </form>
      </Modal>

      {/* Official Letter Print Dialog */}
      <Modal
        open={!!letterModal}
        title={letterModal?.mode === 'aktif' ? 'Cetak Surat Keterangan Siswa Aktif' : 'Cetak Surat Keterangan Pindah / Mutasi'}
        onClose={() => setLetterModal(null)}
        size="lg"
      >
        {letterModal && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 no-print">
              {letterModal.mode === 'aktif' && (
                <select
                  className={`${inputCls} max-w-sm`}
                  value={letterModal.studentId || ''}
                  onChange={(e) => setLetterModal({ ...letterModal, studentId: e.target.value })}
                >
                  {data.students.map((s) => (
                    <option key={s.id} value={s.id}>{s.nis} — {s.fullName}</option>
                  ))}
                </select>
              )}
              <button type="button" onClick={printCurrentView} className={btnPrimary}>
                <Printer className="w-4 h-4" /> Cetak Dokumen Resmi
              </button>
            </div>
            <div className="border border-slate-200 rounded-lg p-8 bg-white text-sm leading-relaxed text-[#0F2140] print-container">
              <OfficialLetterhead
                profile={data.schoolProfile}
                documentTitle={letterModal.mode === 'aktif' ? 'SURAT KETERANGAN SISWA AKTIF' : 'SURAT KETERANGAN PINDAH / MUTASI'}
                documentNumber={letterModal.mutation?.letterNumber || generateCode('SK-AKTIF')}
              />
              <p className="mt-6">Yang bertanda tangan di bawah ini, Kepala {data.schoolProfile.name}, menerangkan dengan sesungguhnya bahwa:</p>
              <table className="my-5 ml-4 text-sm">
                <tbody>
                  <tr><td className="pr-6 py-1">Nama Lengkap</td><td className="font-bold">: {letterStudent?.fullName || letterModal.mutation?.studentName || '-'}</td></tr>
                  <tr><td className="pr-6 py-1">NIS / NISN</td><td className="font-mono">: {letterStudent?.nis || letterModal.mutation?.nis || '-'} / {letterStudent?.nisn || letterModal.mutation?.nisn || '-'}</td></tr>
                  <tr><td className="pr-6 py-1">Tempat, Tanggal Lahir</td><td>: {letterStudent?.birthPlace || '-'}, {formatDateId(letterStudent?.birthDate)}</td></tr>
                  <tr><td className="pr-6 py-1">Kelas</td><td>: {letterModal.mutation?.className || letterStudent?.className || '-'}</td></tr>
                  <tr><td className="pr-6 py-1">Nama Orang Tua / Wali</td><td>: {letterStudent?.fatherName || '-'} / {letterStudent?.motherName || '-'}</td></tr>
                </tbody>
              </table>
              {letterModal.mode === 'aktif' ? (
                <p>Adalah benar peserta didik yang tercatat aktif pada {data.schoolProfile.name} Tahun Pelajaran {data.schoolProfile.academicYear} Semester {data.schoolProfile.semester}.</p>
              ) : (
                <p>Telah tercatat melakukan mutasi dengan jenis <strong>{letterModal.mutation ? TYPE_LABELS[letterModal.mutation.type] : ''}</strong> tertanggal {formatDateId(letterModal.mutation?.date)} {letterModal.mutation?.schoolOriginOrDest ? `terkait sekolah ${letterModal.mutation.schoolOriginOrDest}` : ''}. Alasan: {letterModal.mutation?.reason || 'Sesuai ketentuan administrasi sekolah'}.</p>
              )}
              <p className="mt-4">Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.</p>
              <div className="mt-12 flex justify-end text-xs">
                <div className="text-center w-60">
                  <p>{data.schoolProfile.regency}, {formatDateId(todayIso())}</p>
                  <p className="mt-1">Kepala Sekolah,</p>
                  <p className="mt-16 font-bold underline">{data.schoolProfile.principalName}</p>
                  <p>NIP. {data.schoolProfile.principalNip}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
