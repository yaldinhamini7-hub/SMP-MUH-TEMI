import React, { useMemo, useState } from 'react';
import { Plus, Search, Camera, Printer, Download, RotateCcw, CalendarPlus } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../context/AppContext';
import type { BookItem, LibraryLoan } from '../../types/ssms';
import { exportTableToPdf, exportToExcel, formatDateId, formatRupiah, generateCode, nowIso, printCurrentView, safeId, todayIso } from '../../lib/utils';
import { EmptyState, Field, Modal, PageHeader, btnGold, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';
import { QrCodeImg, QrScannerModal } from '../QrCodeTools';
import { OfficialLetterhead } from '../OfficialLetterhead';

export function LibraryModule() {
  const { data, saveRecord, notify, firebaseUser, effectiveRole, isAdmin } = useApp();
  const canEdit = isAdmin || effectiveRole === 'perpustakaan';

  const [tab, setTab] = useState<'catalog' | 'loans' | 'members' | 'stats'>('catalog');
  const [search, setSearch] = useState('');
  const [bookModal, setBookModal] = useState(false);
  const [loanModal, setLoanModal] = useState(false);
  const [scannerMode, setScannerMode] = useState<'student' | 'book' | null>(null);
  const [memberCardId, setMemberCardId] = useState<string | null>(null);

  const [bookForm, setBookForm] = useState<Omit<BookItem, 'id'>>({
    code: generateCode('PERP'),
    isbn: '',
    title: '',
    author: '',
    publisher: '',
    year: String(new Date().getFullYear()),
    category: 'Buku Teks',
    shelf: 'Rak A-01',
    stockTotal: 10,
    stockAvailable: 10,
    condition: 'baik',
    price: 50000,
  });

  const [loanForm, setLoanForm] = useState({
    studentId: '',
    bookId: '',
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    notes: '',
  });

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.books.filter((b) =>
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.publisher.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q) ||
      b.code.toLowerCase().includes(q)
    );
  }, [data.books, search]);

  const catChart = useMemo(() => {
    const map = new Map<string, number>();
    data.books.forEach((b) => map.set(b.category, (map.get(b.category) || 0) + b.stockTotal));
    return Array.from(map.entries()).map(([name, Jumlah]) => ({ name, Jumlah }));
  }, [data.books]);

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveRecord(
      'books',
      safeId('bk'),
      { ...bookForm, stockTotal: Number(bookForm.stockTotal), stockAvailable: Number(bookForm.stockAvailable), price: Number(bookForm.price), createdAt: nowIso(), updatedAt: nowIso() },
      'Perpustakaan',
      'TAMBAH',
      `Menambahkan buku "${bookForm.title}" (${bookForm.code}).`
    );
    setBookModal(false);
    notify('success', 'Buku berhasil ditambahkan ke katalog.');
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = data.students.find((s) => s.id === loanForm.studentId);
    const bk = data.books.find((b) => b.id === loanForm.bookId);
    if (!stu || !bk) {
      notify('error', 'Pilih siswa peminjam dan buku.');
      return;
    }
    if (bk.stockAvailable <= 0) {
      notify('error', 'Stok buku sedang habis.');
      return;
    }
    await saveRecord(
      'library_loans',
      safeId('ln'),
      {
        bookId: bk.id,
        bookCode: bk.code,
        bookTitle: bk.title,
        studentId: stu.id,
        studentNis: stu.nis,
        studentName: stu.fullName,
        className: stu.className,
        loanDate: todayIso(),
        dueDate: loanForm.dueDate,
        status: 'dipinjam',
        fineAmount: 0,
        extensions: 0,
        notes: loanForm.notes,
        recordedBy: firebaseUser?.uid || '',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      },
      'Perpustakaan',
      'PINJAM',
      `${stu.fullName} meminjam "${bk.title}".`
    );
    await saveRecord('books', bk.id, { stockAvailable: Math.max(0, bk.stockAvailable - 1), updatedAt: nowIso() });
    setLoanModal(false);
    notify('success', `Peminjaman "${bk.title}" oleh ${stu.fullName} dicatat.`);
  };

  const handleReturn = async (loan: LibraryLoan, nextStatus: 'dikembalikan' | 'hilang' | 'rusak') => {
    const overdueDays = Math.max(0, Math.floor((Date.now() - new Date(loan.dueDate).getTime()) / 86400000));
    const fine = nextStatus === 'hilang' ? 75000 : overdueDays * 1000;
    await saveRecord(
      'library_loans',
      loan.id,
      { status: nextStatus, returnDate: todayIso(), fineAmount: fine, updatedAt: nowIso() },
      'Perpustakaan',
      'KEMBALI',
      `Buku "${loan.bookTitle}" status ${nextStatus} oleh ${loan.studentName} (denda ${formatRupiah(fine)}).`
    );
    const bk = data.books.find((b) => b.id === loan.bookId);
    if (bk && nextStatus === 'dikembalikan') {
      await saveRecord('books', bk.id, { stockAvailable: Math.min(bk.stockTotal, bk.stockAvailable + 1), updatedAt: nowIso() });
    }
    notify('success', `Status peminjaman diperbarui (${nextStatus})${fine > 0 ? `, denda ${formatRupiah(fine)}` : ''}.`);
  };

  const handleExtend = async (loan: LibraryLoan) => {
    const nextDue = new Date(new Date(loan.dueDate).getTime() + 7 * 86400000).toISOString().slice(0, 10);
    await saveRecord('library_loans', loan.id, { dueDate: nextDue, extensions: (loan.extensions || 0) + 1, updatedAt: nowIso() });
    notify('success', `Peminjaman diperpanjang hingga ${formatDateId(nextDue)}.`);
  };

  const handleScan = (code: string) => {
    const mode = scannerMode;
    setScannerMode(null);
    if (mode === 'student') {
      const stu = data.students.find((s) => s.qrCodeValue === code || s.nis === code);
      if (stu) {
        setLoanForm((f) => ({ ...f, studentId: stu.id }));
        setLoanModal(true);
        notify('success', `Anggota terdeteksi: ${stu.fullName}`);
      } else notify('error', 'Kartu siswa tidak ditemukan.');
    } else if (mode === 'book') {
      const bk = data.books.find((b) => b.code === code || b.isbn === code);
      if (bk) {
        setLoanForm((f) => ({ ...f, bookId: bk.id }));
        setLoanModal(true);
        notify('success', `Buku terdeteksi: ${bk.title}`);
      } else notify('error', 'Kode barcode buku tidak ditemukan.');
    }
  };

  const memberStudent = data.students.find((s) => s.id === memberCardId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perpustakaan Digital"
        subtitle="Katalog buku, barcode, scan kartu anggota, peminjaman, pengembalian, perpanjangan, dan denda otomatis."
        actions={
          <>
            <button type="button" onClick={() => setScannerMode('student')} className={btnGold}><Camera className="w-4 h-4" /> Scan Anggota</button>
            <button type="button" onClick={() => setScannerMode('book')} className={btnSecondary}><Camera className="w-4 h-4" /> Scan Buku</button>
            <button type="button" onClick={() => exportToExcel(`koleksi-perpustakaan-${todayIso()}.xlsx`, 'Koleksi', data.books.map((b) => ({ Kode: b.code, ISBN: b.isbn, Judul: b.title, Penulis: b.author, Penerbit: b.publisher, Tahun: b.year, Kategori: b.category, Rak: b.shelf, Total: b.stockTotal, Tersedia: b.stockAvailable })))} className={btnSecondary}>
              <Download className="w-4 h-4" /> Excel
            </button>
            <button type="button" onClick={() => exportTableToPdf({ title: 'LAPORAN KOLEKSI PERPUSTAKAAN', profile: data.schoolProfile, columns: ['Kode', 'Judul Buku', 'Penulis', 'Kategori', 'Rak', 'Tersedia/Total'], rows: data.books.map((b) => [b.code, b.title, b.author, b.category, b.shelf, `${b.stockAvailable}/${b.stockTotal}`]), filename: 'koleksi-perpustakaan.pdf' })} className={btnSecondary}>
              <Printer className="w-4 h-4" /> PDF
            </button>
            {canEdit && (
              <button type="button" onClick={() => { setBookForm({ code: generateCode('PERP'), isbn: '', title: '', author: '', publisher: '', year: String(new Date().getFullYear()), category: 'Buku Teks', shelf: 'Rak A-01', stockTotal: 10, stockAvailable: 10, condition: 'baik', price: 50000 }); setBookModal(true); }} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Tambah Buku
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {([['catalog', 'Katalog Buku'], ['loans', 'Peminjaman'], ['members', 'Kartu Anggota'], ['stats', 'Statistik']] as const).map(([k, lbl]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${tab === k ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}>
              {lbl}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari judul, penulis, penerbit, kode..." className={`${inputCls} pl-9 w-64`} />
          </div>
          {canEdit && <button type="button" onClick={() => setLoanModal(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Transaksi Pinjam</button>}
        </div>
      </div>

      {tab === 'catalog' && (
        filteredBooks.length === 0 ? (
          <EmptyState title="Belum ada koleksi buku" description="Tambahkan buku teks, referensi, atau fiksi untuk membangun katalog perpustakaan digital." />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
                  <tr>
                    <th className="px-4 py-3">Kode & QR</th>
                    <th className="px-4 py-3">Judul & Penulis</th>
                    <th className="px-4 py-3">Penerbit / Tahun</th>
                    <th className="px-4 py-3">Kategori / Rak</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBooks.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <QrCodeImg value={b.code} size={42} />
                          <div>
                            <p className="font-mono text-xs font-semibold text-[#0F2140]">{b.code}</p>
                            <p className="text-[11px] text-slate-500">{b.isbn || '-'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-[#0F2140]">{b.title}</p>
                        <p className="text-xs text-slate-500">{b.author}</p>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{b.publisher} · {b.year}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{b.category} · {b.shelf}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                        <strong className={b.stockAvailable > 0 ? 'text-emerald-700' : 'text-red-600'}>{b.stockAvailable}</strong> / {b.stockTotal}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {tab === 'loans' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
                <tr>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Buku</th>
                  <th className="px-4 py-3">Pinjam / Jatuh Tempo</th>
                  <th className="px-4 py-3">Status & Denda</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.libraryLoans.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Belum ada transaksi peminjaman buku.</td></tr>
                ) : (
                  data.libraryLoans.map((l) => {
                    const overdue = l.status === 'dipinjam' && l.dueDate < todayIso();
                    return (
                      <tr key={l.id}>
                        <td className="px-4 py-3"><p className="font-semibold text-[#0F2140]">{l.studentName}</p><p className="text-xs text-slate-500">{l.className} · {l.studentNis}</p></td>
                        <td className="px-4 py-3"><p className="font-medium text-[#0F2140]">{l.bookTitle}</p><p className="font-mono text-xs text-slate-500">{l.bookCode}</p></td>
                        <td className="px-4 py-3 text-xs font-mono">{l.loanDate} → <span className={overdue ? 'text-red-600 font-bold' : ''}>{l.dueDate}</span></td>
                        <td className="px-4 py-3 text-xs">
                          <span className={`font-semibold capitalize ${overdue ? 'text-red-600' : l.status === 'dikembalikan' ? 'text-emerald-700' : 'text-[#0F2140]'}`}>
                            {overdue ? 'Terlambat' : l.status}
                          </span>
                          {l.fineAmount > 0 && <div className="font-mono text-red-700">Denda: {formatRupiah(l.fineAmount)}</div>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canEdit && l.status === 'dipinjam' && (
                            <div className="inline-flex gap-1">
                              <button type="button" title="Perpanjang 7 hari" onClick={() => handleExtend(l)} className="p-1.5 text-slate-600 hover:text-[#2E7DD1] rounded"><CalendarPlus className="w-4 h-4" /></button>
                              <button type="button" title="Kembalikan" onClick={() => handleReturn(l, 'dikembalikan')} className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"><RotateCcw className="w-4 h-4" /></button>
                              <button type="button" onClick={() => handleReturn(l, 'hilang')} className="text-[11px] px-2 py-1 border border-red-200 text-red-700 rounded hover:bg-red-50">Hilang</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'members' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.students.filter((s) => ['aktif', 'baru', 'pindah_masuk'].includes(s.status)).map((s) => (
            <div key={s.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#0F2140]">{s.fullName}</p>
                <p className="text-xs font-mono text-slate-500">NIS {s.nis} · {s.className}</p>
                <button type="button" onClick={() => setMemberCardId(s.id)} className="mt-2 text-xs font-semibold text-[#2E7DD1] hover:underline">
                  Cetak Kartu Anggota
                </button>
              </div>
              <QrCodeImg value={s.qrCodeValue} size={62} />
            </div>
          ))}
        </div>
      )}

      {tab === 'stats' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-sm font-bold text-[#0F2140] mb-4">Jumlah Eksemplar Buku Berdasarkan Kategori</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={catChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="Jumlah" fill="#0F2140" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <Modal open={bookModal} title="Tambah Buku ke Katalog" onClose={() => setBookModal(false)} size="lg">
        <form onSubmit={handleSaveBook} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Kode Barcode Buku" required><input className={`${inputCls} font-mono`} required value={bookForm.code} onChange={(e) => setBookForm({ ...bookForm, code: e.target.value })} /></Field>
            <Field label="ISBN"><input className={`${inputCls} font-mono`} value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label="Judul Buku" required><input className={inputCls} required value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} /></Field></div>
            <Field label="Penulis" required><input className={inputCls} required value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} /></Field>
            <Field label="Penerbit"><input className={inputCls} value={bookForm.publisher} onChange={(e) => setBookForm({ ...bookForm, publisher: e.target.value })} /></Field>
            <Field label="Kategori"><input className={inputCls} value={bookForm.category} onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })} /></Field>
            <Field label="Lokasi Rak"><input className={inputCls} value={bookForm.shelf} onChange={(e) => setBookForm({ ...bookForm, shelf: e.target.value })} /></Field>
            <Field label="Tahun Terbit"><input className={inputCls} value={bookForm.year} onChange={(e) => setBookForm({ ...bookForm, year: e.target.value })} /></Field>
            <Field label="Jumlah Eksemplar"><input type="number" min={1} className={inputCls} value={bookForm.stockTotal} onChange={(e) => setBookForm({ ...bookForm, stockTotal: Number(e.target.value), stockAvailable: Number(e.target.value) })} /></Field>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setBookModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Buku</button></div>
        </form>
      </Modal>

      <Modal open={loanModal} title="Transaksi Peminjaman Buku" onClose={() => setLoanModal(false)} size="md">
        <form onSubmit={handleCreateLoan} className="space-y-4">
          <Field label="Anggota (Siswa)" required>
            <select className={inputCls} required value={loanForm.studentId} onChange={(e) => setLoanForm({ ...loanForm, studentId: e.target.value })}>
              <option value="">-- Pilih Siswa --</option>
              {data.students.map((s) => <option key={s.id} value={s.id}>{s.nis} — {s.fullName} ({s.className})</option>)}
            </select>
          </Field>
          <Field label="Buku" required>
            <select className={inputCls} required value={loanForm.bookId} onChange={(e) => setLoanForm({ ...loanForm, bookId: e.target.value })}>
              <option value="">-- Pilih Buku --</option>
              {data.books.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.title} (Sisa: {b.stockAvailable})</option>)}
            </select>
          </Field>
          <Field label="Tanggal Jatuh Tempo" required>
            <input type="date" className={inputCls} required value={loanForm.dueDate} onChange={(e) => setLoanForm({ ...loanForm, dueDate: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setLoanModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Catat Peminjaman</button></div>
        </form>
      </Modal>

      <Modal open={!!memberStudent} title="Cetak Kartu Anggota Perpustakaan" onClose={() => setMemberCardId(null)} size="md">
        {memberStudent && (
          <div className="space-y-4">
            <div className="border border-slate-300 rounded-lg p-5 print-container bg-white">
              <OfficialLetterhead profile={data.schoolProfile} documentTitle="KARTU ANGGOTA PERPUSTAKAAN" />
              <div className="flex items-center justify-between gap-4">
                <div className="text-sm space-y-1">
                  <p>Nama: <strong>{memberStudent.fullName}</strong></p>
                  <p>NIS / NISN: <span className="font-mono">{memberStudent.nis} / {memberStudent.nisn || '-'}</span></p>
                  <p>Kelas: {memberStudent.className}</p>
                  <p>Berlaku TP: {data.schoolProfile.academicYear}</p>
                </div>
                <QrCodeImg value={memberStudent.qrCodeValue} size={96} />
              </div>
            </div>
            <div className="flex justify-end no-print"><button type="button" onClick={printCurrentView} className={btnPrimary}><Printer className="w-4 h-4" /> Cetak</button></div>
          </div>
        )}
      </Modal>

      <QrScannerModal open={!!scannerMode} title={scannerMode === 'student' ? 'Pindai Kartu Anggota Siswa' : 'Pindai Barcode Buku'} onClose={() => setScannerMode(null)} onScan={handleScan} />
    </div>
  );
}
