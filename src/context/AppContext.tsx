import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import {
  DEFAULT_SCHOOL_PROFILE,
  ROLE_ALLOWED_MODULES,
  type AssetItem,
  type AssetLog,
  type AttendanceRecord,
  type AuditLog,
  type BookItem,
  type BudgetItem,
  type CalendarEvent,
  type ClassRoom,
  type CurriculumDoc,
  type FinanceTransaction,
  type GradeRecord,
  type GtkAttendance,
  type GtkMember,
  type HomeroomNote,
  type LetterRecord,
  type LibraryLoan,
  type ModuleId,
  type PlanningItem,
  type QrScanLog,
  type ScheduleItem,
  type SchoolProfile,
  type StaffInvite,
  type Student,
  type StudentAffairsRecord,
  type StudentHistory,
  type StudentMutation,
  type SubjectItem,
  type UserAccount,
  type UserRole,
} from '../types/ssms';
import { nowIso, safeId } from '../lib/utils';
import { seedInitialSchoolData } from '../lib/seedData';
import { ConfirmDialog, ToastBanner } from '../components/ui/CommonUI';

interface AppDataState {
  schoolProfile: SchoolProfile;
  users: UserAccount[];
  invites: StaffInvite[];
  classes: ClassRoom[];
  students: Student[];
  studentHistory: StudentHistory[];
  mutations: StudentMutation[];
  qrScans: QrScanLog[];
  attendance: AttendanceRecord[];
  assets: AssetItem[];
  assetLogs: AssetLog[];
  books: BookItem[];
  libraryLoans: LibraryLoan[];
  transactions: FinanceTransaction[];
  budgets: BudgetItem[];
  studentAffairs: StudentAffairsRecord[];
  gtk: GtkMember[];
  gtkAttendance: GtkAttendance[];
  subjects: SubjectItem[];
  schedules: ScheduleItem[];
  curriculumDocs: CurriculumDoc[];
  grades: GradeRecord[];
  planning: PlanningItem[];
  letters: LetterRecord[];
  auditLogs: AuditLog[];
  calendarEvents: CalendarEvent[];
  homeroomNotes: HomeroomNote[];
}

const emptyData: AppDataState = {
  schoolProfile: DEFAULT_SCHOOL_PROFILE,
  users: [],
  invites: [],
  classes: [],
  students: [],
  studentHistory: [],
  mutations: [],
  qrScans: [],
  attendance: [],
  assets: [],
  assetLogs: [],
  books: [],
  libraryLoans: [],
  transactions: [],
  budgets: [],
  studentAffairs: [],
  gtk: [],
  gtkAttendance: [],
  subjects: [],
  schedules: [],
  curriculumDocs: [],
  grades: [],
  planning: [],
  letters: [],
  auditLogs: [],
  calendarEvents: [],
  homeroomNotes: [],
};

interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  account: UserAccount | null;
  effectiveRole: UserRole;
  previewRole: UserRole | null;
  setPreviewRole: (role: UserRole | null) => void;
  isAdmin: boolean;
  canAccess: (module: ModuleId) => boolean;
  data: AppDataState;
  loadingData: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAll: () => Promise<void>;
  seedDemoData: () => Promise<void>;
  saveRecord: (col: string, id: string, payload: Record<string, unknown>, moduleLabel?: string, actionLabel?: string, summary?: string) => Promise<void>;
  deleteRecord: (col: string, id: string, moduleLabel?: string, summary?: string) => Promise<void>;
  logAudit: (module: string, action: string, summary: string) => Promise<void>;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
  confirmAction: (opts: { title: string; message: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void | Promise<void> }) => void;
  activeModule: ModuleId;
  setActiveModule: (mod: ModuleId) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

async function fetchCol<T>(name: string, maxRows = 300): Promise<T[]> {
  try {
    const snap = await getDocs(query(collection(db, name), limit(maxRows)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) } as T));
  } catch (err) {
    console.warn(`Skip/failed loading ${name}:`, err);
    return [];
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);
  const [data, setData] = useState<AppDataState>(emptyData);
  const [loadingData, setLoadingData] = useState(false);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    danger?: boolean;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4200);
  }, []);

  const confirmAction = useCallback(
    (opts: { title: string; message: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void | Promise<void> }) => {
      setConfirmState({ open: true, ...opts });
    },
    []
  );

  const loadAccount = useCallback(async (u: User): Promise<UserAccount> => {
    const userRef = doc(db, 'users', u.uid);
    const snap = await getDoc(userRef);
    const isBootAdmin = u.emailVerified && u.email === BOOTSTRAP_ADMIN_EMAIL;

    if (snap.exists()) {
      const existing = snap.data() as UserAccount;
      if (isBootAdmin && (existing.role !== 'kepala_sekolah' || existing.status !== 'active')) {
        const upgraded: UserAccount = { ...existing, role: 'kepala_sekolah', status: 'active', updatedAt: nowIso() };
        await setDoc(userRef, upgraded);
        return upgraded;
      }
      return existing;
    }

    // Check pre-authorized staff invite by email
    let role: UserRole = isBootAdmin ? 'kepala_sekolah' : 'pending';
    let status: 'active' | 'inactive' = isBootAdmin ? 'active' : 'inactive';
    let assignedClassId = '';
    let nip = '';
    let displayName = u.displayName || u.email?.split('@')[0] || 'Pengguna';

    if (!isBootAdmin && u.email) {
      try {
        const inviteSnap = await getDoc(doc(db, 'staff_invites', u.email));
        if (inviteSnap.exists()) {
          const inv = inviteSnap.data() as StaffInvite;
          role = inv.role;
          status = 'active';
          assignedClassId = inv.assignedClassId || '';
          nip = inv.nip || '';
          displayName = inv.displayName || displayName;
        }
      } catch {
        // Leave as pending
      }
    }

    const created: UserAccount = {
      uid: u.uid,
      email: u.email || '',
      displayName: displayName.slice(0, 120),
      role,
      assignedClassId,
      nip,
      status,
      photoUrl: u.photoURL || '',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    await setDoc(userRef, created);
    return created;
  }, []);

  const refreshAll = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoadingData(true);
    try {
      const profileSnap = await getDoc(doc(db, 'school_config', 'profile'));
      const schoolProfile: SchoolProfile = profileSnap.exists()
        ? { ...DEFAULT_SCHOOL_PROFILE, ...(profileSnap.data() as Partial<SchoolProfile>) }
        : DEFAULT_SCHOOL_PROFILE;

      const [
        users, invites, classes, students, studentHistory, mutations, qrScans,
        attendance, assets, assetLogs, books, libraryLoans, transactions, budgets,
        studentAffairs, gtk, gtkAttendance, subjects, schedules, curriculumDocs,
        grades, planning, letters, auditLogs, calendarEvents, homeroomNotes,
      ] = await Promise.all([
        fetchCol<UserAccount>('users', 100),
        fetchCol<StaffInvite>('staff_invites', 100),
        fetchCol<ClassRoom>('classes', 100),
        fetchCol<Student>('students', 500),
        fetchCol<StudentHistory>('student_history', 200),
        fetchCol<StudentMutation>('mutations', 200),
        fetchCol<QrScanLog>('qr_scans', 200),
        fetchCol<AttendanceRecord>('attendance', 500),
        fetchCol<AssetItem>('assets', 300),
        fetchCol<AssetLog>('asset_logs', 200),
        fetchCol<BookItem>('books', 300),
        fetchCol<LibraryLoan>('library_loans', 300),
        fetchCol<FinanceTransaction>('transactions', 300),
        fetchCol<BudgetItem>('budgets', 200),
        fetchCol<StudentAffairsRecord>('student_affairs', 250),
        fetchCol<GtkMember>('gtk', 200),
        fetchCol<GtkAttendance>('gtk_attendance', 250),
        fetchCol<SubjectItem>('subjects', 100),
        fetchCol<ScheduleItem>('schedules', 200),
        fetchCol<CurriculumDoc>('curriculum_docs', 200),
        fetchCol<GradeRecord>('grades', 500),
        fetchCol<PlanningItem>('planning', 200),
        fetchCol<LetterRecord>('letters', 250),
        fetchCol<AuditLog>('audit_logs', 200),
        fetchCol<CalendarEvent>('calendar_events', 150),
        fetchCol<HomeroomNote>('homeroom_notes', 200),
      ]);

      setData({
        schoolProfile,
        users, invites, classes, students, studentHistory, mutations, qrScans,
        attendance, assets, assetLogs, books, libraryLoans, transactions, budgets,
        studentAffairs, gtk, gtkAttendance, subjects, schedules, curriculumDocs,
        grades, planning, letters, auditLogs, calendarEvents, homeroomNotes,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'school_config/profile');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      if (u) {
        try {
          const acc = await loadAccount(u);
          setAccount(acc);
          if (acc.status === 'active' && acc.role !== 'pending') {
            await refreshAll();
          }
        } catch (err) {
          console.error('Failed loading user profile:', err);
          notify('error', 'Gagal memuat profil pengguna dari server.');
        }
      } else {
        setAccount(null);
        setPreviewRole(null);
        setData(emptyData);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadAccount, notify, refreshAll]);

  const loginWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('success', 'Berhasil masuk ke sistem SSMS.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login gagal.';
      if (!msg.includes('popup-closed-by-user')) {
        notify('error', `Gagal login dengan Google: ${msg}`);
      }
    }
  }, [notify]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setAccount(null);
    setPreviewRole(null);
    setActiveModule('dashboard');
    notify('info', 'Anda telah keluar dari sistem.');
  }, [notify]);

  const isAdmin = useMemo(
    () =>
      account?.role === 'kepala_sekolah' ||
      account?.role === 'operator' ||
      (firebaseUser?.emailVerified === true && firebaseUser?.email === BOOTSTRAP_ADMIN_EMAIL),
    [account, firebaseUser]
  );

  const effectiveRole: UserRole = (isAdmin && previewRole) ? previewRole : (account?.role || 'pending');

  const canAccess = useCallback(
    (mod: ModuleId) => ROLE_ALLOWED_MODULES[effectiveRole]?.includes(mod) ?? false,
    [effectiveRole]
  );

  const logAudit = useCallback(
    async (module: string, action: string, summary: string) => {
      if (!firebaseUser) return;
      try {
        const id = safeId('log');
        await setDoc(doc(db, 'audit_logs', id), {
          userId: firebaseUser.uid,
          userEmail: firebaseUser.email || '',
          userName: account?.displayName || firebaseUser.displayName || 'Pengguna',
          userRole: account?.role || 'pending',
          module: module.slice(0, 60),
          action: action.slice(0, 60),
          summary: summary.slice(0, 400),
          createdAt: nowIso(),
        });
      } catch (e) {
        console.warn('Audit log skipped:', e);
      }
    },
    [firebaseUser, account]
  );

  const saveRecord = useCallback(
    async (
      col: string,
      id: string,
      payload: Record<string, unknown>,
      moduleLabel?: string,
      actionLabel?: string,
      summary?: string
    ) => {
      const targetId = id || safeId(col.slice(0, 4));
      try {
        await setDoc(doc(db, col, targetId), payload, { merge: true });
        if (moduleLabel && actionLabel && summary) {
          await logAudit(moduleLabel, actionLabel, summary);
        }
        await refreshAll();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `${col}/${targetId}`);
      }
    },
    [logAudit, refreshAll]
  );

  const deleteRecord = useCallback(
    async (col: string, id: string, moduleLabel?: string, summary?: string) => {
      try {
        await deleteDoc(doc(db, col, id));
        if (moduleLabel && summary) {
          await logAudit(moduleLabel, 'HAPUS', summary);
        }
        await refreshAll();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${col}/${id}`);
      }
    },
    [logAudit, refreshAll]
  );

  const seedDemoData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingData(true);
    try {
      await seedInitialSchoolData(firebaseUser.uid, account?.displayName || firebaseUser.displayName || 'Admin');
      await refreshAll();
      notify('success', 'Data contoh awal sekolah berhasil dimuat ke database.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
    } finally {
      setLoadingData(false);
    }
  }, [account, firebaseUser, notify, refreshAll]);

  const value = useMemo<AppContextValue>(
    () => ({
      authReady,
      firebaseUser,
      account,
      effectiveRole,
      previewRole,
      setPreviewRole,
      isAdmin,
      canAccess,
      data,
      loadingData,
      loginWithGoogle,
      logout,
      refreshAll,
      seedDemoData,
      saveRecord,
      deleteRecord,
      logAudit,
      notify,
      confirmAction,
      activeModule,
      setActiveModule,
    }),
    [
      authReady, firebaseUser, account, effectiveRole, previewRole, isAdmin,
      canAccess, data, loadingData, loginWithGoogle, logout, refreshAll, seedDemoData,
      saveRecord, deleteRecord, logAudit, notify, confirmAction, activeModule,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <ToastBanner toast={toast} onClose={() => setToast(null)} />
      {confirmState && (
        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          danger={confirmState.danger}
          onCancel={() => setConfirmState(null)}
          onConfirm={async () => {
            const fn = confirmState.onConfirm;
            setConfirmState(null);
            await fn();
          }}
        />
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp harus dipanggil di dalam AppProvider.');
  return ctx;
}
