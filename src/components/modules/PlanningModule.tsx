import React, { useMemo, useState } from 'react';
import { Plus, Printer, Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../context/AppContext';
import type { PlanningItem } from '../../types/ssms';
import { exportTableToPdf, exportToExcel, formatRupiah, nowIso, safeId, todayIso } from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';

const PLAN_LABELS: Record<PlanningItem['type'], string> = {
  eds: 'EDS',
  swot: 'Analisis SWOT',
  rkjm: 'RKJM',
  rkt: 'RKT',
  rkas: 'RKAS',
  prioritas: 'Program Prioritas',
  monev: 'Monitoring & Evaluasi',
};

export function PlanningModule() {
  const { data, saveRecord, notify, firebaseUser, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || ['bendahara', 'waka_kurikulum', 'waka_kesiswaan'].includes(effectiveRole);

  const [tab, setTab] = useState<'all' | PlanningItem['type']>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<PlanningItem, 'id'>>({
    type: 'rkas', title: '', indicator: '', pic: '', schedule: '',
    targetValue: 100, realizedValue: 0, budgetPlan: 0, budgetRealized: 0,
    status: 'belum', priority: 'Sedang', notes: '', academicYear: data.schoolProfile.academicYear,
  });

  const filtered = useMemo(
    () => data.planning.filter((p) => tab === 'all' || p.type === tab),
    [data.planning, tab]
  );

  const chartData = useMemo(
    () => filtered.slice(0, 8).map((p) => ({
      name: p.title.length > 20 ? `${p.title.slice(0, 20)}...` : p.title,
      Target: Number(p.targetValue) || 0,
      Realisasi: Number(p.realizedValue) || 0,
    })),
    [filtered]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingId || safeId('pln');
    await saveRecord(
      'planning',
      id,
      {
        ...form,
        targetValue: Number(form.targetValue) || 0,
        realizedValue: Number(form.realizedValue) || 0,
        budgetPlan: Number(form.budgetPlan) || 0,
        budgetRealized: Number(form.budgetRealized) || 0,
        createdBy: firebaseUser?.uid || '',
        updatedAt: nowIso(),
        ...(editingId ? {} : { createdAt: nowIso() }),
      },
      'Perencanaan',
      editingId ? 'UBAH' : 'TAMBAH',
      `Menyimpan program ${PLAN_LABELS[form.type]}: ${form.title}`
    );
    setModalOpen(false);
    notify('success', 'Program perencanaan berhasil disimpan.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perencanaan & Pengembangan Sekolah"
        subtitle="EDS, SWOT, RKJM, RKT, RKAS, program prioritas, serta monitoring target dibanding realisasi."
        actions={
          <>
            <button type="button" onClick={() => exportToExcel(`perencanaan-${todayIso()}.xlsx`, 'Perencanaan', filtered.map((p) => ({ Jenis: PLAN_LABELS[p.type], Program: p.title, Indikator: p.indicator, PJ: p.pic, Target: p.targetValue, Realisasi: p.realizedValue, 'Rencana Biaya': p.budgetPlan, 'Realisasi Biaya': p.budgetRealized, Status: p.status })))} className={btnSecondary}><Download className="w-4 h-4" /> Excel</button>
            <button type="button" onClick={() => exportTableToPdf({ title: 'LAPORAN MONITORING PERENCANAAN & RKAS', profile: data.schoolProfile, columns: ['Jenis', 'Program', 'Target', 'Realisasi', 'Rencana Biaya', 'Realisasi Biaya', 'Status'], rows: filtered.map((p) => [PLAN_LABELS[p.type], p.title, `${p.targetValue}%`, `${p.realizedValue}%`, formatRupiah(p.budgetPlan), formatRupiah(p.budgetRealized), p.status]), filename: 'laporan-perencanaan.pdf' })} className={btnSecondary}><Printer className="w-4 h-4" /> PDF</button>
            {canEdit && <button type="button" onClick={() => { setEditingId(null); setForm({ type: 'rkas', title: '', indicator: '', pic: '', schedule: '', targetValue: 100, realizedValue: 0, budgetPlan: 0, budgetRealized: 0, status: 'belum', priority: 'Sedang', notes: '', academicYear: data.schoolProfile.academicYear }); setModalOpen(true); }} className={btnPrimary}><Plus className="w-4 h-4" /> Tambah Program</button>}
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setTab('all')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${tab === 'all' ? 'bg-[#0F2140] text-white border-[#0F2140]' : 'bg-white text-slate-600 border-slate-200'}`}>Semua</button>
        {(Object.keys(PLAN_LABELS) as PlanningItem['type'][]).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${tab === k ? 'bg-[#0F2140] text-white border-[#0F2140]' : 'bg-white text-slate-600 border-slate-200'}`}>{PLAN_LABELS[k]}</button>
        ))}
      </div>

      {chartData.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0F2140] mb-3">Monitoring Target vs Realisasi Program (%)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Target" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Realisasi" fill="#0F2140" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState title="Belum ada program perencanaan" description="Tambahkan data EDS, SWOT, RKJM, RKT, atau RKAS untuk memantau target dan realisasi biaya." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
                <tr><th className="px-4 py-3">Jenis & Prioritas</th><th className="px-4 py-3">Program & Indikator</th><th className="px-4 py-3 text-right">Capaian</th><th className="px-4 py-3 text-right">Rencana / Realisasi Biaya</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Aksi</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 text-xs"><strong className="text-[#0F2140]">{PLAN_LABELS[p.type]}</strong><div className="text-slate-500">{p.priority}</div></td>
                    <td className="px-4 py-3"><p className="font-semibold text-[#0F2140]">{p.title}</p><p className="text-xs text-slate-500">{p.indicator} · PJ: {p.pic || '-'}</p></td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{p.realizedValue}% / {p.targetValue}%</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums"><div>{formatRupiah(p.budgetPlan)}</div><div className="text-slate-500">{formatRupiah(p.budgetRealized)}</div></td>
                    <td className="px-4 py-3 text-xs font-semibold capitalize"><span className={p.status === 'terlaksana' ? 'text-emerald-700' : p.status === 'berjalan' ? 'text-[#2E7DD1]' : 'text-amber-700'}>{p.status}</span></td>
                    <td className="px-4 py-3 text-right">
                      {canEdit && <button type="button" onClick={() => { setEditingId(p.id); setForm({ ...p }); setModalOpen(true); }} className="text-xs font-semibold text-[#2E7DD1] hover:underline">Perbarui</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title={editingId ? 'Perbarui Program & Realisasi' : 'Tambah Program Perencanaan'} onClose={() => setModalOpen(false)} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Jenis Dokumen"><select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as PlanningItem['type'] })}>{(Object.keys(PLAN_LABELS) as PlanningItem['type'][]).map((k) => <option key={k} value={k}>{PLAN_LABELS[k]}</option>)}</select></Field>
            <Field label="Prioritas"><select className={inputCls} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as PlanningItem['priority'] })}><option value="Tinggi">Tinggi</option><option value="Sedang">Sedang</option><option value="Rendah">Rendah</option></select></Field>
            <Field label="Status"><select className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as PlanningItem['status'] })}><option value="belum">Belum Terlaksana</option><option value="berjalan">Berjalan</option><option value="terlaksana">Terlaksana</option></select></Field>
            <div className="sm:col-span-2 lg:col-span-3"><Field label="Nama Program / Kegiatan" required><input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field></div>
            <div className="sm:col-span-2"><Field label="Indikator Keberhasilan"><input className={inputCls} value={form.indicator} onChange={(e) => setForm({ ...form, indicator: e.target.value })} /></Field></div>
            <Field label="Penanggung Jawab"><input className={inputCls} value={form.pic} onChange={(e) => setForm({ ...form, pic: e.target.value })} /></Field>
            <Field label="Target (%)"><input type="number" className={inputCls} value={form.targetValue} onChange={(e) => setForm({ ...form, targetValue: Number(e.target.value) })} /></Field>
            <Field label="Realisasi (%)"><input type="number" className={inputCls} value={form.realizedValue} onChange={(e) => setForm({ ...form, realizedValue: Number(e.target.value) })} /></Field>
            <Field label="Jadwal"><input className={inputCls} value={form.schedule} onChange={(e) => setForm({ ...form, schedule: e.target.value })} /></Field>
            <Field label="Rencana Biaya (Rp)"><input type="number" className={`${inputCls} font-mono`} value={form.budgetPlan} onChange={(e) => setForm({ ...form, budgetPlan: Number(e.target.value) })} /></Field>
            <Field label="Realisasi Biaya (Rp)"><input type="number" className={`${inputCls} font-mono`} value={form.budgetRealized} onChange={(e) => setForm({ ...form, budgetRealized: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Catatan Monitoring & Evaluasi"><textarea rows={2} className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Program</button></div>
        </form>
      </Modal>
    </div>
  );
}
