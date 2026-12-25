import React, { useState } from 'react';
import { ShieldCheck, UserPlus, Download, Upload, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSIGNABLE_ROLES, ROLE_LABELS, type UserRole } from '../../types/ssms';
import { downloadJsonFile, formatDateId, nowIso, todayIso } from '../../lib/utils';
import { Field, Modal, PageHeader, btnGold, btnPrimary, btnSecondary, inputCls } from '../ui/CommonUI';

export function AccessSecurityModule() {
  const { data, saveRecord, deleteRecord, confirmAction, notify, firebaseUser, isAdmin, refreshAll } = useApp();
  const [tab, setTab] = useState<'users' | 'invites' | 'audit' | 'backup'>('users');
  const [inviteModal, setInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    displayName: '',
    role: 'wali_kelas' as Exclude<UserRole, 'pending'>,
    assignedClassId: '',
    nip: '',
  });

  const handleSaveInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteForm.email.trim().toLowerCase();
    if (!email) return;
    await saveRecord(
      'staff_invites',
      email.replace(/[^a-zA-Z0-9._@-]/g, ''),
      {
        email,
        displayName: inviteForm.displayName,
        role: inviteForm.role,
        assignedClassId: inviteForm.assignedClassId,
        nip: inviteForm.nip,
        createdBy: firebaseUser?.uid || '',
        createdAt: nowIso(),
      },
      'Hak Akses',
      'UNDANG',
      `Menambahkan pra-otorisasi peran ${ROLE_LABELS[inviteForm.role]} untuk ${email}.`
    );
    setInviteModal(false);
    setInviteForm({ email: '', displayName: '', role: 'wali_kelas', assignedClassId: '', nip: '' });
    notify('success', `Peran staf untuk ${email} berhasil disimpan. Aktif otomatis saat staf login dengan Google.`);
  };

  const handleUpdateUserRole = async (uid: string, role: UserRole, assignedClassId = '') => {
    await saveRecord(
      'users',
      uid,
      { role, assignedClassId, status: role === 'pending' ? 'inactive' : 'active', updatedAt: nowIso() },
      'Hak Akses',
      'UBAH_PERAN',
      `Mengubah peran akun ${uid} menjadi ${ROLE_LABELS[role]}.`
    );
    notify('success', `Peran pengguna diperbarui menjadi ${ROLE_LABELS[role]}.`);
  };

  const handleBackupJson = () => {
    downloadJsonFile(`backup-ssms-${todayIso()}.json`, {
      exportedAt: nowIso(),
      app: 'SSMS',
      data,
    });
    notify('success', 'Backup database lengkap (JSON) berhasil diunduh.');
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isAdmin) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { data?: Record<string, unknown> };
      if (!parsed.data) {
        notify('error', 'Format berkas backup tidak valid.');
        return;
      }
      const collections = [
        'classes', 'students', 'mutations', 'assets', 'books', 'library_loans',
        'transactions', 'budgets', 'student_affairs', 'gtk', 'subjects',
        'schedules', 'curriculum_docs', 'grades', 'planning', 'letters', 'calendar_events',
      ];
      let restored = 0;
      for (const col of collections) {
        const arr = parsed.data[col];
        if (!Array.isArray(arr)) continue;
        for (const item of arr.slice(0, 50)) {
          if (item && typeof item === 'object' && 'id' in item) {
            const { id, ...rest } = item as { id: string } & Record<string, unknown>;
            await saveRecord(col, id, rest);
            restored++;
          }
        }
      }
      await refreshAll();
      notify('success', `Pemulihan selesai: ${restored} rekaman dipulihkan ke database.`);
    } catch {
      notify('error', 'Gagal memulihkan berkas backup JSON.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hak Akses, Audit Log & Backup Database"
        subtitle="Kelola 10 peran staf sekolah, pantau riwayat aktivitas keamanan, serta cadangkan atau pulihkan database utama."
        actions={
          isAdmin ? (
            <button type="button" onClick={() => setInviteModal(true)} className={btnPrimary}>
              <UserPlus className="w-4 h-4" /> Otorisasi Email Staf
            </button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {([['users', 'Pengguna Aktif'], ['invites', 'Pra-Otorisasi Staf'], ['audit', 'Riwayat Aktivitas'], ['backup', 'Backup & Pemulihan']] as const).map(([k, lbl]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${tab === k ? 'bg-white text-[#0F2140] shadow-sm' : 'text-slate-600'}`}>{lbl}</button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
                <tr><th className="px-4 py-3">Pengguna</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Peran Akses</th><th className="px-4 py-3">Kelas Wali (Khusus Wali Kelas)</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.users.map((u) => (
                  <tr key={u.uid}>
                    <td className="px-4 py-3 font-semibold text-[#0F2140]">{u.displayName}</td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <select
                        disabled={!isAdmin}
                        value={u.role}
                        onChange={(e) => handleUpdateUserRole(u.uid, e.target.value as UserRole, u.assignedClassId || '')}
                        className={`${inputCls} text-xs py-1.5`}
                      >
                        <option value="pending">Menunggu Persetujuan</option>
                        {ASSIGNABLE_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={!isAdmin || u.role !== 'wali_kelas'}
                        value={u.assignedClassId || ''}
                        onChange={(e) => handleUpdateUserRole(u.uid, u.role, e.target.value)}
                        className={`${inputCls} text-xs py-1.5`}
                      >
                        <option value="">-- Tidak Terikat Kelas --</option>
                        {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'invites' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
              <tr><th className="px-4 py-3">Email Google Staf</th><th className="px-4 py-3">Nama</th><th className="px-4 py-3">Peran Ditetapkan</th><th className="px-4 py-3 text-right">Hapus</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.invites.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Belum ada email staf yang dipra-otorisasi.</td></tr>
              ) : (
                data.invites.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-4 py-3 font-mono text-xs">{inv.email}</td>
                    <td className="px-4 py-3 font-semibold text-[#0F2140]">{inv.displayName}</td>
                    <td className="px-4 py-3 text-xs">{ROLE_LABELS[inv.role]}</td>
                    <td className="px-4 py-3 text-right">
                      {isAdmin && <button type="button" onClick={() => confirmAction({ title: 'Hapus Undangan', message: `Cabut pra-otorisasi untuk ${inv.email}?`, onConfirm: () => deleteRecord('staff_invites', inv.id, 'Hak Akses', `Mencabut undangan ${inv.email}`) })} className="p-1.5 text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold">
              <tr><th className="px-4 py-3">Waktu</th><th className="px-4 py-3">Pengguna</th><th className="px-4 py-3">Modul / Aksi</th><th className="px-4 py-3">Ringkasan Aktivitas</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...data.auditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{formatDateId(l.createdAt)}</td>
                  <td className="px-4 py-2.5 text-xs"><strong>{l.userName}</strong><div className="text-slate-500">{l.userRole}</div></td>
                  <td className="px-4 py-2.5 text-xs font-semibold text-[#0F2140]">{l.module} · {l.action}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'backup' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#C69A2B] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold text-[#0F2140]">Cadangan & Pemulihan Database Terpadu</h3>
              <p className="text-sm text-slate-600 mt-1">
                Unduh salinan lengkap seluruh koleksi database sekolah dalam format JSON terstruktur untuk arsip aman atau pemulihan kapan pun dibutuhkan.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button type="button" onClick={handleBackupJson} className={btnGold}>
              <Download className="w-4 h-4" /> Unduh Backup Database (JSON)
            </button>
            {isAdmin && (
              <label className={`${btnSecondary} cursor-pointer`}>
                <Upload className="w-4 h-4" /> Pulihkan dari Backup JSON
                <input type="file" accept=".json" onChange={handleRestoreJson} className="hidden" />
              </label>
            )}
          </div>
        </div>
      )}

      <Modal open={inviteModal} title="Pra-Otorisasi Email Staf Sekolah" onClose={() => setInviteModal(false)} size="md">
        <form onSubmit={handleSaveInvite} className="space-y-4">
          <Field label="Email Google Staf" required><input type="email" required className={inputCls} value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} placeholder="nama.guru@gmail.com" /></Field>
          <Field label="Nama Lengkap" required><input className={inputCls} required value={inviteForm.displayName} onChange={(e) => setInviteForm({ ...inviteForm, displayName: e.target.value })} /></Field>
          <Field label="Peran Akses">
            <select className={inputCls} value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as Exclude<UserRole, 'pending'> })}>
              {ASSIGNABLE_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </Field>
          {inviteForm.role === 'wali_kelas' && (
            <Field label="Penugasan Kelas (Wali Kelas)">
              <select className={inputCls} value={inviteForm.assignedClassId} onChange={(e) => setInviteForm({ ...inviteForm, assignedClassId: e.target.value })}>
                <option value="">-- Pilih Kelas --</option>
                {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          )}
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setInviteModal(false)} className={btnSecondary}>Batal</button><button type="submit" className={btnPrimary}>Simpan Otorisasi</button></div>
        </form>
      </Modal>
    </div>
  );
}
