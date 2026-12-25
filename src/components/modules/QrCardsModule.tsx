import React, { useMemo, useState } from 'react';
import { Camera, Printer, CheckCircle2, BookOpen, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_SCHOOL_LOGO, STUDENT_AVATAR_SAMPLE, type Student } from '../../types/ssms';
import { formatDateId, nowIso, printCurrentView, safeId, todayIso } from '../../lib/utils';
import { Modal, PageHeader, btnGold, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';
import { QrCodeImg, QrScannerModal } from '../QrCodeTools';

export function QrCardsModule() {
  const { data, saveRecord, notify, firebaseUser, account, setActiveModule } = useApp();
  const [classFilter, setClassFilter] = useState('all');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanPurpose, setScanPurpose] = useState<'verifikasi' | 'absensi' | 'perpustakaan'>('verifikasi');
  const [scannedStudent, setScannedStudent] = useState<Student | null>(null);
  const [tab, setTab] = useState<'cards' | 'history'>('cards');

  const activeStudents = useMemo(() => {
    return data.students.filter((s) => {
      if (!['aktif', 'baru', 'pindah_masuk'].includes(s.status)) return false;
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      return true;
    });
  }, [data.students, classFilter]);

  const handleScanResult = async (code: string) => {
    setScannerOpen(false);
    const cleaned = code.trim();
    const found = data.students.find(
      (s) => s.qrCodeValue === cleaned || s.nis === cleaned || s.id === cleaned || cleaned.includes(s.nis)
    );
    if (!found) {
      notify('error', `Kode "${cleaned}" tidak ditemukan dalam database siswa.`);
      return;
    }

    setScannedStudent(found);

    // Log scan automatically
    await saveRecord('qr_scans', safeId('scan'), {
      targetType: 'siswa',
      targetId: found.id,
      targetCode: found.qrCodeValue,
      targetName: found.fullName,
      purpose: scanPurpose,
      scannedBy: firebaseUser?.uid || '',
      scannedByName: account?.displayName || 'Petugas',
      notes: `Pemindaian untuk ${scanPurpose}`,
      createdAt: nowIso(),
    });

    if (scanPurpose === 'absensi') {
      const attId = `att_${todayIso()}_${found.id}`;
      await saveRecord(
        'attendance',
        attId,
        {
          date: todayIso(),
          classId: found.classId,
          className: found.className,
          studentId: found.id,
          studentName: found.fullName,
          status: 'H',
          method: 'qr',
          notes: 'Hadir via scan kartu QR',
          recordedBy: firebaseUser?.uid || '',
          createdAt: nowIso(),
          updatedAt: nowIso(),
        },
        'Absensi QR',
        'SCAN',
        `Absensi hadir ${found.fullName} (${found.className}) tercatat melalui QR Code.`
      );
      notify('success', `Absensi HADIR tercatat untuk ${found.fullName}.`);
    } else {
      notify('success', `Identitas terverifikasi: ${found.fullName}.`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kartu Pelajar Digital & Sistem QR Code"
        subtitle="Setiap siswa memiliki QR Code unik yang dapat dicetak massal dan dipindai langsung dengan kamera perangkat."
        actions={
          <>
            <select
              className={`${inputCls} w-auto`}
              value={scanPurpose}
              onChange={(e) => setScanPurpose(e.target.value as typeof scanPurpose)}
            >
              <option value="verifikasi">Mode Scan: Verifikasi</option>
              <option value="absensi">Mode Scan: Absensi Hadir</option>
              <option value="perpustakaan">Mode Scan: Perpustakaan</option>
            </select>
            <button type="button" onClick={() => setScannerOpen(true)} className={btnGold}>
              <Camera className="w-4 h-4" /> Scan Kartu QR
            </button>
            <button type="button" onClick={printCurrentView} className={btnPrimary}>
              <Printer className="w-4 h-4" /> Cetak Massal
            </button>
          </>
        }
      />

      {/* Tabs & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('cards')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${tab === 'cards' ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}
          >
            Cetak Kartu Massal ({activeStudents.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${tab === 'history' ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}
          >
            Riwayat Scan ({data.qrScans.length})
          </button>
        </div>

        <select className={`${inputCls} w-48`} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="all">Semua Kelas</option>
          {data.classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {tab === 'cards' ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5 print:grid-cols-2 print:gap-4">
          {activeStudents.map((s) => (
            <div
              key={s.id}
              className="print-break-avoid bg-white border border-slate-300 rounded-xl overflow-hidden shadow-sm"
            >
              {/* Navy Card Header */}
              <div className="bg-[#0F2140] text-white px-4 py-3 flex items-center gap-3 border-b-2 border-[#C69A2B]">
                <img
                  src={data.schoolProfile.logoUrl || DEFAULT_SCHOOL_LOGO}
                  alt="Logo"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 bg-white rounded p-0.5 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[10px] text-[#E6C56B] font-semibold tracking-wide">KARTU PELAJAR DIGITAL</p>
                  <p className="text-xs font-bold truncate">{data.schoolProfile.name}</p>
                </div>
              </div>
              {/* Body */}
              <div className="p-4 flex items-center gap-3.5">
                <img
                  src={s.photoUrl || STUDENT_AVATAR_SAMPLE}
                  alt={s.fullName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-20 rounded-md object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-bold text-[#0F2140] truncate">{s.fullName}</p>
                  <p className="text-[11px] font-mono text-slate-600 tabular-nums">NIS: {s.nis}</p>
                  <p className="text-[11px] font-mono text-slate-600 tabular-nums">NISN: {s.nisn || '-'}</p>
                  <p className="text-[11px] text-slate-700 font-medium">Kelas: {s.className || '-'}</p>
                  <p className="text-[10px] text-slate-500 truncate">{s.birthPlace || '-'}, {s.birthDate || '-'}</p>
                </div>
                <div className="shrink-0 text-center">
                  <QrCodeImg value={s.qrCodeValue} size={74} alt={`QR ${s.fullName}`} />
                </div>
              </div>
              <div className="px-4 py-2 bg-[#F4F7FB] border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                <span className="font-mono truncate max-w-[65%]">{s.qrCodeValue}</span>
                <span>TP {data.schoolProfile.academicYear}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] text-[#0F2140] border-b border-slate-200 text-xs font-semibold">
                <tr>
                  <th className="px-4 py-3">Waktu Scan</th>
                  <th className="px-4 py-3">Nama / Target</th>
                  <th className="px-4 py-3">Kode QR</th>
                  <th className="px-4 py-3">Tujuan</th>
                  <th className="px-4 py-3">Dipindai Oleh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...data.qrScans]
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .map((sc) => (
                    <tr key={sc.id}>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{formatDateId(sc.createdAt)}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F2140]">{sc.targetName}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{sc.targetCode}</td>
                      <td className="px-4 py-2.5 text-xs capitalize text-slate-700">{sc.purpose}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{sc.scannedByName}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <QrScannerModal
        open={scannerOpen}
        title={`Pindai Kartu Pelajar — ${scanPurpose.toUpperCase()}`}
        onClose={() => setScannerOpen(false)}
        onScan={handleScanResult}
      />

      {/* Scan Result Biodata Modal */}
      <Modal open={!!scannedStudent} title="Hasil Pemindaian Kartu Pelajar" onClose={() => setScannedStudent(null)} size="md">
        {scannedStudent && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 bg-[#F4F7FB] border border-slate-200 rounded-xl">
              <img
                src={scannedStudent.photoUrl || STUDENT_AVATAR_SAMPLE}
                alt={scannedStudent.fullName}
                referrerPolicy="no-referrer"
                className="w-16 h-20 object-cover rounded border border-slate-300"
              />
              <div>
                <p className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Identitas Siswa Terverifikasi
                </p>
                <h3 className="text-base font-bold text-[#0F2140] mt-0.5">{scannedStudent.fullName}</h3>
                <p className="text-xs font-mono text-slate-600">NIS {scannedStudent.nis} · NISN {scannedStudent.nisn || '-'}</p>
                <p className="text-xs text-slate-600">Kelas {scannedStudent.className} · Status: {scannedStudent.status}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  await saveRecord('attendance', `att_${todayIso()}_${scannedStudent.id}`, {
                    date: todayIso(),
                    classId: scannedStudent.classId,
                    className: scannedStudent.className,
                    studentId: scannedStudent.id,
                    studentName: scannedStudent.fullName,
                    status: 'H',
                    method: 'qr',
                    notes: 'Absensi QR manual konfirmasi',
                    recordedBy: firebaseUser?.uid || '',
                    createdAt: nowIso(),
                    updatedAt: nowIso(),
                  });
                  notify('success', `Kehadiran ${scannedStudent.fullName} berhasil disimpan.`);
                  setScannedStudent(null);
                }}
                className={btnPrimary}
              >
                <CheckCircle2 className="w-4 h-4" /> Catat Hadir Hari Ini
              </button>
              <button
                type="button"
                onClick={() => {
                  setScannedStudent(null);
                  setActiveModule('library');
                }}
                className={btnSecondary}
              >
                <BookOpen className="w-4 h-4" /> Lanjut ke Perpustakaan
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
