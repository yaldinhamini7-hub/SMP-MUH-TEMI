import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  CalendarPlus,
  Database,
  Printer,
  Trash2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateId, formatRupiah, nowIso, safeId, todayIso, exportTableToPdf } from '../../lib/utils';
import { CAMPUS_HERO_IMAGE, ROLE_LABELS } from '../../types/ssms';
import { Field, Modal, PageHeader, btnGold, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';

export function DashboardModule() {
  const { data, isAdmin, effectiveRole, seedDemoData, loadingData, saveRecord, deleteRecord, confirmAction, notify, setActiveModule, canAccess } = useApp();
  const [eventModal, setEventModal] = useState(false);
  const [evtForm, setEvtForm] = useState({
    title: '',
    date: todayIso(),
    category: 'Akademik' as 'Akademik' | 'Kesiswaan' | 'Keuangan' | 'Rapat' | 'Ujian' | 'Libur',
    location: '',
    pic: '',
    description: '',
  });

  const stats = useMemo(() => {
    const activeStudents = data.students.filter((s) => ['aktif', 'baru', 'pindah_masuk'].includes(s.status)).length;
    const newStudents = data.students.filter((s) => s.status === 'baru').length;
    const moveIn = data.students.filter((s) => s.status === 'pindah_masuk').length + data.mutations.filter((m) => m.type === 'pindah_masuk').length;
    const moveOut = data.students.filter((s) => s.status === 'pindah_keluar').length + data.mutations.filter((m) => m.type === 'pindah_keluar').length;
    const graduated = data.students.filter((s) => s.status === 'lulus').length;
    const totalBooks = data.books.reduce((acc, b) => acc + (Number(b.stockTotal) || 0), 0);
    const totalAssets = data.assets.reduce((acc, a) => acc + (Number(a.quantity) || 0), 0);
    const programsDone = data.planning.filter((p) => p.status === 'terlaksana').length;
    const programsPending = data.planning.filter((p) => p.status !== 'terlaksana').length;
    const txIn = data.transactions.filter((t) => t.type === 'masuk').reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const txOut = data.transactions.filter((t) => t.type === 'keluar').reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const draftTx = data.transactions.filter((t) => t.status === 'draft').length;
    const overdueLoans = data.libraryLoans.filter((l) => l.status === 'dipinjam' && l.dueDate < todayIso()).length;
    const damagedAssets = data.assets.filter((a) => a.condition === 'rusak_ringan' || a.condition === 'rusak_berat').length;
    const pendingUsers = data.users.filter((u) => u.role === 'pending').length;
    const unprocessedLetters = data.letters.filter((l) => l.status === 'baru' || l.status === 'diproses').length;

    return {
      activeStudents, newStudents, moveIn, moveOut, graduated, totalBooks, totalAssets,
      programsDone, programsPending, txIn, txOut, draftTx, overdueLoans, damagedAssets,
      pendingUsers, unprocessedLetters,
    };
  }, [data]);

  const classChartData = useMemo(
    () =>
      data.classes.map((c) => ({
        name: c.name,
        Siswa: data.students.filter((s) => s.classId === c.id && ['aktif', 'baru', 'pindah_masuk'].includes(s.status)).length,
      })),
    [data.classes, data.students]
  );

  const programPieData = useMemo(
    () => [
      { name: 'Terlaksana', value: stats.programsDone, color: '#0F2140' },
      { name: 'Belum / Berjalan', value: stats.programsPending, color: '#C69A2B' },
    ],
    [stats.programsDone, stats.programsPending]
  );

  const notifications = useMemo(() => {
    const items: { id: string; text: string; target: 'finance' | 'library' | 'inventory' | 'access_security' | 'letters' | 'planning' }[] = [];
    if (stats.draftTx > 0) items.push({ id: 'tx', text: `${stats.draftTx} transaksi keuangan berstatus draf menunggu verifikasi bendahara.`, target: 'finance' });
    if (stats.overdueLoans > 0) items.push({ id: 'loan', text: `${stats.overdueLoans} peminjaman buku perpustakaan melewati batas pengembalian.`, target: 'library' });
    if (stats.damagedAssets > 0) items.push({ id: 'ast', text: `${stats.damagedAssets} aset inventaris tercatat rusak ringan/berat dan perlu tindak lanjut.`, target: 'inventory' });
    if (stats.unprocessedLetters > 0) items.push({ id: 'ltr', text: `${stats.unprocessedLetters} surat administrasi belum selesai diproses atau diarsipkan.`, target: 'letters' });
    if (stats.programsPending > 0) items.push({ id: 'pln', text: `${stats.programsPending} program sekolah belum berstatus terlaksana penuh.`, target: 'planning' });
    if (isAdmin && stats.pendingUsers > 0) items.push({ id: 'usr', text: `${stats.pendingUsers} akun pengguna baru menunggu penetapan peran hak akses.`, target: 'access_security' });
    return items;
  }, [stats, isAdmin]);

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtForm.title.trim()) return;
    await saveRecord(
      'calendar_events',
      safeId('evt'),
      { ...evtForm, createdAt: nowIso(), updatedAt: nowIso() },
      'Kalender',
      'TAMBAH',
      `Menambahkan agenda sekolah: ${evtForm.title}.`
    );
    setEventModal(false);
    setEvtForm({ title: '', date: todayIso(), category: 'Akademik', location: '', pic: '', description: '' });
    notify('success', 'Agenda sekolah ditambahkan.');
  };

  const handleExportSummary = () => {
    exportTableToPdf({
      title: 'RINGKASAN EKSEKUTIF ADMINISTRASI SEKOLAH',
      subtitle: `Tahun Pelajaran ${data.schoolProfile.academicYear} · Semester ${data.schoolProfile.semester}`,
      profile: data.schoolProfile,
      columns: ['Indikator', 'Nilai'],
      rows: [
        ['Total Siswa Aktif', stats.activeStudents],
        ['Total Guru & GTK', data.gtk.length],
        ['Total Rombongan Belajar', data.classes.length],
        ['Siswa Baru', stats.newStudents],
        ['Siswa Pindah Masuk', stats.moveIn],
        ['Siswa Pindah Keluar', stats.moveOut],
        ['Siswa Lulus', stats.graduated],
        ['Total Inventaris (Unit)', stats.totalAssets],
        ['Total Buku Perpustakaan', stats.totalBooks],
        ['Total Transaksi Keuangan', data.transactions.length],
        ['Total Kas Masuk', formatRupiah(stats.txIn)],
        ['Total Kas Keluar', formatRupiah(stats.txOut)],
        ['Program Terlaksana', stats.programsDone],
        ['Program Belum Terlaksana', stats.programsPending],
      ],
      filename: 'ringkasan-ssms.pdf',
    });
  };

  const kpiCards = [
    { label: 'Siswa Aktif', value: stats.activeStudents, sub: `${stats.newStudents} baru` },
    { label: 'Guru & GTK', value: data.gtk.length, sub: `${data.classes.length} rombel` },
    { label: 'Mutasi Masuk / Keluar', value: `${stats.moveIn} / ${stats.moveOut}`, sub: `${stats.graduated} lulus` },
    { label: 'Inventaris Sekolah', value: stats.totalAssets, sub: `${data.assets.length} jenis aset` },
    { label: 'Koleksi Buku', value: stats.totalBooks, sub: `${data.books.length} judul` },
    { label: 'Transaksi Keuangan', value: data.transactions.length, sub: formatRupiah(stats.txIn - stats.txOut) },
    { label: 'Program Terlaksana', value: stats.programsDone, sub: `dari ${data.planning.length} program` },
    { label: 'Program Belum Selesai', value: stats.programsPending, sub: `${stats.draftTx} draf BKU` },
  ];

  const isEmptySchool = data.students.length === 0 && data.classes.length === 0 && data.gtk.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pusat Kendali Administrasi"
        subtitle={`${data.schoolProfile.name} · TP ${data.schoolProfile.academicYear} Semester ${data.schoolProfile.semester} · Tampilan: ${ROLE_LABELS[effectiveRole]}`}
        actions={
          <>
            {isAdmin && isEmptySchool && (
              <button type="button" onClick={seedDemoData} disabled={loadingData} className={btnGold}>
                <Database className="w-4 h-4" /> Muat Data Contoh Awal
              </button>
            )}
            <button type="button" onClick={handleExportSummary} className={btnSecondary}>
              <Printer className="w-4 h-4" /> Cetak Ringkasan PDF
            </button>
          </>
        }
      />

      {/* Welcome Hero Strip */}
      <div className="relative rounded-xl overflow-hidden bg-[#0F2140] text-white border border-[#0F2140]">
        <img
          src={CAMPUS_HERO_IMAGE}
          alt="Lingkungan sekolah"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="relative z-10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#E6C56B]">NPSN {data.schoolProfile.npsn} · {data.schoolProfile.regency}</p>
            <h2 className="text-lg sm:text-xl font-bold mt-1">{data.schoolProfile.name}</h2>
            <p className="text-xs sm:text-sm text-slate-200 mt-1 line-clamp-2">{data.schoolProfile.vision}</p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {canAccess('qr_cards') && (
              <button type="button" onClick={() => setActiveModule('qr_cards')} className={btnGold}>
                Kartu & Scan QR
              </button>
            )}
            {canAccess('students') && (
              <button
                type="button"
                onClick={() => setActiveModule('students')}
                className="px-4 py-2 text-sm font-medium bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-lg transition-colors whitespace-nowrap"
              >
                Data Induk Siswa
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Grid (8 core metrics requested) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">{k.label}</p>
            <p className="mt-2 text-2xl font-bold text-[#0F2140] tabular-nums">{k.value}</p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F2140]">Distribusi Siswa per Rombongan Belajar</h3>
              <p className="text-xs text-slate-500">Data langsung dari database induk siswa</p>
            </div>
          </div>
          <div className="h-64">
            {classChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="Siswa" fill="#0F2140" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Belum ada rombongan belajar. Klik &ldquo;Muat Data Contoh Awal&rdquo; atau tambah rombel di modul Wali Kelas.
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0F2140]">Capaian Program Sekolah</h3>
          <p className="text-xs text-slate-500 mb-3">Perbandingan status program RKJM/RKT/RKAS</p>
          <div className="h-52">
            {data.planning.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={programPieData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                    {programPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">Belum ada data program</div>
            )}
          </div>
          <div className="flex justify-center gap-5 text-xs text-slate-600">
            <span className="tabular-nums">Terlaksana: <strong className="text-[#0F2140]">{stats.programsDone}</strong></span>
            <span className="tabular-nums">Belum/Berjalan: <strong className="text-[#A87E1A]">{stats.programsPending}</strong></span>
          </div>
        </div>
      </div>

      {/* Notifications & Calendar */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-4 h-4 text-[#C69A2B]" />
            <h3 className="text-sm font-bold text-[#0F2140]">Notifikasi Administrasi</h3>
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Seluruh laporan dan administrasi prioritas saat ini dalam kondisi tertib.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <li key={n.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-sm text-slate-700">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{n.text}</span>
                  </div>
                  {canAccess(n.target) && (
                    <button
                      type="button"
                      onClick={() => setActiveModule(n.target)}
                      className="text-xs font-semibold text-[#2E7DD1] hover:text-[#0F2140] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      Buka <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#0F2140]">Kalender Kegiatan Sekolah</h3>
            {isAdmin && (
              <button type="button" onClick={() => setEventModal(true)} className={btnSecondary}>
                <CalendarPlus className="w-4 h-4" /> Tambah Agenda
              </button>
            )}
          </div>
          {data.calendarEvents.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Belum ada agenda kegiatan terjadwal.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {[...data.calendarEvents]
                .sort((a, b) => a.date.localeCompare(b.date))
                .slice(0, 6)
                .map((ev) => (
                  <li key={ev.id} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0F2140]">{ev.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatDateId(ev.date)} · {ev.category} · {ev.location || 'Sekolah'} · PJ: {ev.pic || '-'}
                      </p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        aria-label="Hapus agenda"
                        onClick={() =>
                          confirmAction({
                            title: 'Hapus Agenda',
                            message: `Hapus kegiatan "${ev.title}" dari kalender sekolah?`,
                            onConfirm: () => deleteRecord('calendar_events', ev.id, 'Kalender', `Menghapus agenda ${ev.title}`),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>

      <Modal open={eventModal} title="Tambah Agenda Kegiatan Sekolah" onClose={() => setEventModal(false)} size="md">
        <form onSubmit={handleAddEvent} className="space-y-4">
          <Field label="Judul Kegiatan" required>
            <input className={inputCls} required value={evtForm.title} onChange={(e) => setEvtForm({ ...evtForm, title: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tanggal" required>
              <input type="date" className={inputCls} required value={evtForm.date} onChange={(e) => setEvtForm({ ...evtForm, date: e.target.value })} />
            </Field>
            <Field label="Kategori">
              <select className={inputCls} value={evtForm.category} onChange={(e) => setEvtForm({ ...evtForm, category: e.target.value as typeof evtForm.category })}>
                {['Akademik', 'Kesiswaan', 'Keuangan', 'Rapat', 'Ujian', 'Libur'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Lokasi">
              <input className={inputCls} value={evtForm.location} onChange={(e) => setEvtForm({ ...evtForm, location: e.target.value })} />
            </Field>
            <Field label="Penanggung Jawab">
              <input className={inputCls} value={evtForm.pic} onChange={(e) => setEvtForm({ ...evtForm, pic: e.target.value })} />
            </Field>
          </div>
          <Field label="Keterangan">
            <textarea rows={2} className={inputCls} value={evtForm.description} onChange={(e) => setEvtForm({ ...evtForm, description: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEventModal(false)} className={btnSecondary}>Batal</button>
            <button type="submit" className={btnPrimary}>Simpan Agenda</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
