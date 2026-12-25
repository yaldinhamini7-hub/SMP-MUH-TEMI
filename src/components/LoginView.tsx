import React from 'react';
import { ShieldCheck, QrCode, FileSpreadsheet, BookOpenCheck, LogIn } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CAMPUS_HERO_IMAGE, DEFAULT_SCHOOL_LOGO } from '../types/ssms';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

export function LoginView() {
  const { loginWithGoogle, data } = useApp();

  return (
    <div className="min-h-screen bg-[#F4F7FB] grid lg:grid-cols-12">
      {/* Left Institutional Panel */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between bg-[#09152B] text-white overflow-hidden">
        <img
          src={CAMPUS_HERO_IMAGE}
          alt="Kampus sekolah modern"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09152B] via-[#0F2140]/80 to-[#09152B]/60" />

        <div className="relative z-10 p-12 flex items-center gap-4">
          <img
            src={data.schoolProfile.logoUrl || DEFAULT_SCHOOL_LOGO}
            alt="Logo sekolah"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-lg bg-white p-1 object-contain"
          />
          <div>
            <p className="text-sm font-bold tracking-tight text-white">Smart School Management System</p>
            <p className="text-xs text-[#E6C56B]">Pusat Administrasi Digital Terpadu</p>
          </div>
        </div>

        <div className="relative z-10 p-12 max-w-2xl">
          <h1 className="text-3xl xl:text-4xl font-bold leading-tight text-white [text-wrap:balance]">
            Satu database terpusat untuk seluruh tata kelola sekolah.
          </h1>
          <p className="mt-4 text-sm text-slate-200 leading-relaxed max-w-xl">
            Kelola data induk peserta didik, kartu pelajar QR Code, mutasi, inventaris aset, perpustakaan digital, buku kas umum bendahara, kurikulum, rapor, GTK, dan perencanaan RKAS secara terhubung dengan hak akses berbasis peran.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4 text-xs text-slate-200">
            <div className="flex items-start gap-2.5 bg-white/5 border border-white/10 rounded-lg p-3.5">
              <QrCode className="w-4 h-4 text-[#E6C56B] shrink-0 mt-0.5" />
              <span>QR Code unik & pemindai kamera langsung untuk absensi, aset, dan perpustakaan.</span>
            </div>
            <div className="flex items-start gap-2.5 bg-white/5 border border-white/10 rounded-lg p-3.5">
              <FileSpreadsheet className="w-4 h-4 text-[#E6C56B] shrink-0 mt-0.5" />
              <span>Ekspor PDF berkop resmi sekolah dan impor/ekspor Excel lintas modul.</span>
            </div>
            <div className="flex items-start gap-2.5 bg-white/5 border border-white/10 rounded-lg p-3.5">
              <ShieldCheck className="w-4 h-4 text-[#E6C56B] shrink-0 mt-0.5" />
              <span>10 tingkat hak akses staf, penguncian transaksi disahkan, dan riwayat audit.</span>
            </div>
            <div className="flex items-start gap-2.5 bg-white/5 border border-white/10 rounded-lg p-3.5">
              <BookOpenCheck className="w-4 h-4 text-[#E6C56B] shrink-0 mt-0.5" />
              <span>Seluruh dokumen resmi otomatis menggunakan identitas dan logo sekolah.</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 px-12 pb-8 text-xs text-slate-400">
          {data.schoolProfile.name} · Tahun Pelajaran {data.schoolProfile.academicYear}
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 sm:p-10 shadow-sm">
          <div className="flex items-center gap-3 lg:hidden mb-6 pb-5 border-b border-slate-100">
            <img
              src={data.schoolProfile.logoUrl || DEFAULT_SCHOOL_LOGO}
              alt="Logo sekolah"
              referrerPolicy="no-referrer"
              className="w-10 h-10 object-contain rounded"
            />
            <div>
              <p className="text-sm font-bold text-[#0F2140]">SSMS Terpadu</p>
              <p className="text-xs text-slate-500">Smart School Management System</p>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-[#0F2140] tracking-tight">Masuk ke Portal SSMS</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Gunakan akun Google resmi sekolah atau akun yang telah diotorisasi oleh Administrator / Kepala Sekolah.
          </p>

          <button
            type="button"
            onClick={loginWithGoogle}
            className="mt-8 w-full inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-[#0F2140] rounded-lg hover:bg-[#17305C] transition-colors shadow-sm"
          >
            <LogIn className="w-4 h-4 text-[#E6C56B]" />
            Masuk dengan Akun Google
          </button>

          <PWAInstallButton variant="login" />

          <div className="mt-8 pt-6 border-t border-slate-200 space-y-2 text-xs text-slate-500">
            <p className="font-semibold text-[#0F2140]">Peran yang Didukung Sistem:</p>
            <p className="leading-relaxed">
              Kepala Sekolah · Operator Sekolah · Tata Usaha · Bendahara · Waka Kurikulum · Waka Kesiswaan · Wali Kelas · Guru · Petugas Perpustakaan · Petugas Inventaris
            </p>
          </div>
        </div>
      </div>
      <OfflineIndicator />
    </div>
  );
}
