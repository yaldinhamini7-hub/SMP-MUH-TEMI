import React, { useState } from 'react';
import { Plus, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CurriculumDoc } from '../../types/ssms';
import { exportTableToPdf, nowIso, safeId } from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';

const DOC_TYPES: Record<CurriculumDoc['type'], string> = {
  prota: 'Program Tahunan (Prota)',
  prosem: 'Program Semester (Prosem)',
  modul_ajar: 'Modul Ajar',
  tp: 'Tujuan Pembelajaran (TP)',
  cp: 'Capaian Pembelajaran (CP)',
  asesmen: 'Asesmen',
  supervisi: 'Supervisi Akademik',
};

export function CurriculumModule() {
  const { data, saveRecord, notify, firebaseUser, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || ['waka_kurikulum', 'guru', 'wali_kelas'].includes(effectiveRole);

  const [tab, setTab] = useState<'subjects' | 'schedules' | 'docs'>('subjects');
  const [subModal, setSubModal] = useState(false);
  const [schModal, setSchModal] = useState(false);
  const [docModal, setDocModal] = useState(false);

  const [subForm, setSubForm] = useState({ code: '', name: '', group: 'Wajib', gradeLevel: '10', teacherName: '', hoursPerWeek: 4, kkm: 75 });
  const [schForm, setSchForm] = useState({ type: 'pelajaran' as 'pelajaran' | 'ujian', classId: '', day: 'Senin', timeStart: '07:30', timeEnd: '09:00', subjectName: '', teacherName: '', room: '' });
  const [docForm, setDocForm] = useState({ type: 'modul_ajar' as CurriculumDoc['type'], title: '', subjectName: '', gradeLevel: '10', teacherName: '', summary: '', status: 'draft' as CurriculumDoc['status'] });

  const handleSaveSub = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveRecord('subjects', safeId('mp'), { ...subForm, teacherId: '', hoursPerWeek: Number(subForm.hoursPerWeek), kkm: Number(subForm.kkm), createdAt: nowIso() }, 'Kurikulum', 'TAMBAH', `Menambah mapel ${subForm.name}`);
    setSubModal(false);
    notify('success', 'Mata pelajaran ditambahkan.');
  };

  const handleSaveSch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = data.classes.find((c) => c.id === schForm.classId);
    await saveRecord('schedules', safeId('sch'), { ...schForm, className: cls?.name || 'Semua Kelas', academicYear: data.schoolProfile.academicYear, semester: data.schoolProfile.semester, createdAt: nowIso() }, 'Kurikulum', 'JADWAL', `Menambah jadwal ${schForm.subjectName}`);
    setSchModal(false);
    notify('success', 'Jadwal berhasil disimpan.');
  };

  const handleSaveDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveRecord('curriculum_docs', safeId('cdoc'), { ...docForm, academicYear: data.schoolProfile.academicYear, semester: data.schoolProfile.semester, createdBy: firebaseUser?.uid || '', createdAt: nowIso() }, 'Kurikulum', 'DOKUMEN', `Menyimpan ${DOC_TYPES[docForm.type]}: ${docForm.title}`);
    setDocModal(false);
    notify('success', 'Perangkat ajar berhasil disimpan.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kurikulum & Akademik"
        subtitle={`Kurikulum TP ${data.schoolProfile.academicYear} Semester ${data.schoolProfile.semester} · Mata pelajaran, jadwal, perangkat ajar, dan supervisi.`}
        actions={
          <button type="button" onClick={() => exportTableToPdf({ title: 'DAFTAR MATA PELAJARAN & KURIKULUM', profile: data.schoolProfile, columns: ['Kode', 'Mata Pelajaran', 'Kelompok', 'Tingkat', 'Guru Pengampu', 'JP', 'KKM'], rows: data.subjects.map((m) => [m.code, m.name, m.group, m.gradeLevel, m.teacherName, m.hoursPerWeek, m.kkm]), filename: 'kurikulum-mapel.pdf' })} className={btnSecondary}>
            <Printer className="w-4 h-4" /> Cetak PDF
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {([['subjects', 'Mata Pelajaran'], ['schedules', 'Jadwal Pelajaran & Ujian'], ['docs', 'Perangkat Ajar & Supervisi']] as const).map(([k, lbl]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${tab === k ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}>{lbl}</button>
          ))}
        </div>
        {canEdit && (
          <button type="button" onClick={() => tab === 'subjects' ? setSubModal(true) : tab === 'schedules' ? setSchModal(true) : setDocModal(true)} className={btnPrimary}>
            <Plus className="w-4 h-4" /> {tab === 'subjects' ? 'Tambah Mapel' : tab === 'schedules' ? 'Tambah Jadwal' : 'Tambah Dokumen'}
          </button>
        )}
      </div>

      {tab === 'subjects' && (
        data.subjects.length === 0 ? <EmptyState title="Belum ada mata pelajaran" description="Tambahkan daftar mata pelajaran dan guru pengampu." /> : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold"><tr><th className="px-4 py-3">Kode</th><th className="px-4 py-3">Mata Pelajaran</th><th className="px-4 py-3">Kelompok</th><th className="px-4 py-3">Tingkat</th><th className="px-4 py-3">Guru Pengampu</th><th className="px-4 py-3 text-right">JP / KKM</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.subjects.map((m) => (
                  <tr key={m.id}><td className="px-4 py-2.5 font-mono text-xs">{m.code}</td><td className="px-4 py-2.5 font-semibold text-[#0F2140]">{m.name}</td><td className="px-4 py-2.5 text-xs">{m.group}</td><td className="px-4 py-2.5 text-xs">Kelas {m.gradeLevel}</td><td className="px-4 py-2.5 text-xs">{m.teacherName || '-'}</td><td className="px-4 py-2.5 text-right font-mono text-xs">{m.hoursPerWeek} JP · {m.kkm}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'schedules' && (
        data.schedules.length === 0 ? <EmptyState title="Belum ada jadwal" description="Susun jadwal pelajaran harian dan jadwal ujian semester." /> : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold"><tr><th className="px-4 py-3">Jenis</th><th className="px-4 py-3">Hari & Jam</th><th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Mata Pelajaran</th><th className="px-4 py-3">Guru / Ruang</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.schedules.map((s) => (
                  <tr key={s.id}><td className="px-4 py-2.5 text-xs capitalize font-semibold">{s.type}</td><td className="px-4 py-2.5 text-xs font-mono">{s.day} · {s.timeStart}-{s.timeEnd}</td><td className="px-4 py-2.5 text-xs font-semibold">{s.className}</td><td className="px-4 py-2.5 font-semibold text-[#0F2140]">{s.subjectName}</td><td className="px-4 py-2.5 text-xs text-slate-600">{s.teacherName} · {s.room}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'docs' && (
        data.curriculumDocs.length === 0 ? <EmptyState title="Belum ada perangkat ajar" description="Simpan Prota, Prosem, Modul Ajar, Tujuan Pembelajaran, Capaian Pembelajaran, Asesmen, dan hasil Supervisi." /> : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {data.curriculumDocs.map((d) => (
              <div key={d.id} className="p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#2E7DD1]">{DOC_TYPES[d.type]} · {d.subjectName} (Kelas {d.gradeLevel})</p>
                  <p className="text-sm font-bold text-[#0F2140] mt-0.5">{d.title}</p>
                  <p className="text-xs text-slate-600 mt-1">{d.summary}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Guru: {d.teacherName || '-'}</p>
                </div>
                <span className="text-xs font-semibold capitalize text-emerald-700">{d.status}</span>
              </div>
            ))}
          </div>
        )
      )}

      <Modal open={subModal} title="Tambah Mata Pelajaran" onClose={() => setSubModal(false)} size="md">
        <form onSubmit={handleSaveSub} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Kode Mapel" required><input className={`${inputCls} font-mono`} required value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} /></Field>
            <Field label="Nama Mapel" required><input className={inputCls} required value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} /></Field>
            <Field label="Kelompok"><input className={inputCls} value={subForm.group} onChange={(e) => setSubForm({ ...subForm, group: e.target.value })} /></Field>
            <Field label="Tingkat"><select className={inputCls} value={subForm.gradeLevel} onChange={(e) => setSubForm({ ...subForm, gradeLevel: e.target.value })}><option value="10">10</option><option value="11">11</option><option value="12">12</option></select></Field>
            <Field label="Guru Pengampu"><input className={inputCls} value={subForm.teacherName} onChange={(e) => setSubForm({ ...subForm, teacherName: e.target.value })} /></Field>
            <Field label="JP / Minggu"><input type="number" className={inputCls} value={subForm.hoursPerWeek} onChange={(e) => setSubForm({ ...subForm, hoursPerWeek: Number(e.target.value) })} /></Field>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSubModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan</button></div>
        </form>
      </Modal>

      <Modal open={schModal} title="Tambah Jadwal Pelajaran / Ujian" onClose={() => setSchModal(false)} size="md">
        <form onSubmit={handleSaveSch} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Jenis"><select className={inputCls} value={schForm.type} onChange={(e) => setSchForm({ ...schForm, type: e.target.value as 'pelajaran' | 'ujian' })}><option value="pelajaran">Pelajaran</option><option value="ujian">Ujian</option></select></Field>
            <Field label="Kelas"><select className={inputCls} value={schForm.classId} onChange={(e) => setSchForm({ ...schForm, classId: e.target.value })}><option value="">Semua Kelas</option>{data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Hari"><select className={inputCls} value={schForm.day} onChange={(e) => setSchForm({ ...schForm, day: e.target.value })}>{['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((d) => <option key={d} value={d}>{d}</option>)}</select></Field>
            <Field label="Ruang"><input className={inputCls} value={schForm.room} onChange={(e) => setSchForm({ ...schForm, room: e.target.value })} /></Field>
            <Field label="Jam Mulai"><input type="time" className={inputCls} value={schForm.timeStart} onChange={(e) => setSchForm({ ...schForm, timeStart: e.target.value })} /></Field>
            <Field label="Jam Selesai"><input type="time" className={inputCls} value={schForm.timeEnd} onChange={(e) => setSchForm({ ...schForm, timeEnd: e.target.value })} /></Field>
            <Field label="Mata Pelajaran" required><input className={inputCls} required value={schForm.subjectName} onChange={(e) => setSchForm({ ...schForm, subjectName: e.target.value })} /></Field>
            <Field label="Guru"><input className={inputCls} value={schForm.teacherName} onChange={(e) => setSchForm({ ...schForm, teacherName: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSchModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Jadwal</button></div>
        </form>
      </Modal>

      <Modal open={docModal} title="Tambah Perangkat Ajar / Supervisi" onClose={() => setDocModal(false)} size="md">
        <form onSubmit={handleSaveDoc} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Jenis Dokumen"><select className={inputCls} value={docForm.type} onChange={(e) => setDocForm({ ...docForm, type: e.target.value as CurriculumDoc['type'] })}>{(Object.keys(DOC_TYPES) as CurriculumDoc['type'][]).map((k) => <option key={k} value={k}>{DOC_TYPES[k]}</option>)}</select></Field>
            <Field label="Status"><select className={inputCls} value={docForm.status} onChange={(e) => setDocForm({ ...docForm, status: e.target.value as CurriculumDoc['status'] })}><option value="draft">Draft</option><option value="disetujui">Disetujui</option><option value="revisi">Revisi</option></select></Field>
            <Field label="Mata Pelajaran"><input className={inputCls} value={docForm.subjectName} onChange={(e) => setDocForm({ ...docForm, subjectName: e.target.value })} /></Field>
            <Field label="Guru Penyusun"><input className={inputCls} value={docForm.teacherName} onChange={(e) => setDocForm({ ...docForm, teacherName: e.target.value })} /></Field>
          </div>
          <Field label="Judul Dokumen" required><input className={inputCls} required value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} /></Field>
          <Field label="Ringkasan Isi"><textarea rows={3} className={inputCls} value={docForm.summary} onChange={(e) => setDocForm({ ...docForm, summary: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setDocModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan</button></div>
        </form>
      </Modal>
    </div>
  );
}
