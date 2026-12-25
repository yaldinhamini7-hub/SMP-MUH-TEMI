import React, { useMemo, useState } from 'react';
import { Plus, Printer, Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { LetterRecord } from '../../types/ssms';
import { exportTableToPdf, exportToExcel, formatDateId, generateCode, nowIso, printCurrentView, safeId, todayIso } from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';
import { OfficialLetterhead } from '../OfficialLetterhead';

const CATEGORIES: LetterRecord['category'][] = [
  'Surat Tugas', 'Surat Undangan', 'Surat Keterangan', 'Surat Keputusan', 'Surat Pindah', 'Surat Aktif', 'Surat Dinas',
];

export function LettersModule() {
  const { data, saveRecord, notify, firebaseUser, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || effectiveRole === 'tata_usaha';

  const [dirFilter, setDirFilter] = useState<'all' | 'masuk' | 'keluar'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [printLetter, setPrintLetter] = useState<LetterRecord | null>(null);
  const [form, setForm] = useState<Omit<LetterRecord, 'id'>>({
    letterNumber: generateCode('421.3'),
    direction: 'keluar',
    category: 'Surat Tugas',
    date: todayIso(),
    senderOrRecipient: '',
    subject: '',
    disposition: '',
    status: 'baru',
    summary: '',
    attachmentName: '',
  });

  const filtered = useMemo(
    () => data.letters.filter((l) => dirFilter === 'all' || l.direction === dirFilter),
    [data.letters, dirFilter]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveRecord(
      'letters',
      safeId('ltr'),
      { ...form, createdBy: firebaseUser?.uid || '', createdAt: nowIso() },
      'Persuratan TU',
      'TAMBAH',
      `Mencatat surat ${form.direction} (${form.letterNumber}): ${form.subject}`
    );
    setModalOpen(false);
    notify('success', 'Surat berhasil dicatat ke agenda persuratan.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tata Usaha & Persuratan"
        subtitle="Agenda surat masuk/keluar, penomoran otomatis, disposisi, arsip digital, dan cetak dokumen resmi berkop sekolah."
        actions={
          <>
            <button type="button" onClick={() => exportToExcel(`agenda-surat-${todayIso()}.xlsx`, 'Agenda Surat', filtered.map((l) => ({ 'No Surat': l.letterNumber, Arah: l.direction, Kategori: l.category, Tanggal: l.date, 'Pengirim/Penerima': l.senderOrRecipient, Perihal: l.subject, Disposisi: l.disposition, Status: l.status })))} className={btnSecondary}><Download className="w-4 h-4" /> Excel</button>
            <button type="button" onClick={() => exportTableToPdf({ title: 'BUKU AGENDA SURAT MASUK & KELUAR', profile: data.schoolProfile, columns: ['Tanggal', 'No. Surat', 'Arah', 'Kategori', 'Perihal', 'Status'], rows: filtered.map((l) => [formatDateId(l.date), l.letterNumber, l.direction, l.category, l.subject, l.status]), filename: 'agenda-surat.pdf' })} className={btnSecondary}><Printer className="w-4 h-4" /> PDF Agenda</button>
            {canEdit && <button type="button" onClick={() => { setForm({ letterNumber: generateCode('421.3'), direction: 'keluar', category: 'Surat Tugas', date: todayIso(), senderOrRecipient: '', subject: '', disposition: '', status: 'baru', summary: '', attachmentName: '' }); setModalOpen(true); }} className={btnPrimary}><Plus className="w-4 h-4" /> Catat / Buat Surat</button>}
          </>
        }
      />

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {([['all', 'Semua Agenda'], ['masuk', 'Surat Masuk'], ['keluar', 'Surat Keluar']] as const).map(([k, lbl]) => (
          <button key={k} type="button" onClick={() => setDirFilter(k)} className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${dirFilter === k ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}>{lbl}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="Belum ada agenda surat" description="Catat surat masuk atau buat surat tugas, undangan, SK, dan surat keterangan resmi." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
                <tr><th className="px-4 py-3">No. Surat & Tanggal</th><th className="px-4 py-3">Arah / Kategori</th><th className="px-4 py-3">Perihal & Disposisi</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Cetak</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3"><p className="font-mono text-xs font-semibold text-[#0F2140]">{l.letterNumber}</p><p className="text-[11px] text-slate-500">{formatDateId(l.date)}</p></td>
                    <td className="px-4 py-3 text-xs"><strong className="capitalize">{l.direction}</strong><div className="text-slate-500">{l.category}</div></td>
                    <td className="px-4 py-3"><p className="font-semibold text-[#0F2140]">{l.subject}</p><p className="text-xs text-slate-500">{l.senderOrRecipient} {l.disposition ? `· Disposisi: ${l.disposition}` : ''}</p></td>
                    <td className="px-4 py-3 text-xs capitalize font-semibold">{l.status}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setPrintLetter(l)} className="text-xs font-semibold text-[#2E7DD1] hover:underline inline-flex items-center gap-1"><Printer className="w-3.5 h-3.5" /> Cetak</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Catat / Buat Surat Resmi" onClose={() => setModalOpen(false)} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Nomor Surat" required><input className={`${inputCls} font-mono`} required value={form.letterNumber} onChange={(e) => setForm({ ...form, letterNumber: e.target.value })} /></Field>
            <Field label="Arah"><select className={inputCls} value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value as 'masuk' | 'keluar' })}><option value="keluar">Surat Keluar</option><option value="masuk">Surat Masuk</option></select></Field>
            <Field label="Kategori"><select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as LetterRecord['category'] })}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
            <Field label="Tanggal" required><input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Pengirim / Penerima" required><input className={inputCls} required value={form.senderOrRecipient} onChange={(e) => setForm({ ...form, senderOrRecipient: e.target.value })} /></Field>
            <Field label="Status"><select className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as LetterRecord['status'] })}><option value="baru">Baru</option><option value="diproses">Diproses</option><option value="selesai">Selesai</option><option value="diarsipkan">Diarsipkan</option></select></Field>
          </div>
          <Field label="Perihal / Judul Surat" required><input className={inputCls} required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
          <Field label="Isi Ringkas / Redaksi Surat"><textarea rows={4} className={inputCls} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></Field>
          <Field label="Catatan Disposisi"><input className={inputCls} value={form.disposition} onChange={(e) => setForm({ ...form, disposition: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Surat</button></div>
        </form>
      </Modal>

      <Modal open={!!printLetter} title="Cetak Surat dengan Kop Resmi Sekolah" onClose={() => setPrintLetter(null)} size="lg">
        {printLetter && (
          <div className="space-y-4">
            <div className="flex justify-end no-print"><button type="button" onClick={printCurrentView} className={btnPrimary}><Printer className="w-4 h-4" /> Cetak Surat</button></div>
            <div className="border border-slate-300 rounded-lg p-8 bg-white text-sm leading-relaxed print-container text-[#0F2140]">
              <OfficialLetterhead profile={data.schoolProfile} documentTitle={printLetter.category.toUpperCase()} documentNumber={printLetter.letterNumber} />
              <div className="mt-6 space-y-2 text-xs">
                <p><strong>Tanggal:</strong> {formatDateId(printLetter.date)}</p>
                <p><strong>{printLetter.direction === 'masuk' ? 'Pengirim' : 'Kepada Yth.'}:</strong> {printLetter.senderOrRecipient}</p>
                <p><strong>Perihal:</strong> {printLetter.subject}</p>
              </div>
              <p className="mt-6 whitespace-pre-line">{printLetter.summary || `Sehubungan dengan ${printLetter.subject}, bersama ini kami sampaikan dokumen resmi untuk dipergunakan sebagaimana mestinya.`}</p>
              <div className="mt-12 flex justify-end text-xs">
                <div className="text-center w-60">
                  <p>{data.schoolProfile.regency}, {formatDateId(printLetter.date)}</p>
                  <p>Kepala Sekolah,</p>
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
