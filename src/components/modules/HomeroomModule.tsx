import React, { useMemo, useState } from 'react';
import { Plus, Printer, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { HomeroomNote } from '../../types/ssms';
import { exportTableToPdf, formatDateId, nowIso, safeId, todayIso } from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';

const NOTE_LABELS: Record<HomeroomNote['type'], string> = {
  perilaku: 'Catatan Perilaku',
  perkembangan: 'Perkembangan Siswa',
  prestasi: 'Prestasi',
  pelanggaran: 'Pelanggaran',
  komunikasi_ortu: 'Komunikasi Orang Tua',
  catatan_rapor: 'Catatan Rapor',
};

export function HomeroomModule() {
  const { data, saveRecord, notify, firebaseUser, account, effectiveRole, isAdmin } = useApp();
  const isWaliRestricted = effectiveRole === 'wali_kelas' && !isAdmin && !!account?.assignedClassId;

  const availableClasses = useMemo(() => {
    if (isWaliRestricted) {
      return data.classes.filter((c) => c.id === account?.assignedClassId);
    }
    return data.classes;
  }, [data.classes, isWaliRestricted, account]);

  const [selectedClassId, setSelectedClassId] = useState<string>(availableClasses[0]?.id || '');
  const activeClassId = selectedClassId && availableClasses.some((c) => c.id === selectedClassId)
    ? selectedClassId
    : (availableClasses[0]?.id || '');
  const activeClass = availableClasses.find((c) => c.id === activeClassId);

  const [tab, setTab] = useState<'students' | 'attendance' | 'notes'>('students');
  const [attDate, setAttDate] = useState(todayIso());
  const [classModal, setClassModal] = useState(false);
  const [noteModal, setNoteModal] = useState(false);
  const [classForm, setClassForm] = useState({ name: '', gradeLevel: '10', major: 'Umum', waliKelasName: '', room: '', capacity: 36 });
  const [noteForm, setNoteForm] = useState({ studentId: '', type: 'perkembangan' as HomeroomNote['type'], title: '', description: '', parentResponse: '' });

  const classStudents = useMemo(
    () => data.students.filter((s) => s.classId === activeClassId && ['aktif', 'baru', 'pindah_masuk'].includes(s.status)),
    [data.students, activeClassId]
  );

  const classNotes = useMemo(
    () => data.homeroomNotes.filter((n) => n.classId === activeClassId),
    [data.homeroomNotes, activeClassId]
  );

  const getAttStatus = (studentId: string): 'H' | 'S' | 'I' | 'A' => {
    const rec = data.attendance.find((a) => a.date === attDate && a.studentId === studentId);
    return rec?.status || 'H';
  };

  const setAttStatus = async (studentId: string, studentName: string, status: 'H' | 'S' | 'I' | 'A') => {
    await saveRecord(
      'attendance',
      `att_${attDate}_${studentId}`,
      {
        date: attDate,
        classId: activeClassId,
        className: activeClass?.name || '',
        studentId,
        studentName,
        status,
        method: 'manual',
        notes: '',
        recordedBy: firebaseUser?.uid || '',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      },
      'Wali Kelas',
      'ABSENSI',
      `Absensi ${studentName} (${activeClass?.name}) tanggal ${attDate}: ${status}.`
    );
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = safeId('kls');
    await saveRecord('classes', id, { ...classForm, waliKelasId: '', academicYear: data.schoolProfile.academicYear, createdAt: nowIso(), updatedAt: nowIso() }, 'Data Kelas', 'TAMBAH', `Menambahkan rombel ${classForm.name}.`);
    setClassModal(false);
    setSelectedClassId(id);
    notify('success', `Rombel ${classForm.name} berhasil ditambahkan.`);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = classStudents.find((s) => s.id === noteForm.studentId);
    if (!stu) return;
    await saveRecord(
      'homeroom_notes',
      safeId('hrn'),
      {
        classId: activeClassId,
        studentId: stu.id,
        studentName: stu.fullName,
        type: noteForm.type,
        date: todayIso(),
        title: noteForm.title,
        description: noteForm.description,
        parentResponse: noteForm.parentResponse,
        createdBy: firebaseUser?.uid || '',
        createdAt: nowIso(),
      },
      'Wali Kelas',
      'CATATAN',
      `Catatan ${NOTE_LABELS[noteForm.type]} untuk ${stu.fullName}.`
    );
    setNoteModal(false);
    notify('success', 'Catatan wali kelas disimpan.');
  };

  const attendanceSummary = (studentId: string) => {
    const recs = data.attendance.filter((a) => a.studentId === studentId);
    return {
      H: recs.filter((r) => r.status === 'H').length,
      S: recs.filter((r) => r.status === 'S').length,
      I: recs.filter((r) => r.status === 'I').length,
      A: recs.filter((r) => r.status === 'A').length,
    };
  };

  const handlePrintRecap = () => {
    exportTableToPdf({
      title: `REKAP KEHADIRAN & DATA KELAS ${activeClass?.name || ''}`,
      subtitle: `Wali Kelas: ${activeClass?.waliKelasName || '-'} · TP ${data.schoolProfile.academicYear}`,
      profile: data.schoolProfile,
      columns: ['NIS', 'Nama Siswa', 'L/P', 'Hadir', 'Sakit', 'Izin', 'Alpha', 'Telp Ortu'],
      rows: classStudents.map((s) => {
        const sum = attendanceSummary(s.id);
        return [s.nis, s.fullName, s.gender, sum.H, sum.S, sum.I, sum.A, s.parentPhone || '-'];
      }),
      filename: `rekap-kelas-${activeClass?.name || 'kelas'}.pdf`,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wali Kelas & Data Kelas"
        subtitle={isWaliRestricted ? `Akses terkunci khusus kelas tugas Anda: ${activeClass?.name || '-'}` : 'Kelola rombongan belajar, absensi harian, catatan perkembangan, dan komunikasi orang tua.'}
        actions={
          <>
            <button type="button" onClick={handlePrintRecap} className={btnSecondary}><Printer className="w-4 h-4" /> Cetak Rekap PDF</button>
            {(isAdmin || effectiveRole === 'waka_kurikulum') && (
              <button type="button" onClick={() => setClassModal(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Tambah Rombel</button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select value={activeClassId} onChange={(e) => setSelectedClassId(e.target.value)} className={`${inputCls} w-52`} disabled={isWaliRestricted}>
            {availableClasses.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.waliKelasName || 'Belum Ada Wali'}</option>)}
          </select>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {([['students', 'Daftar Kelas'], ['attendance', 'Absensi Harian'], ['notes', 'Catatan & Ortu']] as const).map(([k, lbl]) => (
              <button key={k} type="button" onClick={() => setTab(k)} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${tab === k ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}>{lbl}</button>
            ))}
          </div>
        </div>
        {tab === 'attendance' && (
          <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className={`${inputCls} w-44`} />
        )}
        {tab === 'notes' && (
          <button type="button" onClick={() => { setNoteForm({ studentId: classStudents[0]?.id || '', type: 'perkembangan', title: '', description: '', parentResponse: '' }); setNoteModal(true); }} className={btnPrimary}>
            <Plus className="w-4 h-4" /> Tambah Catatan
          </button>
        )}
      </div>

      {!activeClass ? (
        <EmptyState title="Belum ada rombongan belajar" description="Tambahkan rombel terlebih dahulu untuk mengelola absensi dan catatan wali kelas." />
      ) : tab === 'students' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
              <tr>
                <th className="px-4 py-3">NIS</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">L/P</th>
                <th className="px-4 py-3">Orang Tua / Wali</th>
                <th className="px-4 py-3">Rekap (H/S/I/A)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classStudents.map((s) => {
                const sum = attendanceSummary(s.id);
                return (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-mono text-xs">{s.nis}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#0F2140]">{s.fullName}</td>
                    <td className="px-4 py-2.5 text-xs">{s.gender}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{s.fatherName || s.motherName || '-'} · {s.parentPhone || '-'}</td>
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums">{sum.H} / {sum.S} / {sum.I} / {sum.A}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : tab === 'attendance' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
              <tr>
                <th className="px-4 py-3">NIS</th>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-4 py-3">Status Kehadiran ({formatDateId(attDate)})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classStudents.map((s) => {
                const cur = getAttStatus(s.id);
                return (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-mono text-xs">{s.nis}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#0F2140]">{s.fullName}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex gap-1.5">
                        {(['H', 'S', 'I', 'A'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setAttStatus(s.id, s.fullName, st)}
                            className={`px-3 py-1 text-xs font-semibold rounded border transition-colors ${
                              cur === st
                                ? st === 'H' ? 'bg-emerald-700 text-white border-emerald-700'
                                : st === 'S' ? 'bg-amber-600 text-white border-amber-600'
                                : st === 'I' ? 'bg-[#2E7DD1] text-white border-[#2E7DD1]'
                                : 'bg-red-600 text-white border-red-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {st === 'H' ? 'Hadir' : st === 'S' ? 'Sakit' : st === 'I' ? 'Izin' : 'Alpha'}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {classNotes.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">Belum ada catatan wali kelas untuk rombel ini.</p>
          ) : (
            classNotes.map((n) => (
              <div key={n.id} className="p-4">
                <div className="flex justify-between text-xs text-slate-500">
                  <span className="font-semibold text-[#0F2140]">{n.studentName} · {NOTE_LABELS[n.type]}</span>
                  <span className="font-mono">{formatDateId(n.date)}</span>
                </div>
                <p className="text-sm font-semibold text-[#0F2140] mt-1">{n.title}</p>
                <p className="text-sm text-slate-600 mt-0.5">{n.description}</p>
                {n.parentResponse && <p className="text-xs text-[#2E7DD1] mt-1">Tanggapan Orang Tua: {n.parentResponse}</p>}
              </div>
            ))
          )}
        </div>
      )}

      <Modal open={classModal} title="Tambah Rombongan Belajar" onClose={() => setClassModal(false)} size="md">
        <form onSubmit={handleSaveClass} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nama Kelas" required><input className={inputCls} required value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} placeholder="mis. X-B" /></Field>
            <Field label="Tingkat"><select className={inputCls} value={classForm.gradeLevel} onChange={(e) => setClassForm({ ...classForm, gradeLevel: e.target.value })}><option value="10">Kelas 10</option><option value="11">Kelas 11</option><option value="12">Kelas 12</option></select></Field>
            <Field label="Jurusan / Program"><input className={inputCls} value={classForm.major} onChange={(e) => setClassForm({ ...classForm, major: e.target.value })} /></Field>
            <Field label="Ruangan"><input className={inputCls} value={classForm.room} onChange={(e) => setClassForm({ ...classForm, room: e.target.value })} /></Field>
            <Field label="Nama Wali Kelas"><input className={inputCls} value={classForm.waliKelasName} onChange={(e) => setClassForm({ ...classForm, waliKelasName: e.target.value })} /></Field>
            <Field label="Kapasitas"><input type="number" className={inputCls} value={classForm.capacity} onChange={(e) => setClassForm({ ...classForm, capacity: Number(e.target.value) })} /></Field>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setClassModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}><Save className="w-4 h-4" /> Simpan</button></div>
        </form>
      </Modal>

      <Modal open={noteModal} title="Tambah Catatan Wali Kelas" onClose={() => setNoteModal(false)} size="md">
        <form onSubmit={handleSaveNote} className="space-y-4">
          <Field label="Siswa" required>
            <select className={inputCls} required value={noteForm.studentId} onChange={(e) => setNoteForm({ ...noteForm, studentId: e.target.value })}>
              {classStudents.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
            </select>
          </Field>
          <Field label="Jenis Catatan">
            <select className={inputCls} value={noteForm.type} onChange={(e) => setNoteForm({ ...noteForm, type: e.target.value as HomeroomNote['type'] })}>
              {(Object.keys(NOTE_LABELS) as HomeroomNote['type'][]).map((t) => <option key={t} value={t}>{NOTE_LABELS[t]}</option>)}
            </select>
          </Field>
          <Field label="Judul" required><input className={inputCls} required value={noteForm.title} onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })} /></Field>
          <Field label="Uraian" required><textarea rows={3} required className={inputCls} value={noteForm.description} onChange={(e) => setNoteForm({ ...noteForm, description: e.target.value })} /></Field>
          <Field label="Tanggapan / Komunikasi Orang Tua"><input className={inputCls} value={noteForm.parentResponse} onChange={(e) => setNoteForm({ ...noteForm, parentResponse: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setNoteModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Catatan</button></div>
        </form>
      </Modal>
    </div>
  );
}
