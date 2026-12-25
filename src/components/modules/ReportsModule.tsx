import React, { useMemo, useState } from 'react';
import { Plus, Printer, Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computePredicate, exportToExcel, formatDateId, formatScoreDescription, nowIso, printCurrentView, safeId, todayIso } from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';
import { OfficialLetterhead } from '../OfficialLetterhead';

export function ReportsModule() {
  const { data, saveRecord, notify, firebaseUser, account, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || ['waka_kurikulum', 'wali_kelas', 'guru'].includes(effectiveRole);

  const [classFilter, setClassFilter] = useState(account?.assignedClassId || data.classes[0]?.id || 'all');
  const [gradeModal, setGradeModal] = useState(false);
  const [raporStudentId, setRaporStudentId] = useState<string | null>(null);
  const [form, setForm] = useState({
    studentId: '',
    subjectId: '',
    formative: 80,
    summative: 85,
    homeroomNote: '',
  });

  const filteredGrades = useMemo(
    () => data.grades.filter((g) => classFilter === 'all' || g.classId === classFilter),
    [data.grades, classFilter]
  );

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = data.students.find((s) => s.id === form.studentId);
    const sub = data.subjects.find((m) => m.id === form.subjectId);
    if (!stu || !sub) {
      notify('error', 'Pilih siswa dan mata pelajaran.');
      return;
    }
    const formative = Number(form.formative) || 0;
    const summative = Number(form.summative) || 0;
    const finalScore = Math.round(formative * 0.4 + summative * 0.6);
    const predicate = computePredicate(finalScore);
    const description = formatScoreDescription(sub.name, finalScore);
    const id = `grd_${stu.id}_${sub.id}_${data.schoolProfile.semester}`;

    await saveRecord(
      'grades',
      id,
      {
        studentId: stu.id,
        studentName: stu.fullName,
        nis: stu.nis,
        classId: stu.classId,
        className: stu.className,
        subjectId: sub.id,
        subjectName: sub.name,
        academicYear: data.schoolProfile.academicYear,
        semester: data.schoolProfile.semester,
        formative,
        summative,
        finalScore,
        predicate,
        description,
        homeroomNote: form.homeroomNote || 'Pertahankan semangat belajar dan tingkatkan kedisiplinan.',
        updatedBy: firebaseUser?.uid || '',
        updatedAt: nowIso(),
      },
      'Rapor & Nilai',
      'SIMPAN',
      `Input nilai ${sub.name} untuk ${stu.fullName}: Akhir ${finalScore} (${predicate}).`
    );
    setGradeModal(false);
    notify('success', `Nilai ${sub.name} untuk ${stu.fullName} berhasil disimpan.`);
  };

  const raporStudent = data.students.find((s) => s.id === raporStudentId);
  const raporGrades = data.grades.filter((g) => g.studentId === raporStudentId);
  const raporAtt = data.attendance.filter((a) => a.studentId === raporStudentId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rapor & Hasil Belajar"
        subtitle={`Database nilai formatif, sumatif, deskripsi capaian pembelajaran otomatis, dan cetak rapor Semester ${data.schoolProfile.semester} TP ${data.schoolProfile.academicYear}.`}
        actions={
          <>
            <button type="button" onClick={() => exportToExcel(`rekap-nilai-${todayIso()}.xlsx`, 'Nilai', filteredGrades.map((g) => ({ NIS: g.nis, Nama: g.studentName, Kelas: g.className, Mapel: g.subjectName, Formatif: g.formative, Sumatif: g.summative, Akhir: g.finalScore, Predikat: g.predicate, Deskripsi: g.description })))} className={btnSecondary}><Download className="w-4 h-4" /> Excel</button>
            {canEdit && (
              <button type="button" onClick={() => { setForm({ studentId: data.students[0]?.id || '', subjectId: data.subjects[0]?.id || '', formative: 82, summative: 86, homeroomNote: '' }); setGradeModal(true); }} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Input Nilai
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-3 items-center">
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={`${inputCls} w-48`}>
          <option value="all">Semua Kelas</option>
          {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className={`${inputCls} w-64`} onChange={(e) => { if (e.target.value) setRaporStudentId(e.target.value); }} value="">
          <option value="">-- Cetak Rapor Siswa --</option>
          {data.students.map((s) => <option key={s.id} value={s.id}>{s.nis} — {s.fullName} ({s.className})</option>)}
        </select>
      </div>

      {filteredGrades.length === 0 ? (
        <EmptyState title="Belum ada nilai tercatat" description="Input nilai formatif dan sumatif agar sistem menghitung nilai akhir, predikat, dan deskripsi capaian secara otomatis." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
                <tr><th className="px-4 py-3">Siswa</th><th className="px-4 py-3">Mata Pelajaran</th><th className="px-4 py-3 text-right">Formatif</th><th className="px-4 py-3 text-right">Sumatif</th><th className="px-4 py-3 text-right">Nilai Akhir</th><th className="px-4 py-3">Predikat</th><th className="px-4 py-3 text-right">Rapor</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredGrades.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-3"><p className="font-semibold text-[#0F2140]">{g.studentName}</p><p className="text-xs font-mono text-slate-500">{g.nis} · {g.className}</p></td>
                    <td className="px-4 py-3 text-xs font-medium">{g.subjectName}<div className="text-slate-500 line-clamp-1">{g.description}</div></td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{g.formative}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{g.summative}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold text-[#0F2140] tabular-nums">{g.finalScore}</td>
                    <td className="px-4 py-3 font-bold text-xs text-emerald-700">{g.predicate}</td>
                    <td className="px-4 py-3 text-right"><button type="button" onClick={() => setRaporStudentId(g.studentId)} className="text-xs font-semibold text-[#2E7DD1] hover:underline">Cetak Rapor</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={gradeModal} title="Input / Perbarui Nilai Siswa" onClose={() => setGradeModal(false)} size="md">
        <form onSubmit={handleSaveGrade} className="space-y-4">
          <Field label="Siswa" required><select className={inputCls} required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>{data.students.map((s) => <option key={s.id} value={s.id}>{s.nis} — {s.fullName} ({s.className})</option>)}</select></Field>
          <Field label="Mata Pelajaran" required><select className={inputCls} required value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>{data.subjects.map((m) => <option key={m.id} value={m.id}>{m.code} — {m.name}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nilai Formatif (40%)"><input type="number" min={0} max={100} className={`${inputCls} font-mono`} value={form.formative} onChange={(e) => setForm({ ...form, formative: Number(e.target.value) })} /></Field>
            <Field label="Nilai Sumatif (60%)"><input type="number" min={0} max={100} className={`${inputCls} font-mono`} value={form.summative} onChange={(e) => setForm({ ...form, summative: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Catatan Wali Kelas"><textarea rows={2} className={inputCls} value={form.homeroomNote} onChange={(e) => setForm({ ...form, homeroomNote: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setGradeModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Nilai</button></div>
        </form>
      </Modal>

      <Modal open={!!raporStudent} title="Cetak Rapor Hasil Belajar Siswa" onClose={() => setRaporStudentId(null)} size="xl">
        {raporStudent && (
          <div className="space-y-4">
            <div className="flex justify-end no-print"><button type="button" onClick={printCurrentView} className={btnPrimary}><Printer className="w-4 h-4" /> Cetak Rapor PDF</button></div>
            <div className="border border-slate-300 rounded-lg p-7 bg-white print-container text-[#0F2140]">
              <OfficialLetterhead profile={data.schoolProfile} documentTitle="LAPORAN HASIL BELAJAR (RAPOR)" />
              <div className="grid grid-cols-2 gap-2 text-xs mt-4 mb-5">
                <p>Nama Peserta Didik: <strong>{raporStudent.fullName}</strong></p>
                <p>Tahun Pelajaran: <strong>{data.schoolProfile.academicYear}</strong></p>
                <p>NIS / NISN: <span className="font-mono">{raporStudent.nis} / {raporStudent.nisn || '-'}</span></p>
                <p>Semester: <strong>{data.schoolProfile.semester}</strong></p>
                <p>Kelas: <strong>{raporStudent.className}</strong></p>
                <p>Sekolah: {data.schoolProfile.name}</p>
              </div>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead className="bg-[#F4F7FB]">
                  <tr>
                    <th className="border border-slate-300 px-3 py-2 text-left">Mata Pelajaran</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Nilai Akhir</th>
                    <th className="border border-slate-300 px-3 py-2 text-center">Predikat</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">Capaian Pembelajaran</th>
                  </tr>
                </thead>
                <tbody>
                  {raporGrades.length === 0 ? (
                    <tr><td colSpan={4} className="border border-slate-300 px-3 py-4 text-center text-slate-500">Belum ada nilai yang diinput untuk siswa ini.</td></tr>
                  ) : (
                    raporGrades.map((g) => (
                      <tr key={g.id}>
                        <td className="border border-slate-300 px-3 py-2 font-semibold">{g.subjectName}</td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-mono font-bold">{g.finalScore}</td>
                        <td className="border border-slate-300 px-3 py-2 text-center font-bold">{g.predicate}</td>
                        <td className="border border-slate-300 px-3 py-2">{g.description}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <div className="mt-5 grid sm:grid-cols-2 gap-4 text-xs">
                <div className="border border-slate-300 p-3 rounded">
                  <p className="font-bold mb-1">Rekap Kehadiran:</p>
                  <p>Sakit: {raporAtt.filter((a) => a.status === 'S').length} hari · Izin: {raporAtt.filter((a) => a.status === 'I').length} hari · Alpha: {raporAtt.filter((a) => a.status === 'A').length} hari</p>
                </div>
                <div className="border border-slate-300 p-3 rounded">
                  <p className="font-bold mb-1">Catatan Wali Kelas:</p>
                  <p>{raporGrades[0]?.homeroomNote || 'Pertahankan prestasi dan tingkatkan kedisiplinan belajar.'}</p>
                </div>
              </div>
              <div className="mt-10 grid grid-cols-3 text-center text-xs">
                <div><p>Orang Tua / Wali</p><p className="mt-14 underline">( ........................... )</p></div>
                <div><p>Wali Kelas</p><p className="mt-14 underline">( ........................... )</p></div>
                <div><p>{data.schoolProfile.regency}, {formatDateId(todayIso())}</p><p>Kepala Sekolah</p><p className="mt-10 font-bold underline">{data.schoolProfile.principalName}</p><p>NIP. {data.schoolProfile.principalNip}</p></div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
