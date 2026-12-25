import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { Modal, btnPrimary } from './ui/CommonUI';

export function PWAInstallButton({ variant = 'header' }: { variant?: 'header' | 'login' }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setGuideOpen(true);
  };

  const cls =
    variant === 'login'
      ? 'mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F2140] bg-[#E8F2FC] border border-[#2E7DD1]/30 rounded-lg hover:bg-[#D8E8FA] transition-colors'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#09152B] bg-[#C69A2B] rounded-lg hover:bg-[#B28820] transition-colors whitespace-nowrap shrink-0';

  return (
    <>
      <button type="button" onClick={handleClick} className={cls}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'login' ? 'Pasang Aplikasi di HP / Komputer' : 'Pasang Aplikasi'}</span>
      </button>

      <Modal
        open={guideOpen}
        title="Pasang Aplikasi SSMS ke Perangkat"
        subtitle="Gunakan seperti aplikasi bawaan — bisa dibuka dari layar utama dan tetap memuat data saat koneksi terbatas."
        onClose={() => setGuideOpen(false)}
        size="md"
      >
        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          {isIOS ? (
            <div className="p-4 bg-[#F4F7FB] border border-slate-200 rounded-lg space-y-2">
              <p className="font-semibold text-[#0F2140] flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#2E7DD1]" /> iPhone / iPad (Safari)
              </p>
              <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600">
                <li>Buka tautan aplikasi langsung di browser <strong>Safari</strong>.</li>
                <li>Tekan tombol <strong>Bagikan (Share)</strong> di toolbar Safari.</li>
                <li>Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
                <li>Tekan <strong>Tambah (Add)</strong> — ikon SSMS akan muncul di layar HP.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-4 bg-[#F4F7FB] border border-slate-200 rounded-lg space-y-1.5">
                <p className="font-semibold text-[#0F2140]">Android (Chrome / Edge)</p>
                <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600">
                  <li>Buka tautan aplikasi langsung di tab browser (bukan pratinjau).</li>
                  <li>Tekan menu titik tiga <strong>(⋮)</strong> di kanan atas Chrome.</li>
                  <li>Pilih <strong>Instal Aplikasi / Tambahkan ke Layar Utama</strong>.</li>
                </ol>
              </div>
              <div className="p-4 bg-[#F4F7FB] border border-slate-200 rounded-lg space-y-1.5">
                <p className="font-semibold text-[#0F2140]">Laptop / Komputer (Chrome / Edge)</p>
                <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600">
                  <li>Buka tautan aplikasi hasil Publish langsung di Chrome atau Edge.</li>
                  <li>Klik ikon <strong>Instal SSMS</strong> di sisi kanan bilah alamat (address bar).</li>
                  <li>Aplikasi akan muncul sebagai ikon mandiri di Desktop / Start Menu.</li>
                </ol>
              </div>
            </div>
          )}
          <div className="flex justify-end pt-2">
            <button type="button" onClick={() => setGuideOpen(false)} className={btnPrimary}>
              Mengerti
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[65] flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0F2140] text-[#E6C56B] border border-[#C69A2B]/50 shadow-lg text-xs font-medium no-print">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Mode Offline — Menampilkan data tersimpan di perangkat.</span>
    </div>
  );
}
