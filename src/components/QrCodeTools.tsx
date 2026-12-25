import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, StopCircle, Upload, Search } from 'lucide-react';
import { makeQrDataUrl } from '../lib/utils';
import { Modal, btnPrimary, btnSecondary, inputCls } from './ui/CommonUI';

export function QrCodeImg({
  value,
  size = 112,
  alt = 'QR Code',
  className = '',
}: {
  value: string;
  size?: number;
  alt?: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string>('');

  useEffect(() => {
    let alive = true;
    if (!value) return;
    makeQrDataUrl(value, Math.max(160, size * 2))
      .then((url) => {
        if (alive) setSrc(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`bg-slate-100 border border-slate-200 rounded flex items-center justify-center text-[10px] text-slate-400 ${className}`}
      >
        QR
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={`rounded border border-slate-200 bg-white ${className}`}
    />
  );
}

export function QrScannerModal({
  open,
  title = 'Pindai QR Code / Barcode',
  onClose,
  onScan,
}: {
  open: boolean;
  title?: string;
  onClose: () => void;
  onScan: (code: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [error, setError] = useState('');
  const [manualCode, setManualCode] = useState('');

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setError('');
      setManualCode('');
    }
    return () => stopCamera();
  }, [open]);

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: 'dontInvert' });
    if (code?.data) {
      stopCamera();
      onScan(code.data.trim());
      return;
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  };

  const startCamera = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setError('Kamera tidak dapat diakses. Izinkan akses kamera pada browser atau unggah foto QR / masukkan kode secara manual.');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const result = jsQR(imageData.data, imageData.width, imageData.height);
          if (result?.data) {
            onScan(result.data.trim());
          } else {
            setError('QR Code tidak terdeteksi pada gambar tersebut.');
          }
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
    } catch {
      setError('Gagal membaca file gambar QR Code.');
    }
  };

  return (
    <Modal open={open} title={title} subtitle="Gunakan kamera perangkat, unggah gambar QR, atau input kode manual" onClose={onClose} size="md">
      <div className="space-y-4">
        <div className="relative bg-[#09152B] rounded-xl overflow-hidden aspect-video flex items-center justify-center">
          <video ref={videoRef} playsInline muted className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`} />
          <canvas ref={canvasRef} className="hidden" />
          {!cameraActive && (
            <div className="text-center px-6 py-8">
              <Camera className="w-10 h-10 text-[#C69A2B] mx-auto mb-3" />
              <p className="text-sm text-white/90 font-medium">Pemindai Kamera Siap Digunakan</p>
              <p className="text-xs text-white/60 mt-1">Arahkan kamera ke kartu pelajar QR, label aset, atau kode buku.</p>
            </div>
          )}
          {cameraActive && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-48 h-48 border-2 border-[#C69A2B] rounded-lg shadow-[0_0_0_9999px_rgba(9,21,43,0.4)]" />
            </div>
          )}
        </div>

        {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

        <div className="flex flex-wrap gap-2">
          {!cameraActive ? (
            <button type="button" onClick={startCamera} className={btnPrimary}>
              <Camera className="w-4 h-4" /> Aktifkan Kamera
            </button>
          ) : (
            <button type="button" onClick={stopCamera} className={btnSecondary}>
              <StopCircle className="w-4 h-4" /> Hentikan Kamera
            </button>
          )}
          <label className={`${btnSecondary} cursor-pointer`}>
            <Upload className="w-4 h-4" /> Unggah Foto QR
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualCode.trim()) onScan(manualCode.trim());
          }}
          className="pt-3 border-t border-slate-200 flex gap-2"
        >
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Ketik kode manual (mis. SSMS-STU:26001 atau PERP-MTK-001)"
            className={inputCls}
          />
          <button type="submit" className={btnPrimary}>
            <Search className="w-4 h-4" /> Cari
          </button>
        </form>
      </div>
    </Modal>
  );
}
