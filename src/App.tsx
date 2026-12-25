import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { AppShell } from './components/AppShell';
import { Clock, LogOut } from 'lucide-react';

function RootGate() {
  const { authReady, firebaseUser, account, logout } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#0F2140] border-t-[#C69A2B] rounded-full animate-spin mx-auto" />
          <p className="mt-3 text-sm font-medium text-[#0F2140]">Memuat Smart School Management System...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginView />;
  }

  if (account && (account.role === 'pending' || account.status !== 'active')) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center shadow-sm">
          <Clock className="w-10 h-10 text-[#C69A2B] mx-auto mb-3" />
          <h1 className="text-lg font-bold text-[#0F2140]">Akun Menunggu Persetujuan</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Akun <strong>{account.email}</strong> telah terdaftar, namun belum ditetapkan peran hak aksesnya oleh Kepala Sekolah atau Operator Sekolah.
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-6 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F2140] rounded-lg hover:bg-[#17305C]"
          >
            <LogOut className="w-4 h-4" /> Keluar
          </button>
        </div>
      </div>
    );
  }

  return <AppShell />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <RootGate />
      </AppProvider>
    </ErrorBoundary>
  );
}
