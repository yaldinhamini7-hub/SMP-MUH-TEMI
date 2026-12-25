import React, { useState } from 'react';
import { Plus, Printer, Download, Edit2, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { GtkMember } from '../../types/ssms';
import { exportTableToPdf, exportToExcel, nowIso, safeId, todayIso } from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';

const emptyGtk: Omit<GtkMember, 'id'> = {
  nip: '', nuptk: '', nik: '', fullName: '', gender: 'L', position: 'Guru Mata Pelajaran',
  education: 'S1', employmentStatus: 'PNS', extraDuty: '', teachingHours: 24,
  skNumber: '', phone: '', email: '', status: 'aktif',
};

export function GtkModule() {
  const { data, saveRecord, deleteRecord, confirmAction, notify, firebaseUser, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || ['tata_usaha', 'waka_kurikulum'].includes(effectiveRole);

  const [tab, setTab] = useState<'directory' | 'attendance'>('directory');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyGtk);
  const [attDate, setAttDate] = useState(todayIso());

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingId || safeId('gtk');
    await saveRecord(
      'gtk',
      id,
      { ...form, teachingHours: Number(form.teachingHours) || 0, updatedAt: nowIso(), ...(editingId ? {} : { createdAt: nowIso() }) },
      'GTK',
      editingId ? 'UBAH' : 'TAMBAH',
      `${editingId ? 'Memperbarui' : 'Menambahkan'} data GTK ${form.fullName}.`
    );
    setModalOpen(false);
    notify('success', `Data GTK ${form.fullName} disimpan.`);
  };

  const setGtkAtt = async (g: GtkMember, status: 'H' | 'S' | 'I' | 'A' | 'DL') => {
    await saveRecord('gtk_attendance', `gatt_${attDate}_${g.id}`, {
      gtkId: g.id, gtkName: g.fullName, date: attDate, status, notes: '', recordedBy: firebaseUser?.uid || '', createdAt: nowIso(),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Guru & Tenaga Kependidikan (GTK)"
        subtitle="Biodata lengkap, NIP/NUPTK, status kepegawaian, SK pembagian tugas, beban mengajar, dan absensi GTK."
        actions={
          <>
            <button type="button" onClick={() => exportToExcel(`data-gtk-${todayIso()}.xlsx`, 'GTK', data.gtk.map((g) => ({ Nama: g.fullName, NIP: g.nip, NUPTK: g.nuptk, Jabatan: g.position, Pendidikan: g.education, Status: g.employmentStatus, 'Tugas Tambahan': g.extraDuty, 'Jam Mengajar': g.teachingHours, 'No SK': g.skNumber, HP: g.phone })))} className={btnSecondary}>
              <Download className="w-4 h-4" /> Excel
            </button>
            <button type="button" onClick={() => exportTableToPdf({ title: 'DAFTAR PEMBAGIAN TUGAS & BIODATA GTK', profile: data.schoolProfile, columns: ['Nama Lengkap', 'NIP / NUPTK', 'Jabatan', 'Status', 'Tugas Tambahan', 'Jam'], rows: data.gtk.map((g) => [g.fullName, `${g.nip || '-'}\n${g.nuptk || '-'}`, g.position, g.employmentStatus, g.extraDuty || '-', g.teachingHours]), filename: 'daftar-gtk.pdf' })} className={btnSecondary}>
              <Printer className="w-4 h-4" /> PDF Tugas
            </button>
            {canEdit && <button type="button" onClick={() => { setEditingId(null); setForm(emptyGtk); setModalOpen(true); }} className={btnPrimary}><Plus className="w-4 h-4" /> Tambah GTK</button>}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button type="button" onClick={() => setTab('directory')} className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${tab === 'directory' ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}>Direktori GTK ({data.gtk.length})</button>
          <button type="button" onClick={() => setTab('attendance')} className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${tab === 'attendance' ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}>Absensi Guru</button>
        </div>
        {tab === 'attendance' && <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className={`${inputCls} w-44`} />}
      </div>

      {data.gtk.length === 0 ? (
        <EmptyState title="Belum ada data GTK" description="Tambahkan data kepala sekolah, guru, dan tenaga kependidikan." />
      ) : tab === 'directory' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
                <tr>
                  <th className="px-4 py-3">Nama & Pendidikan</th>
                  <th className="px-4 py-3">NIP / NUPTK</th>
                  <th className="px-4 py-3">Jabatan & Tugas Tambahan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Beban Jam</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.gtk.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-3"><p className="font-semibold text-[#0F2140]">{g.fullName}</p><p className="text-xs text-slate-500">{g.education} · {g.skNumber || '-'}</p></td>
                    <td className="px-4 py-3 font-mono text-xs"><div>{g.nip || '-'}</div><div className="text-slate-500">{g.nuptk || '-'}</div></td>
                    <td className="px-4 py-3 text-xs"><div className="font-medium text-[#0F2140]">{g.position}</div><div className="text-slate-500">{g.extraDuty || '-'}</div></td>
                    <td className="px-4 py-3 text-xs font-semibold text-emerald-700">{g.employmentStatus}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{g.teachingHours} JP</td>
                    <td className="px-4 py-3 text-right">
                      {canEdit && <button type="button" onClick={() => { setEditingId(g.id); setForm({ ...emptyGtk, ...g }); setModalOpen(true); }} className="p-1.5 text-slate-500 hover:text-[#2E7DD1]"><Edit2 className="w-4 h-4" /></button>}
                      {isAdmin && <button type="button" onClick={() => confirmAction({ title: 'Hapus GTK', message: `Hapus data ${g.fullName}?`, onConfirm: () => deleteRecord('gtk', g.id, 'GTK', `Menghapus GTK ${g.fullName}`) })} className="p-1.5 text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
              <tr><th className="px-4 py-3">Nama GTK</th><th className="px-4 py-3">Jabatan</th><th className="px-4 py-3">Status Kehadiran</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.gtk.map((g) => {
                const cur = data.gtkAttendance.find((a) => a.date === attDate && a.gtkId === g.id)?.status || 'H';
                return (
                  <tr key={g.id}>
                    <td className="px-4 py-2.5 font-semibold text-[#0F2140]">{g.fullName}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{g.position}</td>
                    <td className="px-4 py-2.5 flex gap-1.5">
                      {(['H', 'S', 'I', 'DL', 'A'] as const).map((st) => (
                        <button key={st} type="button" onClick={() => setGtkAtt(g, st)} className={`px-2.5 py-1 text-xs font-semibold rounded border ${cur === st ? 'bg-[#0F2140] text-white border-[#0F2140]' : 'bg-white text-slate-600 border-slate-200'}`}>{st}</button>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} title={editingId ? 'Edit Data GTK' : 'Tambah Guru / Tenaga Kependidikan'} onClose={() => setModalOpen(false)} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2"><Field label="Nama Lengkap & Gelar" required><input className={inputCls} required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field></div>
            <Field label="Jenis Kelamin"><select className={inputCls} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' })}><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></Field>
            <Field label="NIP"><input className={`${inputCls} font-mono`} value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} /></Field>
            <Field label="NUPTK"><input className={`${inputCls} font-mono`} value={form.nuptk} onChange={(e) => setForm({ ...form, nuptk: e.target.value })} /></Field>
            <Field label="NIK"><input className={`${inputCls} font-mono`} value={form.nik} onChange={(e) => setForm({ ...form, nik: e.target.value })} /></Field>
            <Field label="Jabatan"><input className={inputCls} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></Field>
            <Field label="Pendidikan Terakhir"><input className={inputCls} value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} /></Field>
            <Field label="Status Kepegawaian"><select className={inputCls} value={form.employmentStatus} onChange={(e) => setForm({ ...form, employmentStatus: e.target.value as GtkMember['employmentStatus'] })}>{['PNS', 'PPPK', 'GTY', 'GTT', 'Honorer', 'Tenaga Kependidikan'].map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
            <Field label="Tugas Tambahan"><input className={inputCls} value={form.extraDuty} onChange={(e) => setForm({ ...form, extraDuty: e.target.value })} /></Field>
            <Field label="Beban Mengajar (JP)"><input type="number" min={0} className={inputCls} value={form.teachingHours} onChange={(e) => setForm({ ...form, teachingHours: Number(e.target.value) })} /></Field>
            <Field label="Nomor SK Penugasan"><input className={`${inputCls} font-mono`} value={form.skNumber} onChange={(e) => setForm({ ...form, skNumber: e.target.value })} /></Field>
            <Field label="No. HP"><input className={`${inputCls} font-mono`} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Email"><input type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Data GTK</button></div>
        </form>
      </Modal>
    </div>
  );
}
