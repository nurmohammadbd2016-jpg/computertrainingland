import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Users,
  BookOpen,
  Wallet,
  CalendarDays,
  ClipboardCheck,
  BarChart3,
  FileCode2,
  LogOut,
  RefreshCw,
  Sun,
  Moon,
  Plus,
  Menu,
  X,
  Link2,
  Loader2,
  GraduationCap,
  Handshake,
  Building2,
  FileSpreadsheet,
  Bell,
  CheckSquare,
  Globe,
} from 'lucide-react';
import type {
  NavSection,
  SheetTabName,
  StudentPortalData,
  StudentRecord,
  TeacherPortalData,
  TransactionType,
  UnifiedTransaction,
  UserRole,
  WorkspaceData,
} from './types';
import {
  addRecordsBatchToGas,
  addRecordToGas,
  addSettingToGas,
  deleteRecordFromGas,
  deleteSettingFromGas,
  fetchAllDataFromGas,
  fetchLandingConfigFromGas,
  fetchStudentPortalDataFromGas,
  fetchTeacherPortalDataFromGas,
  getInitialGasUrl,
  logoutFromGas,
  resolveGasUrl,
  runSetupSheetsInGas,
  saveAttendanceToGas,
  saveGasUrl,
  saveLandingConfigToGas,
  saveTeacherAttendanceToGas,
  sendAdminMessageToGas,
  sendGroupMessageToGas,
  setGroupChatSettingsInGas,
  setStudentCertificateTakenInGas,
  setStudentPortalControlsInGas,
  setTeacherPortalControlsInGas,
  updateCourseColorInGas,
  updateRecordInGas,
  updateSettingInGas,
} from './services/gasApi';
import { buildInvoiceGroups, buildUnifiedTransactions } from './utils/format';
import { BRAND_LOGO_URL } from './utils/image';
import {
  loadLandingConfigLocal,
  normalizeLandingConfig,
  resetLandingConfigLocal,
  saveLandingConfigLocal,
  type LandingPageConfig,
} from './utils/landingConfig';
import { LanguageToggle, useLanguage } from './i18n/LanguageContext';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ConnectionModal } from './components/ConnectionModal';
import { LandingPageView } from './components/LandingPageView';
import { LandingPageEditorView } from './components/LandingPageEditorView';
import { LoginView } from './components/LoginView';
import { SetupGuideView } from './components/SetupGuideView';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import {
  StudentsView,
  type StudentPrefillSlot,
} from './components/StudentsView';
import { CoursesView } from './components/CoursesView';
import { FeesView } from './components/FeesView';
import { AttendanceView } from './components/AttendanceView';
import { CalendarTimelineView } from './components/CalendarTimelineView';
import { TasksView } from './components/TasksView';
import { ReportsView } from './components/ReportsView';
import { TeachersView } from './components/TeachersView';
import { CrmView } from './components/CrmView';
import { VendorsView } from './components/VendorsView';
import { GovtRegView } from './components/GovtRegView';
import { PortalAdminView } from './components/PortalAdminView';
import { StudentPortalView } from './components/StudentPortalView';
import { TeacherPortalView } from './components/TeacherPortalView';
import { TransactionFormModal } from './components/TransactionFormModal';
import { ConfirmDialog, ToastStack, type ToastMessage } from './components/ui';
import {
  DashboardNotificationStrip,
  NotificationBell,
  type AppNotificationItem,
} from './components/NotificationCenter';

const NAV_ITEMS: Array<{
  id: NavSection;
  labelKey: string;
  fallback: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', labelKey: 'nav.dashboard', fallback: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', labelKey: 'nav.transactions', fallback: 'Transactions', icon: ArrowLeftRight },
  { id: 'fees', labelKey: 'nav.fees', fallback: 'Fee Receipts', icon: Wallet },
  { id: 'calendar', labelKey: 'nav.calendar', fallback: 'Course Calendar', icon: CalendarDays },
  { id: 'tasks', labelKey: 'nav.tasks', fallback: 'Tasks & Calendar', icon: CheckSquare },
  { id: 'students', labelKey: 'nav.students', fallback: 'Students', icon: Users },
  { id: 'govtreg', labelKey: 'nav.govtreg', fallback: 'Govt MS Office', icon: FileSpreadsheet },
  { id: 'teachers', labelKey: 'nav.teachers', fallback: 'Teachers & Payroll', icon: GraduationCap },
  { id: 'crm', labelKey: 'nav.crm', fallback: 'CRM Customers', icon: Handshake },
  { id: 'vendors', labelKey: 'nav.vendors', fallback: 'Vendors & Billing', icon: Building2 },
  { id: 'courses', labelKey: 'nav.courses', fallback: 'Courses & Settings', icon: BookOpen },
  { id: 'attendance', labelKey: 'nav.attendance', fallback: 'Attendance', icon: ClipboardCheck },
  { id: 'portal', labelKey: 'nav.portal', fallback: 'Portal, Classroom & Chat', icon: Bell },
  { id: 'homepage', labelKey: 'nav.homepage', fallback: 'Homepage Editor', icon: Globe },
  { id: 'reports', labelKey: 'nav.reports', fallback: 'Reports', icon: BarChart3 },
  { id: 'setup', labelKey: 'nav.setup', fallback: 'Apps Script Guide', icon: FileCode2 },
];

const USER_ALLOWED_SECTIONS: NavSection[] = ['calendar', 'students', 'teachers'];

const EMPTY_WORKSPACE: WorkspaceData = {
  user: '',
  timezone: 'Asia/Dhaka',
  fetchedAt: '',
  settings: {
    incomeCategories: [],
    expenseCategories: [],
    courses: [],
    courseColors: {},
  },
  income: [],
  expense: [],
  students: [],
  invoices: [],
  attendance: [],
  teachers: [],
  teacherPayroll: [],
  teacherAttendance: [],
  crmCustomers: [],
  vendors: [],
  vendorBills: [],
  govtreg: [],
  notices: [],
  quizzes: [],
  quizResults: [],
  classroomNotes: [],
  messages: [],
  groupMessages: [],
  promoPosts: [],
  groupChatEnabled: false,
  tasks: [],
};

type PendingDelete =
  | {
      kind: 'record';
      sheetName: SheetTabName;
      rowIndex: number;
      title: string;
      message: string;
    }
  | {
      kind: 'setting';
      column: 'incomeCategory' | 'expenseCategory' | 'course';
      rowIndex: number;
      title: string;
      message: string;
    };

export default function App() {
  const { t } = useLanguage();

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hisabdesk_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [webAppUrl, setWebAppUrl] = useState<string>(() => getInitialGasUrl());
  const [connectionModalOpen, setConnectionModalOpen] = useState<boolean>(false);
  const [showPublicSetup, setShowPublicSetup] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [landingConfig, setLandingConfig] = useState<LandingPageConfig>(() =>
    loadLandingConfigLocal()
  );

  // Silently sync deployed Google Apps Script URL from /gas-config.json or env without prompting
  useEffect(() => {
    let active = true;
    void resolveGasUrl().then((resolved) => {
      if (active && resolved && resolved !== webAppUrl) {
        setWebAppUrl(resolved);
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Silently load published Landing Page config from Google Apps Script cloud if available
  useEffect(() => {
    if (!webAppUrl) return;
    let active = true;
    void fetchLandingConfigFromGas(webAppUrl)
      .then((res) => {
        if (active && res && res.ok && res.config) {
          const normalized = normalizeLandingConfig(res.config);
          setLandingConfig(normalized);
          saveLandingConfigLocal(normalized);
        }
      })
      .catch(() => {
        // Older Code.gs without getLandingConfig keeps local/default config silently
      });
    return () => {
      active = false;
    };
  }, [webAppUrl]);

  // Session token lives strictly in memory
  const [sessionToken, setSessionToken] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [userRole, setUserRole] = useState<UserRole>('Admin');
  const [portalData, setPortalData] = useState<StudentPortalData | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(false);
  const [teacherPortalData, setTeacherPortalData] = useState<TeacherPortalData | null>(null);
  const [loadingTeacherPortal, setLoadingTeacherPortal] = useState(false);
  const [data, setData] = useState<WorkspaceData>(EMPTY_WORKSPACE);
  const [loadingData, setLoadingData] = useState(false);

  const [section, setSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Transaction modal state
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('Income');
  const [preselectedInvoiceRef, setPreselectedInvoiceRef] = useState('');
  const [editingTx, setEditingTx] = useState<UnifiedTransaction | null>(null);

  // Password-protected delete confirmation state (verifies against Settings!G2 server-side)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (kind: 'success' | 'error' | 'info', message: string) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, kind, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
      }, message.length > 80 ? 9000 : 4200);
    },
    []
  );

  const [calendarFocusDate, setCalendarFocusDate] = useState<string | undefined>(
    undefined
  );
  const [studentPrefillSlot, setStudentPrefillSlot] =
    useState<StudentPrefillSlot | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('hisabdesk_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const refreshData = useCallback(
    async (urlOverride?: string, tokenOverride?: string) => {
      const targetUrl = urlOverride ?? webAppUrl;
      const targetToken = tokenOverride ?? sessionToken;
      if (!targetUrl || !targetToken) return;
      setLoadingData(true);
      try {
        const fetched = await fetchAllDataFromGas(targetUrl, targetToken);
        setData(fetched);
        if (fetched.role) {
          setUserRole(fetched.role);
        }
      } catch (err) {
        const e = err as Error & { code?: string };
        if (e.code === 'UNAUTHORIZED') {
          setSessionToken('');
          setUsername('');
          setUserRole('Admin');
          setPortalData(null);
          notify('error', 'Session expired. Please sign in again.');
        } else {
          notify('error', e.message || 'Failed to load data from Google Sheet.');
        }
      } finally {
        setLoadingData(false);
      }
    },
    [webAppUrl, sessionToken, notify]
  );

  const refreshPortalData = useCallback(
    async (urlOverride?: string, tokenOverride?: string) => {
      const targetUrl = urlOverride ?? webAppUrl;
      const targetToken = tokenOverride ?? sessionToken;
      if (!targetUrl || !targetToken) return;
      setLoadingPortal(true);
      try {
        const fetched = await fetchStudentPortalDataFromGas(targetUrl, targetToken);
        setPortalData(fetched);
      } catch (err) {
        const e = err as Error & { code?: string };
        if (
          e.code === 'UNAUTHORIZED' ||
          e.code === 'PORTAL_LOCKED' ||
          e.code === 'PORTAL_EXPIRED'
        ) {
          setSessionToken('');
          setUsername('');
          setUserRole('Admin');
          setPortalData(null);
          notify(
            'error',
            e.code === 'PORTAL_LOCKED'
              ? e.message || 'Your student portal account has been locked by Admin.'
              : e.code === 'PORTAL_EXPIRED'
              ? e.message || 'Your student portal access has expired. Contact Admin.'
              : 'Session expired. Please sign in again.'
          );
        } else {
          notify('error', e.message || 'Failed to load student portal data.');
        }
      } finally {
        setLoadingPortal(false);
      }
    },
    [webAppUrl, sessionToken, notify]
  );

  const refreshTeacherPortalData = useCallback(
    async (urlOverride?: string, tokenOverride?: string) => {
      const targetUrl = urlOverride ?? webAppUrl;
      const targetToken = tokenOverride ?? sessionToken;
      if (!targetUrl || !targetToken) return;
      setLoadingTeacherPortal(true);
      try {
        const fetched = await fetchTeacherPortalDataFromGas(targetUrl, targetToken);
        setTeacherPortalData(fetched);
      } catch (err) {
        const e = err as Error & { code?: string };
        if (e.code === 'UNAUTHORIZED' || e.code === 'PORTAL_LOCKED') {
          setSessionToken('');
          setUsername('');
          setUserRole('Admin');
          setTeacherPortalData(null);
          notify(
            'error',
            e.code === 'PORTAL_LOCKED'
              ? e.message || 'Your teacher portal account has been locked by Admin.'
              : 'Session expired. Please sign in again.'
          );
        } else {
          notify('error', e.message || 'Failed to load teacher portal data.');
        }
      } finally {
        setLoadingTeacherPortal(false);
      }
    },
    [webAppUrl, sessionToken, notify]
  );

  const transactions = useMemo(() => buildUnifiedTransactions(data), [data]);
  const invoiceGroups = useMemo(
    () => buildInvoiceGroups(data.invoices, data.income, data.students),
    [data.invoices, data.income, data.students]
  );

  function handleSaveConnection(url: string) {
    saveGasUrl(url);
    setWebAppUrl(url);
    setConnectionModalOpen(false);
    notify('success', 'Google Apps Script URL saved.');
    if (sessionToken) {
      setSessionToken('');
      setUsername('');
      setUserRole('Admin');
      setPortalData(null);
      setData(EMPTY_WORKSPACE);
    }
  }

  async function handleLoginSuccess(user: string, token: string, role: UserRole) {
    setUsername(user);
    setSessionToken(token);
    setUserRole(role);
    setShowPublicSetup(false);
    if (role === 'Student') {
      setPortalData(null);
      notify('success', `Welcome to Student Portal, ${user}.`);
      await refreshPortalData(webAppUrl, token);
      return;
    }
    if (role === 'Teacher') {
      setTeacherPortalData(null);
      notify('success', `Welcome to Teacher Portal, ${user}.`);
      await refreshTeacherPortalData(webAppUrl, token);
      return;
    }
    const nextSection: NavSection = role === 'User' ? 'calendar' : 'dashboard';
    setSection(nextSection);
    notify(
      'success',
      role === 'User'
        ? `Signed in as ${user} (View Only).`
        : `Signed in as ${user} (Admin).`
    );
    await refreshData(webAppUrl, token);
  }

  async function handleLogout() {
    if (webAppUrl && sessionToken) {
      await logoutFromGas(webAppUrl, sessionToken);
    }
    setSessionToken('');
    setUsername('');
    setUserRole('Admin');
    setPortalData(null);
    setTeacherPortalData(null);
    setData(EMPTY_WORKSPACE);
    setSection('dashboard');
    setShowLogin(false);
    notify('info', 'Signed out.');
  }

  async function handleSaveLandingConfig(
    next: LandingPageConfig
  ): Promise<{ syncedToCloud: boolean; note?: string }> {
    const stamped: LandingPageConfig = { ...next, updatedAt: new Date().toISOString() };
    setLandingConfig(stamped);
    saveLandingConfigLocal(stamped);
    if (!webAppUrl || !sessionToken) {
      return {
        syncedToCloud: false,
        note: 'Saved locally on this browser. Connect Google Apps Script to sync across all devices.',
      };
    }
    try {
      await saveLandingConfigToGas(
        webAppUrl,
        sessionToken,
        stamped as unknown as Record<string, unknown>
      );
      return { syncedToCloud: true };
    } catch (err) {
      return {
        syncedToCloud: false,
        note:
          err instanceof Error
            ? `Saved locally. Cloud sync note: ${err.message}`
            : 'Saved locally. Update Code.gs (v10) to sync across all devices.',
      };
    }
  }

  async function handleResetLandingConfig() {
    const fresh = resetLandingConfigLocal();
    setLandingConfig(fresh);
    if (webAppUrl && sessionToken) {
      try {
        await saveLandingConfigToGas(
          webAppUrl,
          sessionToken,
          fresh as unknown as Record<string, unknown>
        );
      } catch {
        // ignore if Code.gs not updated yet
      }
    }
  }

  function openNewTx(type: TransactionType = 'Income') {
    if (userRole !== 'Admin') return;
    setEditingTx(null);
    setPreselectedInvoiceRef('');
    setTxDefaultType(type);
    setTxModalOpen(true);
  }

  function openCollectInvoiceRef(ref: string) {
    if (userRole !== 'Admin') return;
    setEditingTx(null);
    setPreselectedInvoiceRef(ref);
    setTxDefaultType('Receive Payment Students Fee Collection');
    setTxModalOpen(true);
  }

  function openEditTx(tx: UnifiedTransaction) {
    if (userRole !== 'Admin') return;
    setEditingTx(tx);
    setPreselectedInvoiceRef('');
    setTxDefaultType(tx.type);
    setTxModalOpen(true);
  }

  async function handleSubmitTransaction(payload: {
    sheetName: SheetTabName;
    rowIndex?: number;
    record: Record<string, unknown>;
  }) {
    if (payload.rowIndex) {
      await updateRecordInGas(
        webAppUrl,
        sessionToken,
        payload.sheetName,
        payload.rowIndex,
        payload.record
      );
      notify('success', 'Transaction updated in Google Sheet.');
    } else {
      await addRecordToGas(
        webAppUrl,
        sessionToken,
        payload.sheetName,
        payload.record
      );
      notify('success', 'New transaction saved to Google Sheet.');
    }
    await refreshData();
  }

  async function handleSubmitBatch(payload: {
    sheetName: SheetTabName;
    records: Array<Record<string, unknown>>;
  }) {
    const res = await addRecordsBatchToGas(
      webAppUrl,
      sessionToken,
      payload.sheetName,
      payload.records
    );
    notify(
      'success',
      `Saved ${res.insertedCount} row(s) to "${payload.sheetName}".`
    );
    await refreshData();
  }

  async function handleSaveGenericRecord(
    sheetName: SheetTabName,
    record: Record<string, unknown>,
    rowIndex?: number
  ) {
    try {
      const res = rowIndex
        ? await updateRecordInGas(webAppUrl, sessionToken, sheetName, rowIndex, record)
        : await addRecordToGas(webAppUrl, sessionToken, sheetName, record);

      if (sheetName === 'Govtreg' && res.govtregColumnsSaved === false) {
        notify(
          'error',
          `Saved to "${sheetName}", but some Govtreg columns are missing. Click "Create / Verify Columns" or redeploy the latest Code.gs.`
        );
      } else if (
        sheetName === 'Govtreg' &&
        res.govtregColumnsSaved === undefined &&
        (!res.record || !('Roll No' in res.record && 'Course Registration No' in res.record && 'Result / Grade' in res.record))
      ) {
        notify(
          'error',
          'Saved, but your deployed Google Apps Script may be running an older Code.gs. Copy the latest Code.gs (v14) and redeploy so all Govtreg columns are created and saved.'
        );
      } else {
        notify(
          'success',
          rowIndex
            ? `Updated record in "${sheetName}".`
            : `Saved new record to "${sheetName}" with all columns.`
        );
      }
      await refreshData();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : `Failed to save to "${sheetName}".`
      );
      throw err;
    }
  }

  function promptDeleteTx(tx: UnifiedTransaction) {
    if (userRole !== 'Admin') return;
    setDeleteError('');
    setPendingDelete({
      kind: 'record',
      sheetName: tx.sheetName,
      rowIndex: tx.rowIndex,
      title: `Delete ${tx.type} entry?`,
      message: `Enter your delete password (Settings cell G2) to permanently remove "${tx.category}" (${tx.date}) from row ${tx.rowIndex} in "${tx.sheetName}".`,
    });
  }

  function promptDeleteStudent(student: StudentRecord) {
    if (userRole !== 'Admin') return;
    setDeleteError('');
    setPendingDelete({
      kind: 'record',
      sheetName: 'Student Info',
      rowIndex: student.rowIndex,
      title: `Delete student "${student['Student Name']}"?`,
      message: `Enter your delete password (Settings cell G2) to permanently remove row ${student.rowIndex} from "Student Info".`,
    });
  }

  function promptDeleteGeneric(
    sheetName: SheetTabName,
    rowIndex: number,
    label: string
  ) {
    if (userRole !== 'Admin') return;
    setDeleteError('');
    setPendingDelete({
      kind: 'record',
      sheetName,
      rowIndex,
      title: `Delete ${label}?`,
      message: `Enter your delete password (Settings cell G2) to permanently remove row ${rowIndex} from "${sheetName}".`,
    });
  }

  async function promptDeleteSetting(
    column: 'incomeCategory' | 'expenseCategory' | 'course',
    rowIndex: number
  ) {
    setDeleteError('');
    setPendingDelete({
      kind: 'setting',
      column,
      rowIndex,
      title: `Delete ${column === 'course' ? 'course' : 'category'}?`,
      message: `Enter your delete password (Settings cell G2) to permanently remove row ${rowIndex} from the "Settings" tab.`,
    });
  }

  async function confirmDelete(password: string) {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      if (pendingDelete.kind === 'setting') {
        await deleteSettingFromGas(
          webAppUrl,
          sessionToken,
          pendingDelete.column,
          pendingDelete.rowIndex,
          password
        );
        notify('success', 'Removed from Settings tab.');
      } else {
        await deleteRecordFromGas(
          webAppUrl,
          sessionToken,
          pendingDelete.sheetName,
          pendingDelete.rowIndex,
          password
        );
        notify('success', 'Record deleted from Google Sheet.');
      }
      setPendingDelete(null);
      setDeleteError('');
      await refreshData();
    } catch (err) {
      const e = err as Error & { code?: string };
      const msg = e.message || 'Could not delete record.';
      if (
        e.code === 'INVALID_DELETE_PASSWORD' ||
        e.code === 'DELETE_PASSWORD_NOT_SET' ||
        /password/i.test(msg)
      ) {
        setDeleteError(msg);
      } else {
        notify('error', msg);
        setDeleteError(msg);
      }
    } finally {
      setDeleting(false);
    }
  }

  function didPersistBatchColumns(
    res: { record?: Record<string, unknown>; batchColumnsSaved?: boolean } | undefined,
    payload: Record<string, unknown>
  ): boolean {
    const hasBatchData = Boolean(
      String(payload['Batch Start Time'] || '').trim() ||
        String(payload['Batch End Time'] || '').trim() ||
        String(payload['Batch Days'] || '').trim()
    );
    if (!hasBatchData) return true;
    if (!res) return false;
    if (res.batchColumnsSaved === true) return true;
    if (
      res.record &&
      ('Batch Start Time' in res.record ||
        'Batch End Time' in res.record ||
        'Batch Days' in res.record)
    ) {
      return true;
    }
    return false;
  }

  async function handleSaveStudent(
    record: Record<string, unknown>,
    rowIndex?: number
  ) {
    const hasBatchData = Boolean(
      String(record['Batch Start Time'] || '').trim() ||
        String(record['Batch End Time'] || '').trim() ||
        String(record['Batch Days'] || '').trim()
    );
    if (rowIndex) {
      const res = await updateRecordInGas(
        webAppUrl,
        sessionToken,
        'Student Info',
        rowIndex,
        record
      );
      if (!didPersistBatchColumns(res, record)) {
        notify(
          'error',
          'Student updated, but Batch Start Time / End Time / Days were NOT saved by your deployed Google Apps Script. Copy the updated Code.gs from Setup Guide and redeploy (Deploy → Manage deployments → Edit → New version → Deploy).'
        );
      } else {
        notify(
          'success',
          hasBatchData
            ? 'Student & batch time saved directly to Student Info tab.'
            : 'Student record updated.'
        );
      }
    } else {
      const res = await addRecordToGas(
        webAppUrl,
        sessionToken,
        'Student Info',
        record
      );
      if (!didPersistBatchColumns(res, record)) {
        notify(
          'error',
          'Student registered, but Batch Start Time / End Time / Days were NOT saved by your deployed Google Apps Script. Copy the updated Code.gs from Setup Guide and redeploy (Deploy → Manage deployments → Edit → New version → Deploy).'
        );
      } else {
        notify(
          'success',
          hasBatchData
            ? 'Student & batch time saved directly to Student Info tab.'
            : 'Student registered in Student Info tab.'
        );
      }
    }
    await refreshData();
  }

  async function handleSaveAttendance(
    records: Array<Record<string, unknown>>
  ) {
    try {
      const res = await saveAttendanceToGas(webAppUrl, sessionToken, records);
      notify('success', `Saved ${res.savedCount} attendance record(s).`);
      await refreshData();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to save attendance.'
      );
      throw err;
    }
  }

  async function handleSaveTeacherAttendance(
    records: Array<Record<string, unknown>>
  ) {
    try {
      const res = await saveTeacherAttendanceToGas(webAppUrl, sessionToken, records);
      notify('success', `Saved ${res.savedCount} teacher attendance record(s).`);
      await refreshData();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to save teacher attendance.'
      );
      throw err;
    }
  }

  async function handleSetStudentPortalControls(params: {
    studentRowIndex: number;
    portalLocked?: boolean;
    certificateLocked?: boolean;
    receiptLocked?: boolean;
    downloadDisabled?: boolean;
    govtInfoLocked?: boolean;
    groupChatLocked?: boolean;
    accessExpiryDate?: string;
  }) {
    try {
      await setStudentPortalControlsInGas(webAppUrl, sessionToken, params);
      notify('success', 'Student portal security settings updated.');
      await refreshData();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update security settings.'
      );
      throw err;
    }
  }

  async function handleSetTeacherPortalControls(params: {
    teacherRowIndex: number;
    portalLocked: boolean;
  }) {
    try {
      await setTeacherPortalControlsInGas(webAppUrl, sessionToken, params);
      notify(
        'success',
        params.portalLocked
          ? 'Teacher portal locked.'
          : 'Teacher portal unlocked.'
      );
      await refreshData();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update teacher portal lock.'
      );
      throw err;
    }
  }

  async function handleSetStudentCertificateTaken(params: {
    studentRowIndex: number;
    certificateTaken: boolean;
    takenDate?: string;
    receiver?: string;
    handoverNote?: string;
  }) {
    try {
      await setStudentCertificateTakenInGas(webAppUrl, sessionToken, {
        studentRowIndex: params.studentRowIndex,
        taken: params.certificateTaken,
        takenDate: params.takenDate,
        receiver: params.receiver,
        note: params.handoverNote,
      });
      notify(
        'success',
        params.certificateTaken
          ? 'Certificate marked as taken in register.'
          : 'Certificate handover cleared in register.'
      );
      await refreshData();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update certificate taken register.'
      );
      throw err;
    }
  }

  async function handleAddSetting(
    column: 'incomeCategory' | 'expenseCategory' | 'course',
    value: string,
    description?: string,
    price?: string
  ) {
    try {
      await addSettingToGas(
        webAppUrl,
        sessionToken,
        column,
        value,
        description,
        price
      );
      notify('success', 'Added to Settings tab.');
      await refreshData();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to add setting.'
      );
      throw err;
    }
  }

  async function handleUpdateSetting(
    column: 'incomeCategory' | 'expenseCategory' | 'course',
    rowIndex: number,
    value: string,
    description?: string,
    price?: string
  ) {
    try {
      await updateSettingInGas(
        webAppUrl,
        sessionToken,
        column,
        rowIndex,
        value,
        description,
        price
      );
      notify('success', 'Updated Settings tab.');
      await refreshData();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update setting.'
      );
      throw err;
    }
  }

  async function handleSaveStudentBatchSchedule(
    studentRowIndex: number,
    updates: {
      startDate: string;
      endDate: string;
      batchStartTime: string;
      batchEndTime: string;
      batchDays: string;
    }
  ) {
    const existing = data.students.find((s) => s.rowIndex === studentRowIndex);
    if (!existing) {
      throw new Error('Student record not found. Please refresh and try again.');
    }
    const merged: Record<string, unknown> = {
      ...existing,
      'Course Starting Date': updates.startDate,
      'Course Ending Date': updates.endDate,
      'Batch Start Time': updates.batchStartTime,
      'Batch End Time': updates.batchEndTime,
      'Batch Days': updates.batchDays,
    };
    delete merged.rowIndex;

    const res = await updateRecordInGas(
      webAppUrl,
      sessionToken,
      'Student Info',
      studentRowIndex,
      merged
    );
    if (!didPersistBatchColumns(res, merged)) {
      notify(
        'error',
        'Batch time could not be verified in Student Info because your deployed Google Apps Script is running an older Code.gs. Update it from Setup Guide and redeploy (Deploy → Manage deployments → Edit → New version → Deploy).'
      );
    } else {
      notify('success', 'Batch time saved directly to Student Info tab.');
    }
    await refreshData();
  }

  async function handleSaveCourseColor(
    courseName: string,
    rowIndex: number | undefined,
    color: string
  ) {
    try {
      const res = await updateCourseColorInGas(
        webAppUrl,
        sessionToken,
        courseName,
        rowIndex,
        color
      );
      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          courseColors: {
            ...(prev.settings.courseColors || {}),
            [courseName.replace(/\s+/g, ' ').trim().toLowerCase()]: color,
          },
          courses: prev.settings.courses.map((c) =>
            c.name.toLowerCase() === courseName.toLowerCase()
              ? { ...c, color, rowIndex: res.rowIndex ?? c.rowIndex }
              : c
          ),
        },
      }));
      notify('success', `Saved color for "${courseName}" to Settings sheet.`);
    } catch (err) {
      notify(
        'error',
        err instanceof Error
          ? `Color saved locally, but Sheet sync failed: ${err.message}`
          : 'Color saved locally, but could not sync to Google Sheet.'
      );
    }
  }

  const isReadOnlyUser = userRole === 'User';

  const visibleNavItems = useMemo(() => {
    if (userRole === 'User') {
      return NAV_ITEMS.filter((i) => USER_ALLOWED_SECTIONS.includes(i.id));
    }
    return NAV_ITEMS;
  }, [userRole]);

  // Keep User role strictly inside allowed read-only sections
  useEffect(() => {
    if (
      sessionToken &&
      userRole === 'User' &&
      !USER_ALLOWED_SECTIONS.includes(section)
    ) {
      setSection('calendar');
    }
  }, [sessionToken, userRole, section]);

  const currentNav = visibleNavItems.find((i) => i.id === section);
  const currentNavLabel = currentNav
    ? t(currentNav.labelKey, currentNav.fallback)
    : t('nav.dashboard');

  const workspaceNotifications = useMemo<AppNotificationItem[]>(() => {
    if (!sessionToken || userRole === 'Student' || userRole === 'Teacher') return [];
    const items: AppNotificationItem[] = [];
    const today = new Date().toISOString().slice(0, 10);
    const soon = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    // Active notices (Admin sees all; User sees campus/general notices)
    const activeNotices = (data.notices || []).filter((n) => {
      const st = String(n.Status || 'Active').toLowerCase();
      return st === 'active' || st === '';
    });
    activeNotices
      .slice()
      .reverse()
      .slice(0, 4)
      .forEach((n) => {
        const pr = String(n.Priority || 'Normal').toLowerCase();
        items.push({
          id: `ws-notice-${n.rowIndex}-${n.Date}-${n.Title}`,
          kind: 'notice',
          priority: pr === 'urgent' ? 'urgent' : pr === 'important' ? 'important' : 'normal',
          title: n.Title || 'Notice',
          message: n.Message || '',
          date: n.Date,
          tag: n.Audience || n.Priority || 'Notice',
          onSelect: isReadOnlyUser ? undefined : () => setSection('portal'),
        });
      });

    if (!isReadOnlyUser) {
      // Latest student chat messages
      const studentMsgs = (data.messages || []).filter(
        (m) => String(m['Sender Role'] || '').toLowerCase() === 'student'
      );
      if (studentMsgs.length > 0) {
        const latest = studentMsgs[studentMsgs.length - 1];
        items.push({
          id: `ws-chat-${latest.rowIndex}-${latest.Timestamp}`,
          kind: 'chat',
          priority: 'important',
          title: `Student chat: ${latest['Student Name'] || 'Student'}`,
          message: String(latest.Message || ''),
          date: String(latest.Timestamp || '').slice(0, 10),
          tag: 'Chat Inbox',
          onSelect: () => setSection('portal'),
        });
      }

      // Pending fee invoices summary
      const dueInvoices = invoiceGroups.filter((g) => g.totalDue > 0);
      if (dueInvoices.length > 0) {
        const totalDue = dueInvoices.reduce((s, g) => s + g.totalDue, 0);
        items.push({
          id: `ws-due-${dueInvoices.length}-${Math.round(totalDue)}`,
          kind: 'fee',
          priority: 'important',
          title: `${dueInvoices.length} invoice${dueInvoices.length === 1 ? '' : 's'} with due balance`,
          message: `Total pending fees across students: ৳${Math.round(totalDue).toLocaleString('en-IN')}.`,
          tag: 'Fee Receipts',
          onSelect: () => setSection('fees'),
        });
      }

      // Recent quiz submissions
      const pendingShort = (data.quizResults || []).filter((r) =>
        String(r.Status || '').toLowerCase().includes('pending')
      );
      if (pendingShort.length > 0) {
        items.push({
          id: `ws-quiz-pending-${pendingShort.length}`,
          kind: 'quiz',
          priority: 'important',
          title: `${pendingShort.length} quiz review${pendingShort.length === 1 ? '' : 's'} pending`,
          message: 'Short-answer quiz responses are waiting for Admin grading.',
          tag: 'Quizzes',
          onSelect: () => setSection('portal'),
        });
      }

      // Pending / overdue tasks reminder
      const openTasks = (data.tasks || []).filter((tk) => {
        const s = String(tk.Status || '').trim().toLowerCase();
        return s !== 'completed' && s !== 'done';
      });
      const overdueTasks = openTasks.filter((tk) => {
        const due = String(tk['Due Date'] || '').trim().slice(0, 10);
        return Boolean(due && due < today);
      });
      if (overdueTasks.length > 0) {
        items.push({
          id: `ws-tasks-overdue-${overdueTasks.length}-${today}`,
          kind: 'task',
          priority: 'urgent',
          title: `${overdueTasks.length} overdue task${overdueTasks.length === 1 ? '' : 's'}`,
          message: overdueTasks
            .slice(0, 2)
            .map((tk) => tk.Title)
            .join(', '),
          tag: 'Tasks',
          onSelect: () => setSection('tasks'),
        });
      } else if (openTasks.length > 0) {
        items.push({
          id: `ws-tasks-open-${openTasks.length}-${today}`,
          kind: 'task',
          priority: 'normal',
          title: `${openTasks.length} pending task${openTasks.length === 1 ? '' : 's'}`,
          message: openTasks
            .slice(0, 2)
            .map((tk) => tk.Title)
            .join(', '),
          tag: 'Tasks',
          onSelect: () => setSection('tasks'),
        });
      }
    }

    // Courses ending within 7 days (Admin & User both have access to Students/Calendar)
    const endingSoon = (data.students || []).filter((st) => {
      const end = String(st['Course Ending Date'] || '').slice(0, 10);
      return end && end >= today && end <= soon;
    });
    if (endingSoon.length > 0) {
      items.push({
        id: `ws-ending-${endingSoon.length}-${today}`,
        kind: 'schedule',
        priority: 'normal',
        title: `${endingSoon.length} student course${endingSoon.length === 1 ? '' : 's'} ending soon`,
        message: endingSoon
          .slice(0, 2)
          .map((st) => `${st['Student Name']} (${String(st['Course Ending Date']).slice(0, 10)})`)
          .join(', '),
        tag: 'Ending Soon',
        onSelect: () => setSection('students'),
      });
    }

    return items;
  }, [
    sessionToken,
    userRole,
    isReadOnlyUser,
    data.notices,
    data.messages,
    data.quizResults,
    data.students,
    data.tasks,
    invoiceGroups,
  ]);

  // Public Setup Guide View before login
  if (!sessionToken && showPublicSetup) {
    return (
      <div className="min-h-screen bg-[#F4F7FC] dark:bg-[#0B1120]">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={BRAND_LOGO_URL}
              alt="Computer Training Land"
              className="w-8 h-8 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
            <span className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
              {t('brandName')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowPublicSetup(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shrink-0"
            >
              Back to Login
            </button>
          </div>
        </header>
        <main className="max-w-6xl mx-auto p-6 sm:p-8">
          <SetupGuideView
            webAppUrl={webAppUrl}
            isAuthenticated={false}
            onOpenConnection={() => setConnectionModalOpen(true)}
            onNotify={notify}
          />
        </main>
        <ConnectionModal
          open={connectionModalOpen}
          initialUrl={webAppUrl}
          canDismiss={!!webAppUrl}
          onSave={handleSaveConnection}
          onClose={() => setConnectionModalOpen(false)}
          onOpenSetupGuide={() => setConnectionModalOpen(false)}
        />
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((toast) => toast.id !== id))}
        />
      </div>
    );
  }

  // Unauthenticated Homepage / Landing Page & Login View
  if (!sessionToken) {
    if (!showLogin) {
      return (
        <>
          <LandingPageView
            config={landingConfig}
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((d) => !d)}
            onOpenLogin={() => setShowLogin(true)}
            webAppUrl={webAppUrl}
          />
          <ConnectionModal
            open={connectionModalOpen}
            initialUrl={webAppUrl}
            canDismiss={!!webAppUrl}
            onSave={handleSaveConnection}
            onClose={() => setConnectionModalOpen(false)}
            onOpenSetupGuide={() => {
              setConnectionModalOpen(false);
              setShowPublicSetup(true);
            }}
          />
          <ToastStack
            toasts={toasts}
            onDismiss={(id) => setToasts((p) => p.filter((toast) => toast.id !== id))}
          />
        </>
      );
    }

    return (
      <>
        <LoginView
          webAppUrl={webAppUrl}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onOpenConnection={() => setConnectionModalOpen(true)}
          onOpenSetupGuide={() => setShowPublicSetup(true)}
          onLoginSuccess={handleLoginSuccess}
          onBackHome={() => setShowLogin(false)}
        />
        <ConnectionModal
          open={connectionModalOpen}
          initialUrl={webAppUrl}
          canDismiss={!!webAppUrl}
          onSave={handleSaveConnection}
          onClose={() => setConnectionModalOpen(false)}
          onOpenSetupGuide={() => {
            setConnectionModalOpen(false);
            setShowPublicSetup(true);
          }}
        />
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((toast) => toast.id !== id))}
        />
      </>
    );
  }

  // Dedicated Student Portal Shell
  if (sessionToken && userRole === 'Student') {
    return (
      <>
        <StudentPortalView
          webAppUrl={webAppUrl}
          sessionToken={sessionToken}
          portalData={portalData}
          loading={loadingPortal}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onRefresh={() => refreshPortalData()}
          onLogout={handleLogout}
          onNotify={notify}
        />
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((toast) => toast.id !== id))}
        />
      </>
    );
  }

  // Dedicated Teacher Portal Shell
  if (sessionToken && userRole === 'Teacher') {
    return (
      <>
        <TeacherPortalView
          username={username}
          data={teacherPortalData}
          loading={loadingTeacherPortal}
          webAppUrl={webAppUrl}
          sessionToken={sessionToken}
          onNotify={notify}
          onRefresh={() => refreshTeacherPortalData()}
          onLogout={handleLogout}
        />
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((toast) => toast.id !== id))}
        />
      </>
    );
  }

  // Authenticated Workspace Shell — Matching Uploaded Sky-Blue Dashboard Mockup
  return (
    <div className="min-h-screen flex bg-[#F4F7FC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      <OfflineIndicator />

      {/* Desktop Sky-Blue Gradient Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 sidebar-sky dark:bg-none dark:bg-slate-900 dark:border-r dark:border-slate-800 text-white sticky top-0 h-screen no-print z-30">
        {/* Brand Header with Uploaded Logo */}
        <div className="px-5 pt-5 pb-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white p-1 shadow-md flex items-center justify-center shrink-0">
            <img
              src={BRAND_LOGO_URL}
              alt="Computer Training Land"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold leading-tight text-white truncate">
              {t('brandName')}
            </p>
            <p className="text-[10px] text-white/75 truncate">
              {t('brandSub')}
            </p>
          </div>
        </div>

        {/* Circular Profile Avatar Block (matching dashboard mockup) */}
        <div className="px-5 py-4 flex flex-col items-center text-center border-b border-white/15">
          <div className="w-16 h-16 rounded-full bg-white p-1 shadow-lg ring-4 ring-white/25 overflow-hidden flex items-center justify-center">
            <img
              src={BRAND_LOGO_URL}
              alt={username}
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <p className="mt-2.5 text-sm font-semibold text-white truncate max-w-full">
            {username}
          </p>
          <p className="mt-0.5 text-[11px] text-white/80 font-medium">
            {isReadOnlyUser ? 'User · View Only' : 'Admin · Full Control'}
          </p>
        </div>

        {/* Navigation Links with Protruding White Active Pill */}
        <nav className="flex-1 overflow-y-auto pl-3 pr-3 py-3 space-y-0.5">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const openTaskCount = (data.tasks || []).filter((tk) => {
              const s = String(tk.Status || '').trim().toLowerCase();
              return s !== 'completed' && s !== 'done';
            }).length;
            const badge =
              item.id === 'students' && data.students.length > 0
                ? data.students.length
                : item.id === 'tasks' && openTaskCount > 0
                ? openTaskCount
                : item.id === 'govtreg' && data.govtreg.length > 0
                ? data.govtreg.length
                : item.id === 'portal' && data.notices.length > 0
                ? data.notices.length
                : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] font-medium transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#F4F7FC] dark:bg-[#0B1120] text-[#1D6CE0] dark:text-blue-400 font-semibold rounded-l-full -mr-3 pr-6 shadow-sm'
                    : 'rounded-xl text-white/90 hover:bg-white/15 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t(item.labelKey, item.fallback)}</span>
                </span>
                {badge !== null && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                      active
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'bg-white/25 text-white'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="p-3 border-t border-white/15 space-y-1.5">
          <PWAInstallButton variant="sidebar" />
          {!isReadOnlyUser && (
            <button
              type="button"
              onClick={() => setConnectionModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/85 hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('webAppUrl')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-white/95 hover:bg-red-500/30 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{t('signOut')}</span>
          </button>
          <p className="pt-1 text-center text-[10px] text-white/60 leading-tight px-2">
            {t('copyright')}
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full sidebar-sky dark:bg-none dark:bg-slate-900 text-white flex flex-col shadow-2xl">
            <div className="px-4 py-4 flex items-center justify-between border-b border-white/15">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white p-0.5 shrink-0">
                  <img
                    src={BRAND_LOGO_URL}
                    alt="Computer Training Land"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="font-display text-sm font-bold truncate">
                  {t('brandName')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-white text-[#1D6CE0] font-semibold shadow-sm'
                        : 'text-white/90 hover:bg-white/15'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{t(item.labelKey, item.fallback)}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/15 space-y-1.5">
              <PWAInstallButton variant="sidebar" />
              <div className="px-1">
                <LanguageToggle variant="sidebar" />
              </div>
              {!isReadOnlyUser && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setConnectionModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-white/85 hover:bg-white/15"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  {t('webAppUrl')}
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-white hover:bg-red-500/30"
              >
                <LogOut className="w-3.5 h-3.5" />
                {t('signOut')} ({username})
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden md:inline text-slate-400 dark:text-slate-500 truncate">
                {t('brandName')}
              </span>
              <span className="hidden md:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNavLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <LanguageToggle />
            </div>

            <div className="hidden xl:block">
              <PWAInstallButton variant="header" />
            </div>

            <button
              type="button"
              onClick={() => refreshData()}
              disabled={loadingData}
              aria-label="Refresh from Google Sheet"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">{t('sync')}</span>
            </button>

            <NotificationBell
              panelKey={`workspace_${userRole.toLowerCase()}_${username || 'user'}`}
              items={workspaceNotifications}
              label={isReadOnlyUser ? 'Panel Notifications' : 'Admin Notifications'}
            />

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isReadOnlyUser ? (
              <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                View Only
              </span>
            ) : (
              <button
                type="button"
                onClick={() => openNewTx('Income')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('addEntry')}</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {loadingData && !data.fetchedAt ? (
            <div className="flex flex-col items-center justify-center py-24 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-3" />
              <p>Loading records from your Google Sheet…</p>
            </div>
          ) : (
            <>
              {isReadOnlyUser && workspaceNotifications.length > 0 && (
                <div className="mb-5">
                  <DashboardNotificationStrip
                    panelTitle="User Panel Notifications"
                    items={workspaceNotifications}
                    maxItems={3}
                  />
                </div>
              )}
              {section === 'dashboard' && !isReadOnlyUser && (
                <DashboardView
                  data={data}
                  transactions={transactions}
                  notifications={workspaceNotifications}
                  onNewTransaction={openNewTx}
                  onEditTransaction={openEditTx}
                  onDeleteTransaction={promptDeleteTx}
                  onNavigate={setSection}
                />
              )}
              {section === 'transactions' && !isReadOnlyUser && (
                <TransactionsView
                  transactions={transactions}
                  onNewTransaction={openNewTx}
                  onEditTransaction={openEditTx}
                  onDeleteTransaction={promptDeleteTx}
                />
              )}
              {section === 'fees' && !isReadOnlyUser && (
                <FeesView
                  students={data.students}
                  transactions={transactions}
                  invoiceGroups={invoiceGroups}
                  onNewTransaction={openNewTx}
                  onCollectInvoiceRef={openCollectInvoiceRef}
                  onEditTransaction={openEditTx}
                  onDeleteTransaction={promptDeleteTx}
                />
              )}
              {section === 'calendar' && (
                <CalendarTimelineView
                  students={data.students}
                  teachers={data.teachers}
                  courses={data.settings.courses}
                  sheetCourseColors={data.settings.courseColors}
                  initialDateISO={calendarFocusDate}
                  readOnly={isReadOnlyUser}
                  onSaveCourseColor={isReadOnlyUser ? undefined : handleSaveCourseColor}
                  onSaveBatchSchedule={
                    isReadOnlyUser ? undefined : handleSaveStudentBatchSchedule
                  }
                  onOpenStudents={() => setSection('students')}
                  onOpenStudentsWithSlot={
                    isReadOnlyUser
                      ? undefined
                      : (slot) => {
                          setStudentPrefillSlot(slot);
                          setSection('students');
                        }
                  }
                />
              )}
              {section === 'tasks' && !isReadOnlyUser && (
                <TasksView
                  tasks={data.tasks || []}
                  currentUser={username}
                  onSaveRecord={handleSaveGenericRecord}
                  onDeleteRecord={promptDeleteGeneric}
                />
              )}
              {section === 'students' && (
                <StudentsView
                  students={data.students}
                  courses={data.settings.courses}
                  invoices={data.invoices}
                  sheetCourseColors={data.settings.courseColors}
                  prefillSlot={studentPrefillSlot}
                  readOnly={isReadOnlyUser}
                  onClearPrefillSlot={() => setStudentPrefillSlot(null)}
                  onOpenCalendar={(isoDate) => {
                    setCalendarFocusDate(isoDate);
                    setSection('calendar');
                  }}
                  onSaveStudent={handleSaveStudent}
                  onDeleteStudent={promptDeleteStudent}
                  onSetPortalControls={isReadOnlyUser ? undefined : handleSetStudentPortalControls}
                  onSetCertificateTaken={
                    isReadOnlyUser ? undefined : handleSetStudentCertificateTaken
                  }
                />
              )}
              {section === 'govtreg' && !isReadOnlyUser && (
                <GovtRegView
                  records={data.govtreg}
                  courses={data.settings.courses}
                  students={data.students}
                  onSaveRecord={handleSaveGenericRecord}
                  onDeleteRecord={promptDeleteGeneric}
                  onSyncSheetColumns={async () => {
                    try {
                      await runSetupSheetsInGas(webAppUrl, sessionToken);
                      await refreshData();
                      notify(
                        'success',
                        'Govtreg & Student Info tabs and all required columns verified/created in Google Sheets.'
                      );
                    } catch (err) {
                      notify(
                        'error',
                        err instanceof Error
                          ? err.message
                          : 'Could not verify Govtreg columns. Make sure the latest Code.gs is deployed.'
                      );
                    }
                  }}
                />
              )}
              {section === 'teachers' && (
                <TeachersView
                  teachers={data.teachers}
                  payroll={data.teacherPayroll}
                  attendance={data.teacherAttendance || []}
                  courses={data.settings.courses}
                  readOnly={isReadOnlyUser}
                  onSaveRecord={handleSaveGenericRecord}
                  onDeleteRecord={promptDeleteGeneric}
                  onSaveTeacherAttendance={
                    isReadOnlyUser ? undefined : handleSaveTeacherAttendance
                  }
                  onSetTeacherPortalControls={
                    isReadOnlyUser ? undefined : handleSetTeacherPortalControls
                  }
                />
              )}
              {section === 'crm' && !isReadOnlyUser && (
                <CrmView
                  customers={data.crmCustomers}
                  onSaveRecord={handleSaveGenericRecord}
                  onDeleteRecord={promptDeleteGeneric}
                />
              )}
              {section === 'vendors' && !isReadOnlyUser && (
                <VendorsView
                  vendors={data.vendors}
                  bills={data.vendorBills}
                  onSaveRecord={handleSaveGenericRecord}
                  onDeleteRecord={promptDeleteGeneric}
                />
              )}
              {section === 'courses' && !isReadOnlyUser && (
                <CoursesView
                  settings={data.settings}
                  students={data.students}
                  invoices={data.invoices}
                  onAddSetting={handleAddSetting}
                  onUpdateSetting={handleUpdateSetting}
                  onDeleteSetting={promptDeleteSetting}
                />
              )}
              {section === 'attendance' && !isReadOnlyUser && (
                <AttendanceView
                  students={data.students}
                  courses={data.settings.courses}
                  attendance={data.attendance}
                  onSaveAttendance={handleSaveAttendance}
                />
              )}
              {section === 'portal' && !isReadOnlyUser && (
                <PortalAdminView
                  notices={data.notices}
                  quizzes={data.quizzes}
                  quizResults={data.quizResults}
                  classroomNotes={data.classroomNotes}
                  messages={data.messages}
                  groupMessages={data.groupMessages || []}
                  promoPosts={data.promoPosts || []}
                  groupChatEnabled={Boolean(data.groupChatEnabled)}
                  students={data.students}
                  courses={data.settings.courses}
                  currentUser={username}
                  onSaveRecord={handleSaveGenericRecord}
                  onDeleteRecord={promptDeleteGeneric}
                  onRefresh={() => refreshData()}
                  onSendAdminMessage={async (payload) => {
                    try {
                      await sendAdminMessageToGas(webAppUrl, sessionToken, payload);
                      notify('success', `Reply sent to ${payload.studentName}.`);
                      await refreshData();
                    } catch (err) {
                      notify(
                        'error',
                        err instanceof Error ? err.message : 'Failed to send reply.'
                      );
                      throw err;
                    }
                  }}
                  onSendGroupMessage={async (message) => {
                    try {
                      await sendGroupMessageToGas(webAppUrl, sessionToken, message);
                      notify('success', 'Group announcement posted.');
                      await refreshData();
                    } catch (err) {
                      notify(
                        'error',
                        err instanceof Error ? err.message : 'Failed to post group message.'
                      );
                      throw err;
                    }
                  }}
                  onSetGroupChatEnabled={async (enabled) => {
                    try {
                      await setGroupChatSettingsInGas(webAppUrl, sessionToken, enabled);
                      notify(
                        'success',
                        enabled ? 'Student Group Chat enabled.' : 'Student Group Chat paused.'
                      );
                      await refreshData();
                    } catch (err) {
                      notify(
                        'error',
                        err instanceof Error ? err.message : 'Failed to update Group Chat setting.'
                      );
                      throw err;
                    }
                  }}
                  onSetStudentGroupChatLock={async (studentRowIndex, locked) => {
                    await handleSetStudentPortalControls({
                      studentRowIndex,
                      groupChatLocked: locked,
                    });
                  }}
                />
              )}
              {section === 'homepage' && !isReadOnlyUser && (
                <LandingPageEditorView
                  config={landingConfig}
                  sheetCourses={data.settings.courses}
                  darkMode={darkMode}
                  webAppUrl={webAppUrl}
                  onSaveConfig={handleSaveLandingConfig}
                  onResetConfig={handleResetLandingConfig}
                  onNotify={notify}
                />
              )}
              {section === 'reports' && !isReadOnlyUser && (
                <ReportsView
                  data={data}
                  transactions={transactions}
                  invoiceGroups={invoiceGroups}
                />
              )}
              {section === 'setup' && !isReadOnlyUser && (
                <SetupGuideView
                  webAppUrl={webAppUrl}
                  sessionToken={sessionToken}
                  isAuthenticated={true}
                  onOpenConnection={() => setConnectionModalOpen(true)}
                  onRunSetupSheets={async () => {
                    await runSetupSheetsInGas(webAppUrl, sessionToken);
                    await refreshData();
                  }}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <TransactionFormModal
        open={txModalOpen}
        defaultType={txDefaultType}
        preselectedInvoiceRef={preselectedInvoiceRef}
        editingTx={editingTx}
        settings={data.settings}
        students={data.students}
        invoiceGroups={invoiceGroups}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
          setPreselectedInvoiceRef('');
        }}
        onSubmitSingle={handleSubmitTransaction}
        onSubmitBatch={handleSubmitBatch}
      />

      <ConnectionModal
        open={connectionModalOpen}
        initialUrl={webAppUrl}
        canDismiss={!!webAppUrl}
        onSave={handleSaveConnection}
        onClose={() => setConnectionModalOpen(false)}
        onOpenSetupGuide={() => {
          setConnectionModalOpen(false);
          setSection('setup');
        }}
      />

      <ConfirmDialog
        open={!!pendingDelete}
        title={pendingDelete?.title || ''}
        message={pendingDelete?.message || ''}
        busy={deleting}
        errorMessage={deleteError}
        requirePassword={true}
        onCancel={() => {
          setPendingDelete(null);
          setDeleteError('');
        }}
        onConfirm={confirmDelete}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((toast) => toast.id !== id))}
      />
    </div>
  );
}
