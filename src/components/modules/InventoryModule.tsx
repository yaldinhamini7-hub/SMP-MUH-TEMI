import React, { useMemo, useState } from 'react';
import { Plus, Search, Camera, Printer, Download, Edit2, Trash2, Wrench, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSET_CATEGORIES, type AssetItem } from '../../types/ssms';
import {
  compressImageToDataUrl,
  exportTableToPdf,
  exportToExcel,
  formatDateId,
  formatRupiah,
  generateCode,
  nowIso,
  printCurrentView,
  safeId,
  todayIso,
} from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnGold, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';
import { QrCodeImg, QrScannerModal } from '../QrCodeTools';
import { OfficialLetterhead } from '../OfficialLetterhead';

const COND_LABELS: Record<AssetItem['condition'], string> = {
  baik: 'Baik',
  rusak_ringan: 'Rusak Ringan',
  rusak_berat: 'Rusak Berat',
  dihapus: 'Dihapus',
};

export function InventoryModule() {
  const { data, saveRecord, deleteRecord, confirmAction, notify, firebaseUser, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || ['inventaris', 'tata_usaha'].includes(effectiveRole);

  const [tab, setTab] = useState<'assets' | 'kir' | 'logs'>('assets');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [roomFilter, setRoomFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [kibAsset, setKibAsset] = useState<AssetItem | null>(null);
  const [logModalAsset, setLogModalAsset] = useState<AssetItem | null>(null);
  const [logForm, setLogForm] = useState({ type: 'perbaikan' as 'mutasi' | 'perbaikan' | 'kerusakan' | 'penghapusan', description: '', cost: 0, date: todayIso(), pic: '' });

  const [form, setForm] = useState<Omit<AssetItem, 'id' | 'qrCodeValue'>>({
    assetNumber: generateCode('INV'),
    code: '',
    name: '',
    category: ASSET_CATEGORIES[0],
    brand: '',
    spec: '',
    quantity: 1,
    price: 0,
    purchaseDate: todayIso(),
    fundingSource: 'BOS Reguler',
    location: '',
    condition: 'baik',
    pic: '',
    photoUrl: '',
  });

  const locations = useMemo(() => Array.from(new Set(data.assets.map((a) => a.location).filter(Boolean))).sort(), [data.assets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.assets.filter((a) => {
      if (catFilter !== 'all' && a.category !== catFilter) return false;
      if (roomFilter !== 'all' && a.location !== roomFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.assetNumber.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        (a.location || '').toLowerCase().includes(q)
      );
    });
  }, [data.assets, search, catFilter, roomFilter]);

  const totalValuation = useMemo(
    () => filtered.reduce((acc, a) => acc + (Number(a.price) || 0) * (Number(a.quantity) || 1), 0),
    [filtered]
  );

  const openCreate = () => {
    setEditingId(null);
    setForm({
      assetNumber: generateCode('INV'),
      code: '',
      name: '',
      category: ASSET_CATEGORIES[0],
      brand: '',
      spec: '',
      quantity: 1,
      price: 0,
      purchaseDate: todayIso(),
      fundingSource: 'BOS Reguler',
      location: '',
      condition: 'baik',
      pic: '',
      photoUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (a: AssetItem) => {
    setEditingId(a.id);
    setForm({
      assetNumber: a.assetNumber,
      code: a.code,
      name: a.name,
      category: a.category,
      brand: a.brand || '',
      spec: a.spec || '',
      quantity: a.quantity || 1,
      price: a.price || 0,
      purchaseDate: a.purchaseDate || todayIso(),
      fundingSource: a.fundingSource || '',
      location: a.location || '',
      condition: a.condition,
      pic: a.pic || '',
      photoUrl: a.photoUrl || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) {
      notify('error', 'Nama barang dan kode barang wajib diisi.');
      return;
    }
    const id = editingId || safeId('ast');
    const qrCodeValue = `SSMS-AST:${form.code.trim()}:${id}`;
    await saveRecord(
      'assets',
      id,
      {
        ...form,
        quantity: Number(form.quantity) || 1,
        price: Number(form.price) || 0,
        qrCodeValue,
        updatedAt: nowIso(),
        ...(editingId ? {} : { createdAt: nowIso() }),
      },
      'Inventaris',
      editingId ? 'UBAH' : 'TAMBAH',
      `${editingId ? 'Memperbarui' : 'Menambahkan'} aset ${form.name} (${form.code}).`
    );
    setModalOpen(false);
    notify('success', `Aset ${form.name} berhasil disimpan.`);
  };

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logModalAsset) return;
    await saveRecord(
      'asset_logs',
      safeId('alog'),
      {
        assetId: logModalAsset.id,
        assetName: logModalAsset.name,
        ...logForm,
        cost: Number(logForm.cost) || 0,
        createdBy: firebaseUser?.uid || '',
        createdAt: nowIso(),
      },
      'Inventaris',
      logForm.type.toUpperCase(),
      `${logForm.type} aset ${logModalAsset.name}: ${logForm.description}`
    );
    if (logForm.type === 'penghapusan') {
      await saveRecord('assets', logModalAsset.id, { condition: 'dihapus', updatedAt: nowIso() });
    } else if (logForm.type === 'kerusakan') {
      await saveRecord('assets', logModalAsset.id, { condition: 'rusak_ringan', updatedAt: nowIso() });
    } else if (logForm.type === 'perbaikan') {
      await saveRecord('assets', logModalAsset.id, { condition: 'baik', updatedAt: nowIso() });
    }
    setLogModalAsset(null);
    notify('success', 'Riwayat aset berhasil dicatat.');
  };

  const handleScanAsset = (code: string) => {
    setScannerOpen(false);
    const found = data.assets.find(
      (a) => a.qrCodeValue === code || a.code === code || a.assetNumber === code
    );
    if (found) {
      setKibAsset(found);
      notify('success', `Aset ditemukan: ${found.name}.`);
    } else {
      notify('error', `Kode aset "${code}" tidak ditemukan.`);
    }
  };

  const handleExportPdf = () => {
    exportTableToPdf({
      title: roomFilter === 'all' ? 'LAPORAN INVENTARIS DAN ASET SEKOLAH' : `KARTU INVENTARIS RUANGAN (KIR) — ${roomFilter.toUpperCase()}`,
      subtitle: `Total Nilai Aset: ${formatRupiah(totalValuation)} · Jumlah Baris: ${filtered.length}`,
      profile: data.schoolProfile,
      columns: ['No. Inv', 'Kode', 'Nama Barang', 'Kategori', 'Qty', 'Lokasi', 'Kondisi', 'Nilai'],
      rows: filtered.map((a) => [
        a.assetNumber, a.code, a.name, a.category, a.quantity, a.location || '-', COND_LABELS[a.condition], formatRupiah((a.price || 0) * (a.quantity || 1)),
      ]),
      filename: `inventaris-ssms-${todayIso()}.pdf`,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventaris & Aset Sekolah"
        subtitle={`Total nilai aset terfilter: ${formatRupiah(totalValuation)} · ${filtered.length} jenis barang`}
        actions={
          <>
            <button type="button" onClick={() => setScannerOpen(true)} className={btnGold}>
              <Camera className="w-4 h-4" /> Scan QR Aset
            </button>
            <button type="button" onClick={() => exportToExcel(`inventaris-${todayIso()}.xlsx`, 'Inventaris', filtered.map((a) => ({ 'No Inventaris': a.assetNumber, Kode: a.code, Nama: a.name, Kategori: a.category, Merek: a.brand, Jumlah: a.quantity, Harga: a.price, Total: a.price * a.quantity, Sumber: a.fundingSource, Lokasi: a.location, Kondisi: COND_LABELS[a.condition], PJ: a.pic })))} className={btnSecondary}>
              <Download className="w-4 h-4" /> Excel
            </button>
            <button type="button" onClick={handleExportPdf} className={btnSecondary}>
              <Printer className="w-4 h-4" /> Cetak PDF / KIR
            </button>
            {canEdit && (
              <button type="button" onClick={openCreate} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Tambah Aset
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {([['assets', 'Daftar Aset'], ['kir', 'Kartu Ruangan (KIR)'], ['logs', 'Riwayat / Berita Acara']] as const).map(([k, lbl]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${tab === k ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}>
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari barang / kode..." className={`${inputCls} pl-9 w-52`} />
          </div>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={`${inputCls} w-44`}>
            <option value="all">Semua Kategori</option>
            {ASSET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)} className={`${inputCls} w-40`}>
            <option value="all">Semua Ruangan</option>
            {locations.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      </div>

      {tab === 'assets' && (
        filtered.length === 0 ? (
          <EmptyState title="Belum ada aset tercatat" description="Tambahkan tanah, gedung, komputer, laptop, proyektor, atau inventaris lainnya." />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F7FB] text-[#0F2140] border-b border-slate-200 text-xs font-semibold">
                  <tr>
                    <th className="px-4 py-3">No. Inv & Kode</th>
                    <th className="px-4 py-3">Nama Barang</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Nilai Total</th>
                    <th className="px-4 py-3">Lokasi</th>
                    <th className="px-4 py-3">Kondisi</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((a) => (
                    <tr key={a.id} className="hover:bg-[#F8FAFD]">
                      <td className="px-4 py-3 font-mono text-xs">
                        <div className="font-semibold text-[#0F2140]">{a.assetNumber}</div>
                        <div className="text-slate-500">{a.code}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#0F2140]">{a.name}</div>
                        <div className="text-xs text-slate-500">{a.brand || '-'} · {a.fundingSource || '-'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{a.category}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs font-semibold">{a.quantity}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs font-mono text-[#0F2140]">{formatRupiah((a.price || 0) * (a.quantity || 1))}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{a.location || '-'}</td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        <span className={a.condition === 'baik' ? 'text-emerald-700' : a.condition === 'rusak_ringan' ? 'text-amber-700' : 'text-red-700'}>
                          {COND_LABELS[a.condition]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" title="Kartu Inventaris Barang (KIB) & QR" onClick={() => setKibAsset(a)} className="p-1.5 text-slate-500 hover:text-[#0F2140] hover:bg-slate-100 rounded-lg">
                            <Printer className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <>
                              <button type="button" title="Catat Perbaikan/Mutasi/Kerusakan" onClick={() => { setLogModalAsset(a); setLogForm({ type: 'perbaikan', description: '', cost: 0, date: todayIso(), pic: a.pic || '' }); }} className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg">
                                <Wrench className="w-4 h-4" />
                              </button>
                              <button type="button" title="Edit Aset" onClick={() => openEdit(a)} className="p-1.5 text-slate-500 hover:text-[#2E7DD1] hover:bg-blue-50 rounded-lg">
                                <Edit2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {isAdmin && (
                            <button type="button" title="Hapus" onClick={() => confirmAction({ title: 'Hapus Aset', message: `Hapus ${a.name}?`, onConfirm: () => deleteRecord('assets', a.id, 'Inventaris', `Menghapus aset ${a.name}`) })} className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg">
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
          </div>
        )
      )}

      {tab === 'kir' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 print-container">
          <div className="flex justify-end mb-3 no-print">
            <button type="button" onClick={printCurrentView} className={btnPrimary}><Printer className="w-4 h-4" /> Cetak KIR</button>
          </div>
          <OfficialLetterhead profile={data.schoolProfile} documentTitle={`KARTU INVENTARIS RUANGAN (KIR) — ${roomFilter === 'all' ? 'SEMUA RUANGAN' : roomFilter.toUpperCase()}`} />
          <table className="w-full text-xs border-collapse border border-slate-300 mt-4">
            <thead className="bg-[#F4F7FB]">
              <tr>
                <th className="border border-slate-300 px-3 py-2 text-left">No. Inventaris</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Nama Barang & Merek</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Lokasi</th>
                <th className="border border-slate-300 px-3 py-2 text-right">Jumlah</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Kondisi</th>
                <th className="border border-slate-300 px-3 py-2 text-left">PJ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td className="border border-slate-300 px-3 py-1.5 font-mono">{a.assetNumber}</td>
                  <td className="border border-slate-300 px-3 py-1.5">{a.name} ({a.brand || '-'})</td>
                  <td className="border border-slate-300 px-3 py-1.5">{a.location || '-'}</td>
                  <td className="border border-slate-300 px-3 py-1.5 text-right tabular-nums">{a.quantity}</td>
                  <td className="border border-slate-300 px-3 py-1.5">{COND_LABELS[a.condition]}</td>
                  <td className="border border-slate-300 px-3 py-1.5">{a.pic || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Nama Aset</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3">Keterangan / Berita Acara</th>
                <th className="px-4 py-3 text-right">Biaya</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.assetLogs.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Belum ada riwayat perbaikan, mutasi, atau berita acara kerusakan aset.</td></tr>
              ) : (
                data.assetLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 text-xs">{formatDateId(l.date)}</td>
                    <td className="px-4 py-2.5 font-semibold text-[#0F2140]">{l.assetName}</td>
                    <td className="px-4 py-2.5 text-xs capitalize">{l.type}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{l.description}</td>
                    <td className="px-4 py-2.5 text-xs text-right font-mono">{formatRupiah(l.cost || 0)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} title={editingId ? 'Edit Aset Sekolah' : 'Tambah Aset Inventaris'} onClose={() => setModalOpen(false)} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="No. Inventaris" required><input className={`${inputCls} font-mono`} required value={form.assetNumber} onChange={(e) => setForm({ ...form, assetNumber: e.target.value })} /></Field>
            <Field label="Kode Barang" required><input className={`${inputCls} font-mono`} required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="mis. KMP-LAB-02" /></Field>
            <Field label="Kelompok / Kategori" required>
              <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {ASSET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <div className="sm:col-span-2"><Field label="Nama Barang" required><input className={inputCls} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field></div>
            <Field label="Merek"><input className={inputCls} value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></Field>
            <Field label="Jumlah" required><input type="number" min={1} className={inputCls} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></Field>
            <Field label="Harga Satuan (Rp)" required><input type="number" min={0} className={inputCls} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></Field>
            <Field label="Tanggal Pembelian"><input type="date" className={inputCls} value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} /></Field>
            <Field label="Sumber Dana"><input className={inputCls} value={form.fundingSource} onChange={(e) => setForm({ ...form, fundingSource: e.target.value })} /></Field>
            <Field label="Lokasi / Ruangan"><input className={inputCls} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
            <Field label="Kondisi">
              <select className={inputCls} value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value as AssetItem['condition'] })}>
                {(Object.keys(COND_LABELS) as AssetItem['condition'][]).map((c) => <option key={c} value={c}>{COND_LABELS[c]}</option>)}
              </select>
            </Field>
            <Field label="Penanggung Jawab"><input className={inputCls} value={form.pic} onChange={(e) => setForm({ ...form, pic: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label="Spesifikasi"><input className={inputCls} value={form.spec} onChange={(e) => setForm({ ...form, spec: e.target.value })} /></Field></div>
          </div>
          <label className={`${btnSecondary} cursor-pointer text-xs`}>
            <Upload className="w-3.5 h-3.5" /> Unggah Foto Barang
            <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setForm({ ...form, photoUrl: await compressImageToDataUrl(f, 240, 0.7) });
            }} />
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Batal</button>
            <button type="submit" className={btnPrimary}>Simpan Aset</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!logModalAsset} title={`Catat Berita Acara / Riwayat — ${logModalAsset?.name || ''}`} onClose={() => setLogModalAsset(null)} size="md">
        <form onSubmit={handleSaveLog} className="space-y-4">
          <Field label="Jenis Pencatatan">
            <select className={inputCls} value={logForm.type} onChange={(e) => setLogForm({ ...logForm, type: e.target.value as typeof logForm.type })}>
              <option value="perbaikan">Riwayat Perbaikan</option>
              <option value="mutasi">Mutasi Aset</option>
              <option value="kerusakan">Berita Acara Kerusakan</option>
              <option value="penghapusan">Penghapusan Aset</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tanggal"><input type="date" className={inputCls} value={logForm.date} onChange={(e) => setLogForm({ ...logForm, date: e.target.value })} /></Field>
            <Field label="Biaya (Rp)"><input type="number" min={0} className={inputCls} value={logForm.cost} onChange={(e) => setLogForm({ ...logForm, cost: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Deskripsi / Berita Acara" required><textarea rows={3} required className={inputCls} value={logForm.description} onChange={(e) => setLogForm({ ...logForm, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLogModalAsset(null)} className={btnSecondary}>Batal</button>
            <button type="submit" className={btnPrimary}>Simpan Catatan</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!kibAsset} title="Kartu Inventaris Barang (KIB) & Label QR" onClose={() => setKibAsset(null)} size="md">
        {kibAsset && (
          <div className="space-y-4">
            <div className="border border-slate-300 rounded-lg p-5 print-container bg-white">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-[#0F2140] text-sm">{kibAsset.name}</p>
                  <p className="font-mono text-slate-600">{kibAsset.assetNumber} · {kibAsset.code}</p>
                  <p>Kategori: {kibAsset.category}</p>
                  <p>Merek / Spek: {kibAsset.brand || '-'} / {kibAsset.spec || '-'}</p>
                  <p>Lokasi: {kibAsset.location || '-'} · PJ: {kibAsset.pic || '-'}</p>
                  <p>Jumlah: {kibAsset.quantity} · Kondisi: {COND_LABELS[kibAsset.condition]}</p>
                  <p>Nilai: {formatRupiah(kibAsset.price * kibAsset.quantity)} ({kibAsset.fundingSource})</p>
                </div>
                <QrCodeImg value={kibAsset.qrCodeValue} size={96} />
              </div>
            </div>
            <div className="flex justify-end no-print">
              <button type="button" onClick={printCurrentView} className={btnPrimary}><Printer className="w-4 h-4" /> Cetak Label & KIB</button>
            </div>
          </div>
        )}
      </Modal>

      <QrScannerModal open={scannerOpen} title="Pindai QR Code Barang Inventaris" onClose={() => setScannerOpen(false)} onScan={handleScanAsset} />
    </div>
  );
}
