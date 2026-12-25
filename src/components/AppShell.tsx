import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  Users,
  QrCode,
  ArrowLeftRight,
  Package,
  BookOpen,
  School,
  Wallet,
  Award,
  BookMarked,
  Target,
  Mail,
  FileSpreadsheet,
  UserCheck,
  ShieldCheck,
  Menu,
  X,
  LogOut,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ASSIGNABLE_ROLES,
  DEFAULT_SCHOOL_LOGO,
  PRINCIPAL_AVATAR_IMAGE,
  ROLE_LABELS,
  type ModuleId,
  type UserRole,
} from '../types/ssms';
import { DashboardModule } from './modules/DashboardModule';
import { SchoolProfileModule } from './modules/SchoolProfileModule';
import { StudentsModule } from './modules/StudentsModule';
import { QrCardsModule } from './modules/QrCardsModule';
import { MutationsModule } from './modules/MutationsModule';
import { InventoryModule } from './modules/InventoryModule';
import { LibraryModule } from './modules/LibraryModule';
import { HomeroomModule } from './modules/HomeroomModule';
import { FinanceModule } from './modules/FinanceModule';
import { StudentAffairsModule } from './modules/StudentAffairsModule';
import { CurriculumModule } from './modules/CurriculumModule';
import { PlanningModule } from './modules/PlanningModule';
import { LettersModule } from './modules/LettersModule';
import { ReportsModule } from './modules/ReportsModule';
import { GtkModule } from './modules/GtkModule';
import { AccessSecurityModule } from './modules/AccessSecurityModule';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

const NAV_GROUPS: { group: string; items: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[] }[] = [
  {
    group: 'Pusat Kendali',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'school_profile', label: 'Identitas Sekolah', icon: Building2 },
    ],
  },
  {
    group: 'Peserta Didik',
    items: [
      { id: 'students', label: 'Data Induk Siswa', icon: Users },
      { id: 'qr_cards', label: 'Kartu & Scan QR', icon: QrCode },
      { id: 'mutations', label: 'Mutasi Siswa', icon: ArrowLeftRight },
      { id: 'homeroom', label: 'Wali Kelas & Kelas', icon: School },
      { id: 'student_affairs', label: 'Kesiswaan', icon: Award },
    ],
  },
  {
    group: 'Akademik & SDM',
    items: [
      { id: 'curriculum', label: 'Kurikulum & Jadwal', icon: BookMarked },
      { id: 'reports', label: 'Rapor & Nilai', icon: FileSpreadsheet },
      { id: 'gtk', label: 'Guru & GTK', icon: UserCheck },
    ],
  },
  {
    group: 'Keuangan & Sarpras',
    items: [
      { id: 'finance', label: 'Bendahara & BKU', icon: Wallet },
      { id: 'planning', label: 'Perencanaan RKAS', icon: Target },
      { id: 'inventory', label: 'Inventaris Aset', icon: Package },
      { id: 'library', label: 'Perpustakaan', icon: BookOpen },
      { id: 'letters', label: 'Tata Usaha & Surat', icon: Mail },
    ],
  },
  {
    group: 'Keamanan Sistem',
    items: [
      { id: 'access_security', label: 'Hak Akses & Backup', icon: ShieldCheck },
    ],
  },
];

export function AppShell() {
  const {
    data, account, effectiveRole, previewRole, setPreviewRole, isAdmin,
    canAccess, activeModule, setActiveModule, logout, refreshAll, loadingData,
  } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const visibleGroups = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter(
          (item) =>
            canAccess(item.id) &&
            (!quickSearch.trim() || item.label.toLowerCase().includes(quickSearch.toLowerCase()))
        ),
      })).filter((g) => g.items.length > 0),
    [canAccess, quickSearch]
  );

  const renderModule = () => {
    if (!canAccess(activeModule)) {
      return (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <ShieldCheck className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#0F2140]">Akses Modul Dibatasi</h2>
          <p className="text-sm text-slate-500 mt-1">Peran aktif ({ROLE_LABELS[effectiveRole]}) tidak memiliki kewenangan membuka modul ini.</p>
          <button
            type="button"
            onClick={() => setActiveModule('dashboard')}
            className="mt-5 px-4 py-2 text-sm font-medium bg-[#0F2140] text-white rounded-lg"
          >
            Kembali ke Dashboard
          </button>
        </div>
      );
    }
    switch (activeModule) {
      case 'dashboard': return <DashboardModule />;
      case 'school_profile': return <SchoolProfileModule />;
      case 'students': return <StudentsModule />;
      case 'qr_cards': return <QrCardsModule />;
      case 'mutations': return <MutationsModule />;
      case 'inventory': return <InventoryModule />;
      case 'library': return <LibraryModule />;
      case 'homeroom': return <HomeroomModule />;
      case 'finance': return <FinanceModule />;
      case 'student_affairs': return <StudentAffairsModule />;
      case 'curriculum': return <CurriculumModule />;
      case 'planning': return <PlanningModule />;
      case 'letters': return <LettersModule />;
      case 'reports': return <ReportsModule />;
      case 'gtk': return <GtkModule />;
      case 'access_security': return <AccessSecurityModule />;
      default: return <DashboardModule />;
    }
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#09152B] text-white">
      <div className="px-5 py-4 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={data.schoolProfile.logoUrl || DEFAULT_SCHOOL_LOGO}
            alt="Logo sekolah"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-white truncate">SSMS Terpadu</p>
            <p className="text-[11px] text-[#E6C56B] truncate">{data.schoolProfile.academicYear}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 text-slate-300 hover:text-white"
          aria-label="Tutup navigasi"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            placeholder="Cari modul..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white/10 border border-white/10 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-[#C69A2B]"
          />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 pb-4 space-y-4">
        {visibleGroups.map((g) => (
          <div key={g.group}>
            <p className="px-2.5 mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">{g.group}</p>
            <div className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors text-left ${
                      active
                        ? 'bg-[#C69A2B] text-[#09152B] font-semibold'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Keluar dari Sistem
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F7FB]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div className="absolute inset-0 bg-[#09152B]/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F2140] truncate">{data.schoolProfile.name}</p>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                NPSN {data.schoolProfile.npsn} · Semester {data.schoolProfile.semester}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="header" />
            {isAdmin && (
              <select
                title="Mode pratinjau hak akses peran"
                value={previewRole || ''}
                onChange={(e) => {
                  const next = (e.target.value || null) as UserRole | null;
                  setPreviewRole(next);
                  setActiveModule('dashboard');
                }}
                className="hidden md:block text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-[#F4F7FB] text-[#0F2140] font-medium"
              >
                <option value="">Peran Asli: {account ? ROLE_LABELS[account.role] : 'Admin'}</option>
                {ASSIGNABLE_ROLES.map((r) => (
                  <option key={r} value={r}>Uji Tampilan: {ROLE_LABELS[r]}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={refreshAll}
              disabled={loadingData}
              title="Muat ulang data dari database"
              className="p-2 rounded-lg text-slate-500 hover:text-[#0F2140] hover:bg-slate-100 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <img
                src={account?.photoUrl || PRINCIPAL_AVATAR_IMAGE}
                alt={account?.displayName || 'Profil'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-slate-200"
              />
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-semibold text-[#0F2140] max-w-[140px] truncate">{account?.displayName}</p>
                <p className="text-[11px] text-slate-500">{ROLE_LABELS[effectiveRole]}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {previewRole && (
            <div className="mb-4 px-4 py-2.5 bg-[#FBF4E1] border border-[#C69A2B]/40 rounded-lg flex items-center justify-between text-xs text-[#0F2140] no-print">
              <span>Sedang menampilkan pratinjau ruang kerja sebagai <strong>{ROLE_LABELS[previewRole]}</strong>.</span>
              <button type="button" onClick={() => setPreviewRole(null)} className="font-semibold underline">Kembali ke peran asli</button>
            </div>
          )}
          {renderModule()}
        </main>
      </div>
      <OfflineIndicator />
    </div>
  );
}
