import React, { useMemo, useState } from 'react';
import { Plus, Upload, Download, Printer, Lock, CheckCircle2, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { FinanceTransaction } from '../../types/ssms';
import {
  compressImageToDataUrl,
  exportTableToPdf,
  exportToExcel,
  formatDateId,
  formatRupiah,
  generateCode,
  nowIso,
  parseSpreadsheetFile,
  printCurrentView,
  safeId,
  todayIso,
} from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnGold, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';
import { OfficialLetterhead } from '../OfficialLetterhead';

const LEDGER_LABELS: Record<FinanceTransaction['ledger'], string> = {
  bku: 'Buku Kas Umum',
  kas: 'Buku Pembantu Kas',
  bank: 'Buku Pembantu Bank',
  pajak: 'Buku Pembantu Pajak',
};

export function FinanceModule() {
  const { data, saveRecord, notify, firebaseUser, effectiveRole, isAdmin, confirmAction } = useApp();
  const canEdit = isAdmin || effectiveRole === 'bendahara';

  const [ledgerTab, setLedgerTab] = useState<'all' | FinanceTransaction['ledger'] | 'rkas'>('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [budgetModal, setBudgetModal] = useState(false);
  const [receiptTx, setReceiptTx] = useState<FinanceTransaction | null>(null);

  const [form, setForm] = useState({
    txNumber: generateCode('BKU'),
    receiptNumber: generateCode('KWT'),
    date: todayIso(),
    type: 'keluar' as 'masuk' | 'keluar',
    ledger: 'bku' as FinanceTransaction['ledger'],
    accountCode: '5.1.02',
    fundingSource: 'BOS Reguler',
    category: 'Belanja Operasional',
    description: '',
    amount: 0,
    taxAmount: 0,
    proofName: '',
    proofUrl: '',
  });

  const [budgetForm, setBudgetForm] = useState({
    accountCode: '5.1.02',
    fundingSource: 'BOS Reguler',
    programName: '',
    category: 'Operasional',
    plannedAmount: 0,
    realizedAmount: 0,
    quarter: 'TW I',
    notes: '',
  });

  const sources = useMemo(() => Array.from(new Set(data.transactions.map((t) => t.fundingSource).filter(Boolean))), [data.transactions]);

  const filtered = useMemo(() => {
    return data.transactions
      .filter((t) => (ledgerTab === 'all' || ledgerTab === 'rkas' ? true : t.ledger === ledgerTab))
      .filter((t) => sourceFilter === 'all' || t.fundingSource === sourceFilter)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.transactions, ledgerTab, sourceFilter]);

  const summary = useMemo(() => {
    const masuk = filtered.filter((t) => t.type === 'masuk').reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const keluar = filtered.filter((t) => t.type === 'keluar').reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const pajak = filtered.reduce((a, b) => a + (Number(b.taxAmount) || 0), 0);
    const drafts = filtered.filter((t) => t.status === 'draft').length;
    return { masuk, keluar, saldo: masuk - keluar, pajak, drafts };
  }, [filtered]);

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(form.amount) <= 0) {
      notify('error', 'Nominal transaksi harus lebih dari 0.');
      return;
    }
    await saveRecord(
      'transactions',
      safeId('tx'),
      {
        ...form,
        amount: Number(form.amount),
        taxAmount: Number(form.taxAmount) || 0,
        status: 'draft',
        locked: false,
        createdBy: firebaseUser?.uid || '',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      },
      'Keuangan',
      'TAMBAH',
      `Menambahkan draf transaksi ${form.txNumber} (${form.type} ${formatRupiah(Number(form.amount))}).`
    );
    setModalOpen(false);
    notify('success', 'Draf transaksi tersimpan. Verifikasi untuk mengesahkan & mengunci kuitansi.');
  };

  const handleVerify = (tx: FinanceTransaction) => {
    confirmAction({
      title: 'Sahkan & Kunci Transaksi',
      message: `Setelah disahkan, transaksi ${tx.txNumber} (${formatRupiah(tx.amount)}) akan terkunci dan tidak dapat diubah lagi oleh staf. Lanjutkan?`,
      confirmLabel: 'Sahkan & Kunci',
      danger: false,
      onConfirm: async () => {
        await saveRecord(
          'transactions',
          tx.id,
          { status: 'verified', locked: true, verifiedBy: firebaseUser?.uid || '', verifiedAt: nowIso(), updatedAt: nowIso() },
          'Keuangan',
          'VERIFIKASI',
          `Mengesahkan dan mengunci transaksi ${tx.txNumber} senilai ${formatRupiah(tx.amount)}.`
        );
        notify('success', `Transaksi ${tx.txNumber} telah disahkan dan dikunci.`);
      },
    });
  };

  const handleImportBku = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseSpreadsheetFile(file);
      let count = 0;
      for (const r of rows.slice(0, 40)) {
        const desc = String(r.Uraian ?? r.Keterangan ?? r.Description ?? r.description ?? '').trim();
        const rawMasuk = Number(String(r.Masuk ?? r.Penerimaan ?? r.Debet ?? 0).replace(/[^\d.-]/g, '')) || 0;
        const rawKeluar = Number(String(r.Keluar ?? r.Pengeluaran ?? r.Kredit ?? 0).replace(/[^\d.-]/g, '')) || 0;
        const rawAmount = Number(String(r.Jumlah ?? r.Nominal ?? r.amount ?? 0).replace(/[^\d.-]/g, '')) || 0;
        const amount = rawMasuk > 0 ? rawMasuk : rawKeluar > 0 ? rawKeluar : rawAmount;
        if (!desc || amount <= 0) continue;
        const isMasuk = rawMasuk > 0 || String(r.Jenis ?? '').toLowerCase().includes('masuk');
        await saveRecord('transactions', safeId('tx'), {
          txNumber: String(r.NoBukti ?? r.txNumber ?? generateCode('BKU')),
          receiptNumber: generateCode('KWT'),
          date: String(r.Tanggal ?? r.date ?? todayIso()).slice(0, 10) || todayIso(),
          type: isMasuk ? 'masuk' : 'keluar',
          ledger: 'bku',
          accountCode: String(r.KodeRekening ?? r.accountCode ?? '5.1.02'),
          fundingSource: String(r.SumberDana ?? 'BOS Reguler'),
          category: 'Impor BKU',
          description: desc.slice(0, 380),
          amount,
          taxAmount: 0,
          status: 'draft',
          locked: false,
          sourceImport: file.name,
          createdBy: firebaseUser?.uid || '',
          createdAt: nowIso(),
          updatedAt: nowIso(),
        });
        count++;
      }
      notify('success', `${count} draf transaksi berhasil dibuat dari ${file.name}. Wajib diverifikasi bendahara.`);
    } catch {
      notify('error', 'Format berkas BKU Excel/CSV tidak terbaca. Pastikan memiliki kolom Uraian dan Masuk/Keluar atau Nominal.');
    }
    e.target.value = '';
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveRecord('budgets', safeId('bdg'), {
      academicYear: data.schoolProfile.academicYear,
      ...budgetForm,
      plannedAmount: Number(budgetForm.plannedAmount) || 0,
      realizedAmount: Number(budgetForm.realizedAmount) || 0,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }, 'Keuangan RKAS', 'TAMBAH', `Menambah pos anggaran ${budgetForm.programName}`);
    setBudgetModal(false);
    notify('success', 'Anggaran RKAS ditambahkan.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bendahara & Keuangan Sekolah"
        subtitle="Buku Kas Umum, buku pembantu kas/bank/pajak, impor draf BKU, penguncian transaksi disahkan, dan kuitansi resmi."
        actions={
          <>
            {canEdit && (
              <label className={`${btnGold} cursor-pointer`}>
                <Upload className="w-4 h-4" /> Impor BKU (Excel/CSV)
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportBku} className="hidden" />
              </label>
            )}
            <button type="button" onClick={() => exportToExcel(`bku-keuangan-${todayIso()}.xlsx`, 'BKU', filtered.map((t) => ({ 'No Transaksi': t.txNumber, 'No Kuitansi': t.receiptNumber, Tanggal: t.date, Jenis: t.type, Buku: LEDGER_LABELS[t.ledger], 'Kode Rekening': t.accountCode, 'Sumber Dana': t.fundingSource, Uraian: t.description, Nominal: t.amount, Pajak: t.taxAmount, Status: t.status })))} className={btnSecondary}>
              <Download className="w-4 h-4" /> Export Excel
            </button>
            <button type="button" onClick={() => exportTableToPdf({ title: 'LAPORAN BUKU KAS UMUM (BKU)', subtitle: `Masuk: ${formatRupiah(summary.masuk)} · Keluar: ${formatRupiah(summary.keluar)} · Saldo: ${formatRupiah(summary.saldo)}`, profile: data.schoolProfile, columns: ['Tanggal', 'No. Bukti', 'Uraian', 'Sumber', 'Masuk', 'Keluar', 'Status'], rows: filtered.map((t) => [formatDateId(t.date), t.txNumber, t.description, t.fundingSource, t.type === 'masuk' ? formatRupiah(t.amount) : '-', t.type === 'keluar' ? formatRupiah(t.amount) : '-', t.locked ? 'Disahkan' : 'Draf']), filename: `laporan-bku-${todayIso()}.pdf` })} className={btnSecondary}>
              <Printer className="w-4 h-4" /> Cetak PDF
            </button>
            {canEdit && (
              <button type="button" onClick={() => { setForm({ txNumber: generateCode('BKU'), receiptNumber: generateCode('KWT'), date: todayIso(), type: 'keluar', ledger: 'bku', accountCode: '5.1.02', fundingSource: 'BOS Reguler', category: 'Belanja Operasional', description: '', amount: 0, taxAmount: 0, proofName: '', proofUrl: '' }); setModalOpen(true); }} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Catat Transaksi
              </button>
            )}
          </>
        }
      />

      {/* Financial KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4"><p className="text-xs text-slate-500">Total Kas Masuk</p><p className="mt-1.5 text-xl font-bold font-mono text-emerald-700 tabular-nums">{formatRupiah(summary.masuk)}</p></div>
        <div className="bg-white border border-slate-200 rounded-xl p-4"><p className="text-xs text-slate-500">Total Kas Keluar</p><p className="mt-1.5 text-xl font-bold font-mono text-red-700 tabular-nums">{formatRupiah(summary.keluar)}</p></div>
        <div className="bg-[#0F2140] text-white rounded-xl p-4"><p className="text-xs text-slate-300">Saldo Bersih</p><p className="mt-1.5 text-xl font-bold font-mono text-[#E6C56B] tabular-nums">{formatRupiah(summary.saldo)}</p></div>
        <div className="bg-white border border-slate-200 rounded-xl p-4"><p className="text-xs text-slate-500">Menunggu Verifikasi</p><p className="mt-1.5 text-xl font-bold text-[#0F2140] tabular-nums">{summary.drafts} draf</p></div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {([['all', 'Semua'], ['bku', 'BKU'], ['kas', 'Kas'], ['bank', 'Bank'], ['pajak', 'Pajak'], ['rkas', 'Anggaran vs Realisasi']] as const).map(([k, lbl]) => (
            <button key={k} type="button" onClick={() => setLedgerTab(k)} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${ledgerTab === k ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}>{lbl}</button>
          ))}
        </div>
        {ledgerTab !== 'rkas' ? (
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className={`${inputCls} w-48`}>
            <option value="all">Semua Sumber Dana</option>
            {sources.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        ) : (
          canEdit && <button type="button" onClick={() => setBudgetModal(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Tambah Pos Anggaran</button>
        )}
      </div>

      {ledgerTab === 'rkas' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
              <tr>
                <th className="px-4 py-3">Kode & Program</th>
                <th className="px-4 py-3">Sumber Dana</th>
                <th className="px-4 py-3 text-right">Anggaran</th>
                <th className="px-4 py-3 text-right">Realisasi</th>
                <th className="px-4 py-3 text-right">Sisa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.budgets.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Belum ada pos anggaran RKAS.</td></tr>
              ) : (
                data.budgets.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3"><p className="font-semibold text-[#0F2140]">{b.programName}</p><p className="font-mono text-xs text-slate-500">{b.accountCode} · {b.quarter}</p></td>
                    <td className="px-4 py-3 text-xs">{b.fundingSource}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{formatRupiah(b.plannedAmount)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{formatRupiah(b.realizedAmount)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-[#0F2140]">{formatRupiah(b.plannedAmount - b.realizedAmount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState title="Belum ada transaksi keuangan" description="Catat transaksi baru atau impor berkas Excel BKU untuk membuat draf kuitansi secara otomatis." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
                <tr>
                  <th className="px-4 py-3">Tanggal & Nomor</th>
                  <th className="px-4 py-3">Uraian & Rekening</th>
                  <th className="px-4 py-3">Buku / Sumber</th>
                  <th className="px-4 py-3 text-right">Masuk</th>
                  <th className="px-4 py-3 text-right">Keluar</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-[#0F2140]">{formatDateId(t.date)}</p>
                      <p className="font-mono text-[11px] text-slate-500">{t.txNumber}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#0F2140] max-w-xs">{t.description}</p>
                      <p className="font-mono text-[11px] text-slate-500">{t.accountCode} · Kwt: {t.receiptNumber}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{LEDGER_LABELS[t.ledger]}<div className="text-slate-400">{t.fundingSource}</div></td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 tabular-nums">{t.type === 'masuk' ? formatRupiah(t.amount) : '-'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-red-700 tabular-nums">{t.type === 'keluar' ? formatRupiah(t.amount) : '-'}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {t.locked ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700"><Lock className="w-3.5 h-3.5" /> Disahkan</span>
                      ) : (
                        <span className="text-amber-700">Draf</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button type="button" title="Cetak Kuitansi" onClick={() => setReceiptTx(t)} className="p-1.5 text-slate-500 hover:text-[#0F2140] rounded"><FileText className="w-4 h-4" /></button>
                      {canEdit && !t.locked && (
                        <button type="button" title="Verifikasi & Kunci Transaksi" onClick={() => handleVerify(t)} className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"><CheckCircle2 className="w-4 h-4" /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Catat Transaksi Keuangan (Draf)" onClose={() => setModalOpen(false)} size="lg">
        <form onSubmit={handleSaveTx} className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="No. Transaksi"><input className={`${inputCls} font-mono`} value={form.txNumber} onChange={(e) => setForm({ ...form, txNumber: e.target.value })} /></Field>
            <Field label="No. Kuitansi"><input className={`${inputCls} font-mono`} value={form.receiptNumber} onChange={(e) => setForm({ ...form, receiptNumber: e.target.value })} /></Field>
            <Field label="Tanggal" required><input type="date" required className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Jenis Kas"><select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'masuk' | 'keluar' })}><option value="masuk">Kas Masuk</option><option value="keluar">Kas Keluar</option></select></Field>
            <Field label="Buku Pencatatan"><select className={inputCls} value={form.ledger} onChange={(e) => setForm({ ...form, ledger: e.target.value as FinanceTransaction['ledger'] })}>{(Object.keys(LEDGER_LABELS) as FinanceTransaction['ledger'][]).map((l) => <option key={l} value={l}>{LEDGER_LABELS[l]}</option>)}</select></Field>
            <Field label="Kode Rekening"><input className={`${inputCls} font-mono`} value={form.accountCode} onChange={(e) => setForm({ ...form, accountCode: e.target.value })} /></Field>
            <Field label="Sumber Dana"><input className={inputCls} value={form.fundingSource} onChange={(e) => setForm({ ...form, fundingSource: e.target.value })} /></Field>
            <Field label="Nominal (Rp)" required><input type="number" min={1} required className={`${inputCls} font-mono`} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></Field>
            <Field label="Pajak (Rp)"><input type="number" min={0} className={`${inputCls} font-mono`} value={form.taxAmount} onChange={(e) => setForm({ ...form, taxAmount: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Uraian Transaksi" required><textarea rows={2} required className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <label className={`${btnSecondary} cursor-pointer text-xs`}>
            <Upload className="w-3.5 h-3.5" /> Upload Bukti Transaksi (Foto)
            <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setForm({ ...form, proofName: f.name, proofUrl: await compressImageToDataUrl(f, 360, 0.7) });
            }} />
          </label>
          {form.proofName && <span className="ml-3 text-xs text-slate-600">{form.proofName}</span>}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200"><button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Draf</button></div>
        </form>
      </Modal>

      <Modal open={budgetModal} title="Tambah Pos Anggaran RKAS" onClose={() => setBudgetModal(false)} size="md">
        <form onSubmit={handleSaveBudget} className="space-y-4">
          <Field label="Nama Program / Kegiatan" required><input className={inputCls} required value={budgetForm.programName} onChange={(e) => setBudgetForm({ ...budgetForm, programName: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Kode Rekening"><input className={`${inputCls} font-mono`} value={budgetForm.accountCode} onChange={(e) => setBudgetForm({ ...budgetForm, accountCode: e.target.value })} /></Field>
            <Field label="Sumber Dana"><input className={inputCls} value={budgetForm.fundingSource} onChange={(e) => setBudgetForm({ ...budgetForm, fundingSource: e.target.value })} /></Field>
            <Field label="Anggaran (Rp)"><input type="number" min={0} className={`${inputCls} font-mono`} value={budgetForm.plannedAmount} onChange={(e) => setBudgetForm({ ...budgetForm, plannedAmount: Number(e.target.value) })} /></Field>
            <Field label="Realisasi (Rp)"><input type="number" min={0} className={`${inputCls} font-mono`} value={budgetForm.realizedAmount} onChange={(e) => setBudgetForm({ ...budgetForm, realizedAmount: Number(e.target.value) })} /></Field>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setBudgetModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Pos</button></div>
        </form>
      </Modal>

      <Modal open={!!receiptTx} title="Cetak Kuitansi / Tanda Terima Resmi" onClose={() => setReceiptTx(null)} size="lg">
        {receiptTx && (
          <div className="space-y-4">
            <div className="flex justify-end no-print"><button type="button" onClick={printCurrentView} className={btnPrimary}><Printer className="w-4 h-4" /> Cetak Kuitansi</button></div>
            <div className="border border-slate-300 rounded-lg p-7 bg-white print-container text-[#0F2140] text-sm">
              <OfficialLetterhead profile={data.schoolProfile} documentTitle="KUITANSI / TANDA TERIMA" documentNumber={receiptTx.receiptNumber || receiptTx.txNumber} />
              <div className="space-y-2.5 mt-4">
                <div className="flex"><span className="w-44 text-slate-600">No. Bukti Transaksi</span><span className="font-mono font-semibold">: {receiptTx.txNumber}</span></div>
                <div className="flex"><span className="w-44 text-slate-600">Tanggal</span><span>: {formatDateId(receiptTx.date)}</span></div>
                <div className="flex"><span className="w-44 text-slate-600">Sumber Dana / Rekening</span><span>: {receiptTx.fundingSource} ({receiptTx.accountCode})</span></div>
                <div className="flex"><span className="w-44 text-slate-600">Untuk Keperluan</span><span className="font-medium">: {receiptTx.description}</span></div>
                <div className="mt-4 p-3 bg-[#F4F7FB] border border-slate-300 rounded font-mono text-lg font-bold">
                  Jumlah: {formatRupiah(receiptTx.amount)}
                </div>
                <p className="text-xs text-slate-500">Status dokumen: {receiptTx.locked ? 'TELAH DISAHKAN & DIKUNCI BENDAHARA' : 'DRAF (BELUM DISAHKAN)'}</p>
              </div>
              <div className="mt-10 grid grid-cols-2 text-center text-xs">
                <div><p>Mengetahui,</p><p>Kepala Sekolah</p><p className="mt-14 font-bold underline">{data.schoolProfile.principalName}</p><p>NIP. {data.schoolProfile.principalNip}</p></div>
                <div><p>{data.schoolProfile.regency}, {formatDateId(receiptTx.date)}</p><p>Bendahara Sekolah</p><p className="mt-14 font-bold underline">( ............................... )</p></div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
