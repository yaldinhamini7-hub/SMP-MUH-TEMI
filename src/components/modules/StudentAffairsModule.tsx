import React, { useMemo, useState } from 'react';
import { Plus, Printer, Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { StudentAffairsRecord } from '../../types/ssms';
import { exportTableToPdf, exportToExcel, formatDateId, nowIso, safeId, todayIso } from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';

const LABELS: Record<StudentAffairsRecord['type'], string> = {
  osis: 'Organisasi / OSIS',
  ekskul: 'Ekstrakurikuler',
  prestasi: 'Prestasi',
  pelanggaran: 'Pelanggaran & Poin',
  pembinaan: 'Pembinaan',
  konseling: 'Konseling (BK)',
  pip: 'Penerima PIP',
  lomba: 'Kegiatan Lomba',
  dokumentasi: 'Dokumentasi Kegiatan',
};

export function StudentAffairsModule() {
  const { data, saveRecord, notify, firebaseUser, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || ['waka_kesiswaan', 'wali_kelas'].includes(effectiveRole);

  const [tab, setTab] = useState<'all' | StudentAffairsRecord['type']>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    type: 'prestasi' as StudentAffairsRecord['type'],
    studentId: '',
    title: '',
    category: '',
    date: todayIso(),
    points: 0,
    status: 'Aktif',
    description: '',
    handler: '',
  });

  const filtered = useMemo(
    () => data.studentAffairs.filter((r) => tab === 'all' || r.type === tab),
    [data.studentAffairs, tab]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = data.students.find((s) => s.id === form.studentId);
    await saveRecord(
      'student_affairs',
      safeId('saf'),
      {
        ...form,
        points: Number(form.points) || 0,
        studentName: stu?.fullName || 'Kolektif / Organisasi',
        className: stu?.className || '-',
        createdBy: firebaseUser?.uid || '',
        createdAt: nowIso(),
      },
      'Kesiswaan',
      'TAMBAH',
      `Mencatat ${LABELS[form.type]}: ${form.title}.`
    );
    setModalOpen(false);
    notify('success', 'Data kesiswaan berhasil disimpan.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kesiswaan & Kedisiplinan"
        subtitle="OSIS, ekstrakurikuler, prestasi, sistem poin pelanggaran, pembinaan, konseling, penerima PIP, dan lomba."
        actions={
          <>
            <button type="button" onClick={() => exportToExcel(`kesiswaan-${todayIso()}.xlsx`, 'Kesiswaan', filtered.map((r) => ({ Jenis: LABELS[r.type], Tanggal: r.date, Siswa: r.studentName, Kelas: r.className, Judul: r.title, Poin: r.points, Status: r.status, Pembina: r.handler })))} className={btnSecondary}><Download className="w-4 h-4" /> Excel</button>
            <button type="button" onClick={() => exportTableToPdf({ title: 'LAPORAN KESISWAAN', profile: data.schoolProfile, columns: ['Tanggal', 'Jenis', 'Siswa / Unit', 'Judul Kegiatan', 'Poin', 'Status'], rows: filtered.map((r) => [formatDateId(r.date), LABELS[r.type], r.studentName, r.title, r.points, r.status]), filename: 'laporan-kesiswaan.pdf' })} className={btnSecondary}><Printer className="w-4 h-4" /> PDF</button>
            {canEdit && <button type="button" onClick={() => setModalOpen(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Tambah Data</button>}
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setTab('all')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${tab === 'all' ? 'bg-[#0F2140] text-white border-[#0F2140]' : 'bg-white text-slate-600 border-slate-200'}`}>Semua</button>
        {(Object.keys(LABELS) as StudentAffairsRecord['type'][]).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${tab === k ? 'bg-[#0F2140] text-white border-[#0F2140]' : 'bg-white text-slate-600 border-slate-200'}`}>{LABELS[k]}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="Belum ada data kesiswaan" description="Catat kepengurusan OSIS, ekskul, prestasi siswa, poin pelanggaran, atau penerima beasiswa PIP." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
                <tr><th className="px-4 py-3">Tanggal</th><th className="px-4 py-3">Jenis</th><th className="px-4 py-3">Siswa / Unit</th><th className="px-4 py-3">Judul & Uraian</th><th className="px-4 py-3 text-right">Poin</th><th className="px-4 py-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 text-xs">{formatDateId(r.date)}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#0F2140]">{LABELS[r.type]}</td>
                    <td className="px-4 py-3 text-xs"><strong>{r.studentName}</strong><div className="text-slate-500">{r.className}</div></td>
                    <td className="px-4 py-3"><p className="font-semibold text-[#0F2140]">{r.title}</p><p className="text-xs text-slate-500">{r.description}</p></td>
                    <td className={`px-4 py-3 text-right font-mono text-xs font-bold ${r.type === 'pelanggaran' ? 'text-red-600' : 'text-emerald-700'}`}>{r.points || 0}</td>
                    <td className="px-4 py-3 text-xs">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Tambah Catatan Kesiswaan" onClose={() => setModalOpen(false)} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Jenis Data">
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as StudentAffairsRecord['type'] })}>
                {(Object.keys(LABELS) as StudentAffairsRecord['type'][]).map((k) => <option key={k} value={k}>{LABELS[k]}</option>)}
              </select>
            </Field>
            <Field label="Siswa (Opsional untuk OSIS/Ekskul)">
              <select className={inputCls} value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
                <option value="">-- Kolektif / Organisasi --</option>
                {data.students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
              </select>
            </Field>
            <Field label="Judul / Kegiatan" required><input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Tanggal"><input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Poin Kedisiplinan / Prestasi"><input type="number" className={inputCls} value={form.points} onChange={(e) => setForm({ ...form, points: Number(e.target.value) })} /></Field>
            <Field label="Pembina / Penanggung Jawab"><input className={inputCls} value={form.handler} onChange={(e) => setForm({ ...form, handler: e.target.value })} /></Field>
          </div>
          <Field label="Uraian"><textarea rows={3} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan</button></div>
        </form>
      </Modal>
    </div>
  );
}
