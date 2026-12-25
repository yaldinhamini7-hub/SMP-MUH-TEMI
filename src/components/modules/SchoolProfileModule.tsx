import React, { useEffect, useState } from 'react';
import { Save, Upload, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_SCHOOL_LOGO, type SchoolProfile } from '../../types/ssms';
import { compressImageToDataUrl, nowIso, printCurrentView } from '../../lib/utils';
import { Field, PageHeader, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';
import { OfficialLetterhead } from '../OfficialLetterhead';

export function SchoolProfileModule() {
  const { data, saveRecord, isAdmin, notify } = useApp();
  const [form, setForm] = useState<SchoolProfile>(data.schoolProfile);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(data.schoolProfile);
  }, [data.schoolProfile]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 240, 0.8);
      setForm((prev) => ({ ...prev, logoUrl: dataUrl }));
      notify('info', 'Logo berhasil dimuat. Klik Simpan Profil untuk menerapkan.');
    } catch {
      notify('error', 'Gagal memproses berkas logo sekolah.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.npsn.trim()) {
      notify('error', 'Nama sekolah dan NPSN wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await saveRecord(
        'school_config',
        'profile',
        { ...form, updatedAt: nowIso() },
        'Identitas Sekolah',
        'UBAH',
        `Memperbarui profil sekolah ${form.name} (TP ${form.academicYear} ${form.semester}).`
      );
      notify('success', 'Identitas sekolah berhasil disimpan dan diterapkan ke seluruh dokumen.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Identitas & Profil Sekolah"
        subtitle="Seluruh data ini otomatis dipakai pada kop surat resmi, laporan PDF, kuitansi, kartu pelajar, dan rapor."
        actions={
          <button type="button" onClick={printCurrentView} className={btnSecondary}>
            <Printer className="w-4 h-4" /> Cetak Pratinjau Kop
          </button>
        }
      />

      {/* Live Preview Kop Surat */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 print-container">
        <p className="text-xs font-semibold text-slate-500 mb-3 no-print">Pratinjau Kop Surat Resmi</p>
        <OfficialLetterhead profile={form} />
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 no-print">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 pb-5 border-b border-slate-200">
          <img
            src={form.logoUrl || DEFAULT_SCHOOL_LOGO}
            alt="Logo sekolah"
            referrerPolicy="no-referrer"
            className="w-20 h-20 object-contain rounded-lg border border-slate-200 bg-slate-50 p-1.5"
          />
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0F2140]">Logo Resmi Sekolah</p>
            <p className="text-xs text-slate-500">Format JPG/PNG. Otomatis dikompres agar cepat dimuat pada kartu pelajar dan dokumen cetak.</p>
            {isAdmin && (
              <div className="flex flex-wrap gap-2">
                <label className={`${btnSecondary} cursor-pointer`}>
                  <Upload className="w-4 h-4" /> Unggah Logo Baru
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, logoUrl: DEFAULT_SCHOOL_LOGO }))}
                  className={btnSecondary}
                >
                  Pakai Logo Standar
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <Field label="Nama Resmi Sekolah" required>
              <input className={inputCls} disabled={!isAdmin} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
          </div>
          <Field label="NPSN" required>
            <input className={`${inputCls} font-mono`} disabled={!isAdmin} value={form.npsn} onChange={(e) => setForm({ ...form, npsn: e.target.value })} />
          </Field>
          <Field label="NSS">
            <input className={`${inputCls} font-mono`} disabled={!isAdmin} value={form.nss} onChange={(e) => setForm({ ...form, nss: e.target.value })} />
          </Field>
          <Field label="Tahun Pelajaran" required>
            <input className={inputCls} disabled={!isAdmin} value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} placeholder="2026/2027" />
          </Field>
          <Field label="Semester Aktif" required>
            <select className={inputCls} disabled={!isAdmin} value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value as 'Ganjil' | 'Genap' })}>
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </Field>

          <div className="sm:col-span-2 lg:col-span-3">
            <Field label="Alamat Jalan Sekolah">
              <input className={inputCls} disabled={!isAdmin} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </Field>
          </div>
          <Field label="Desa / Kelurahan">
            <input className={inputCls} disabled={!isAdmin} value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} />
          </Field>
          <Field label="Kecamatan">
            <input className={inputCls} disabled={!isAdmin} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
          </Field>
          <Field label="Kabupaten / Kota">
            <input className={inputCls} disabled={!isAdmin} value={form.regency} onChange={(e) => setForm({ ...form, regency: e.target.value })} />
          </Field>
          <Field label="Provinsi">
            <input className={inputCls} disabled={!isAdmin} value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} />
          </Field>
          <Field label="Kode Pos">
            <input className={`${inputCls} font-mono`} disabled={!isAdmin} value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
          </Field>
          <Field label="Email Resmi">
            <input type="email" className={inputCls} disabled={!isAdmin} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Nomor Telepon">
            <input className={`${inputCls} font-mono`} disabled={!isAdmin} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Nama Kepala Sekolah">
            <input className={inputCls} disabled={!isAdmin} value={form.principalName} onChange={(e) => setForm({ ...form, principalName: e.target.value })} />
          </Field>
          <Field label="NIP Kepala Sekolah">
            <input className={`${inputCls} font-mono`} disabled={!isAdmin} value={form.principalNip} onChange={(e) => setForm({ ...form, principalNip: e.target.value })} />
          </Field>
        </div>

        <div className="grid md:grid-cols-2 gap-4 pt-2">
          <Field label="Visi Sekolah">
            <textarea rows={4} className={inputCls} disabled={!isAdmin} value={form.vision} onChange={(e) => setForm({ ...form, vision: e.target.value })} />
          </Field>
          <Field label="Misi Sekolah">
            <textarea rows={4} className={inputCls} disabled={!isAdmin} value={form.mission} onChange={(e) => setForm({ ...form, mission: e.target.value })} />
          </Field>
        </div>

        {isAdmin ? (
          <div className="flex justify-end pt-3 border-t border-slate-200">
            <button type="submit" disabled={saving} className={btnPrimary}>
              <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan Profil Sekolah'}
            </button>
          </div>
        ) : (
          <p className="text-xs text-slate-500 pt-2 border-t border-slate-200">
            Hanya Kepala Sekolah dan Operator Sekolah yang dapat mengubah identitas resmi sekolah.
          </p>
        )}
      </form>
    </div>
  );
}
