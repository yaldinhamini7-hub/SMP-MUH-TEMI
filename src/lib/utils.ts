import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import type { SchoolProfile } from '../types/ssms';

export function formatRupiah(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateId(dateStr?: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function generateCode(prefix: string): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${year}-${stamp}${rand}`;
}

export function safeId(prefix = 'doc'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function makeQrDataUrl(text: string, width = 220): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 1,
    color: {
      dark: '#0F2140',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, unknown>[]) {
  const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Informasi: 'Belum ada data' }]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, safeName);
}

export async function parseSpreadsheetFile(file: File): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const sheet = workbook.Sheets[firstSheet];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
}

export function exportTableToPdf(params: {
  title: string;
  subtitle?: string;
  profile: SchoolProfile;
  columns: string[];
  rows: (string | number)[][];
  filename: string;
  signerTitle?: string;
  signerName?: string;
  signerNip?: string;
}) {
  const doc = new jsPDF({ orientation: params.columns.length > 6 ? 'landscape' : 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Official Kop Surat header
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 33, 64);
  doc.text(params.profile.name.toUpperCase(), pageWidth / 2, 15, { align: 'center' });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(55, 65, 81);
  const addrLine = `${params.profile.address}, ${params.profile.village}, ${params.profile.district}, ${params.profile.regency}, ${params.profile.province} ${params.profile.postalCode}`;
  doc.text(addrLine, pageWidth / 2, 20, { align: 'center' });
  doc.text(`NPSN: ${params.profile.npsn} | NSS: ${params.profile.nss} | Telp: ${params.profile.phone} | Email: ${params.profile.email}`, pageWidth / 2, 24.5, { align: 'center' });

  doc.setDrawColor(15, 33, 64);
  doc.setLineWidth(0.7);
  doc.line(14, 28, pageWidth - 14, 28);
  doc.setDrawColor(198, 154, 43);
  doc.setLineWidth(0.3);
  doc.line(14, 29.2, pageWidth - 14, 29.2);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 33, 64);
  doc.text(params.title, pageWidth / 2, 36, { align: 'center' });

  if (params.subtitle) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(75, 85, 99);
    doc.text(params.subtitle, pageWidth / 2, 41, { align: 'center' });
  }

  autoTable(doc, {
    startY: params.subtitle ? 45 : 41,
    head: [params.columns],
    body: params.rows.map((r) => r.map((v) => String(v ?? '-'))),
    styles: { fontSize: 8, cellPadding: 2.5, textColor: [15, 33, 64] },
    headStyles: { fillColor: [15, 33, 64], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [244, 247, 251] },
    margin: { left: 14, right: 14 },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 80) + 12;
  const sigX = pageWidth - 78;
  doc.setFontSize(8.5);
  doc.setTextColor(15, 33, 64);
  doc.text(`${params.profile.regency}, ${formatDateId(todayIso())}`, sigX, Math.min(finalY, doc.internal.pageSize.getHeight() - 36));
  doc.text(params.signerTitle || 'Kepala Sekolah', sigX, Math.min(finalY + 5, doc.internal.pageSize.getHeight() - 31));
  doc.setFont('helvetica', 'bold');
  doc.text(params.signerName || params.profile.principalName, sigX, Math.min(finalY + 23, doc.internal.pageSize.getHeight() - 13));
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${params.signerNip || params.profile.principalNip}`, sigX, Math.min(finalY + 27.5, doc.internal.pageSize.getHeight() - 8.5));

  const safeName = params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`;
  doc.save(safeName);
}

export async function compressImageToDataUrl(file: File, maxDim = 280, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Berkas bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function computePredicate(score: number): 'A' | 'B' | 'C' | 'D' {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  return 'D';
}

export function formatScoreDescription(subject: string, score: number): string {
  if (score >= 90) return `Sangat baik dalam menguasai seluruh capaian pembelajaran ${subject} dengan konsisten.`;
  if (score >= 80) return `Baik dalam memahami konsep dan penerapan materi ${subject}.`;
  if (score >= 70) return `Cukup menguasai kompetensi dasar ${subject}, disarankan memperbanyak latihan.`;
  return `Memerlukan pendampingan tambahan pada materi esensial ${subject}.`;
}

export function printCurrentView() {
  window.print();
}

export function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
