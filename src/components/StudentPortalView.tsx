import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  LayoutDashboard,
  Wallet,
  FileText,
  ClipboardCheck,
  BookOpen,
  CreditCard,
  Award,
  HelpCircle,
  PhoneCall,
  Bell,
  LogOut,
  RefreshCw,
  Sun,
  Moon,
  Menu,
  X,
  User,
  Lock,
  Printer,
  CheckCircle2,
  XCircle,
  Megaphone,
  Clock,
  CalendarDays,
  Loader2,
  MessageCircle,
  MapPin,
  Trophy,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Send,
  Pin,
  Paperclip,
  ExternalLink,
  Copy,
  Check,
  GraduationCap,
  ShieldCheck,
  FileSpreadsheet,
  Sparkles,
  Users,
  VolumeX,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  FileDown,
} from 'lucide-react';
import type {
  ChatMessageRecord,
  GroupMessageRecord,
  PromoPostRecord,
  QuizAttemptResponse,
  StudentPortalData,
  StudentPortalQuiz,
} from '../types';
import {
  eventRunsOnDate,
  formatBDT,
  formatBatchTimeRange,
  formatReadableDate,
  normalizeDateISO,
  todayISO,
  toNumber,
} from '../utils/format';
import {
  BRAND_LOGO_URL,
  RECEIPT_ADDRESS_BN,
  RECEIPT_CONTACT_BN,
  RECEIPT_WATERMARK_LOGO_URL,
} from '../utils/image';
import {
  fetchGroupMessagesFromGas,
  fetchStudentMessagesFromGas,
  sendGroupMessageToGas,
  sendStudentMessageToGas,
  submitQuizAttemptToGas,
} from '../services/gasApi';
import { encodeStudentQrPayload } from './AttendanceQrPanels';
import { SingleCourseCertificateCard } from './CertificatePanel';
import { StudentIdBackCard, StudentIdFrontCard } from './StudentIdCardPanel';
import {
  AuthorizedSignatureBlock,
  ExportJpgButton,
  ExportPdfButton,
  ReceiptCustomNote,
  ReceiptFooterAddress,
  ReceiptWatermark,
} from './ReceiptChrome';
import { getEffectiveCertificateCourses } from '../utils/certificates';
import { exportElementsToPdf } from '../utils/pdf';
import { EmptyState } from './ui';
import {
  DashboardNotificationStrip,
  NotificationBell,
  type AppNotificationItem,
} from './NotificationCenter';

type PortalTab =
  | 'home'
  | 'calendar'
  | 'classroom'
  | 'chat'
  | 'groupchat'
  | 'payments'
  | 'receipt'
  | 'attendance'
  | 'course'
  | 'govt'
  | 'idcard'
  | 'certificate'
  | 'quizzes'
  | 'notices'
  | 'contact';

const BASE_PORTAL_NAV: Array<{
  id: PortalTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'calendar', label: 'My Calendar', icon: CalendarDays },
  { id: 'classroom', label: 'Classroom', icon: GraduationCap },
  { id: 'chat', label: 'Direct Chat', icon: MessageSquare },
  { id: 'groupchat', label: 'Group Chat', icon: Users },
  { id: 'notices', label: 'Notices', icon: Bell },
  { id: 'payments', label: 'Payments', icon: Wallet },
  { id: 'receipt', label: 'My Receipt', icon: FileText },
  { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  { id: 'course', label: 'Course Activity', icon: BookOpen },
  { id: 'govt', label: 'Govt MS Office', icon: FileSpreadsheet },
  { id: 'idcard', label: 'ID Card & QR', icon: CreditCard },
  { id: 'certificate', label: 'Certificate', icon: Award },
  { id: 'quizzes', label: 'Quiz & Results', icon: HelpCircle },
  { id: 'contact', label: 'Contact CTL', icon: PhoneCall },
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function addDaysISO(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + delta);
  return toISODate(dt);
}

function startOfWeekSunISO(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - dt.getDay());
  return toISODate(dt);
}

function isSafeHttpUrl(url: string): boolean {
  const trimmed = String(url || '').trim();
  return /^https?:\/\//i.test(trimmed);
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = String(url || '').trim();
  return /^https?:\/\//i.test(trimmed) || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(trimmed);
}

function safeSlug(s: string): string {
  return (
    String(s || 'student')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'student'
  );
}

function calcCourseProgress(startISO: string, endISO: string): {
  pct: number;
  label: string;
  daysLeft: number | null;
} {
  const s = normalizeDateISO(startISO);
  const e = normalizeDateISO(endISO);
  if (!s || !e) return { pct: 0, label: 'Schedule not set', daysLeft: null };
  const sMs = new Date(`${s}T00:00:00`).getTime();
  const eMs = new Date(`${e}T00:00:00`).getTime();
  const nowMs = new Date(`${todayISO()}T00:00:00`).getTime();
  if (eMs <= sMs) return { pct: 100, label: 'Completed', daysLeft: 0 };
  if (nowMs <= sMs) {
    const wait = Math.ceil((sMs - nowMs) / 86400000);
    return { pct: 0, label: `Starts in ${wait} day${wait === 1 ? '' : 's'}`, daysLeft: Math.ceil((eMs - nowMs) / 86400000) };
  }
  if (nowMs >= eMs) {
    return { pct: 100, label: 'Course period completed', daysLeft: 0 };
  }
  const pct = Math.round(((nowMs - sMs) / (eMs - sMs)) * 100);
  const daysLeft = Math.ceil((eMs - nowMs) / 86400000);
  return { pct, label: `${pct}% completed · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`, daysLeft };
}

export function StudentPortalView({
  portalData,
  loading,
  webAppUrl,
  sessionToken,
  darkMode,
  onToggleTheme,
  onRefresh,
  onLogout,
  onNotify,
}: {
  portalData: StudentPortalData | null;
  loading: boolean;
  webAppUrl: string;
  sessionToken: string;
  darkMode: boolean;
  onToggleTheme: () => void;
  onRefresh: () => Promise<void>;
  onLogout: () => Promise<void>;
  onNotify: (kind: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [tab, setTab] = useState<PortalTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [qrUrl, setQrUrl] = useState('');

  // Quiz state
  const [activeQuiz, setActiveQuiz] = useState<StudentPortalQuiz | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number | string>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [lastQuizResult, setLastQuizResult] = useState<QuizAttemptResponse | null>(null);

  // Student-only calendar state
  const [calView, setCalView] = useState<'day' | 'week' | 'month'>('month');
  const [calAnchor, setCalAnchor] = useState<string>(todayISO());

  // Classroom notes state
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [copiedNoteId, setCopiedNoteId] = useState<string | number | null>(null);

  // Completion celebration animation state
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationPlayed, setCelebrationPlayed] = useState(false);

  // Direct Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessageRecord[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [refreshingChat, setRefreshingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Admin-controlled Student Group Chat state
  const [groupMessages, setGroupMessages] = useState<GroupMessageRecord[]>([]);
  const [groupEnabled, setGroupEnabled] = useState(false);
  const [groupLocked, setGroupLocked] = useState(false);
  const [groupDraft, setGroupDraft] = useState('');
  const [sendingGroup, setSendingGroup] = useState(false);
  const [refreshingGroup, setRefreshingGroup] = useState(false);
  const groupEndRef = useRef<HTMLDivElement>(null);

  // Promo Ads & Registration Card UI state
  const [promoSlideIdx, setPromoSlideIdx] = useState(0);
  const [promoBrokenMap, setPromoBrokenMap] = useState<Record<string, boolean>>({});
  const [showFullRegInfo, setShowFullRegInfo] = useState(false);

  const receiptRef = useRef<HTMLElement>(null);
  const certRef = useRef<HTMLElement>(null);
  const multiCertRefs = useRef<Array<HTMLElement | null>>([]);
  const [certViewSelection, setCertViewSelection] = useState<string>('all');
  const [exportingAllCerts, setExportingAllCerts] = useState(false);
  const govtCardRef = useRef<HTMLElement>(null);
  const idPairRef = useRef<HTMLDivElement>(null);
  const idFrontRef = useRef<HTMLDivElement>(null);
  const idBackRef = useRef<HTMLDivElement>(null);

  const student = portalData?.student;

  useEffect(() => {
    if (!student) return;
    let cancelled = false;
    void QRCode.toDataURL(encodeStudentQrPayload(student), {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [student]);

  const attStats = useMemo(() => {
    const list = portalData?.attendance || [];
    let present = 0;
    let late = 0;
    let absent = 0;
    list.forEach((a) => {
      const s = String(a.Status || '').toLowerCase();
      if (s === 'present') present++;
      else if (s === 'late') late++;
      else if (s === 'absent') absent++;
    });
    const total = present + late + absent;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return { present, late, absent, total, rate };
  }, [portalData?.attendance]);

  const avgQuizPct = useMemo(() => {
    const list = portalData?.quizResults || [];
    if (list.length === 0) return null;
    const sum = list.reduce((s, r) => s + (Number(r.Percentage) || 0), 0);
    return Math.round(sum / list.length);
  }, [portalData?.quizResults]);

  const courseProgress = useMemo(
    () =>
      calcCourseProgress(
        String(student?.['Course Starting Date'] || ''),
        String(student?.['Course Ending Date'] || '')
      ),
    [student]
  );

  useEffect(() => {
    setChatMessages(portalData?.messages || []);
  }, [portalData?.messages]);

  useEffect(() => {
    if (tab !== 'chat' || !webAppUrl || !sessionToken) return;
    const id = window.setInterval(() => {
      void fetchStudentMessagesFromGas(webAppUrl, sessionToken)
        .then((res) => {
          if (Array.isArray(res.messages)) setChatMessages(res.messages);
        })
        .catch(() => undefined);
    }, 20000);
    return () => window.clearInterval(id);
  }, [tab, webAppUrl, sessionToken]);

  useEffect(() => {
    if (tab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [tab, chatMessages.length]);

  useEffect(() => {
    const gc = portalData?.groupChat;
    if (gc) {
      setGroupEnabled(Boolean(gc.enabled));
      setGroupLocked(Boolean(gc.locked || portalData?.portalAccess?.groupChatLocked));
      setGroupMessages(Array.isArray(gc.messages) ? gc.messages : []);
    } else {
      setGroupEnabled(false);
      setGroupLocked(Boolean(portalData?.portalAccess?.groupChatLocked));
      setGroupMessages([]);
    }
  }, [portalData?.groupChat, portalData?.portalAccess?.groupChatLocked]);

  useEffect(() => {
    if (tab !== 'groupchat' || !webAppUrl || !sessionToken) return;
    const id = window.setInterval(() => {
      void fetchGroupMessagesFromGas(webAppUrl, sessionToken)
        .then((res) => {
          setGroupEnabled(Boolean(res.enabled));
          if (typeof res.locked === 'boolean') setGroupLocked(res.locked);
          if (Array.isArray(res.messages)) setGroupMessages(res.messages);
        })
        .catch(() => undefined);
    }, 15000);
    return () => window.clearInterval(id);
  }, [tab, webAppUrl, sessionToken]);

  useEffect(() => {
    if (tab === 'groupchat') {
      groupEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [tab, groupMessages.length]);

  const studentEvent = useMemo(() => {
    if (!student) return null;
    const start = normalizeDateISO(student['Course Starting Date']);
    if (!start) return null;
    const end = normalizeDateISO(student['Course Ending Date']) || start;
    return {
      startDate: start,
      endDate: end >= start ? end : start,
      batchDays: String(student['Batch Days'] || ''),
    };
  }, [student]);

  const calWeekDates = useMemo(() => {
    const start = startOfWeekSunISO(calAnchor);
    return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  }, [calAnchor]);

  const calMonthCells = useMemo(() => {
    const [y, m] = calAnchor.split('-').map(Number);
    const first = new Date(y, (m || 1) - 1, 1);
    const startDow = first.getDay();
    const daysInMonth = new Date(y, m || 1, 0).getDate();
    const cells: Array<{ iso: string; inMonth: boolean; dayNum: number }> = [];
    for (let i = 0; i < startDow; i++) {
      const dt = new Date(y, (m || 1) - 1, 1 - (startDow - i));
      cells.push({ iso: toISODate(dt), inMonth: false, dayNum: dt.getDate() });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(y, (m || 1) - 1, d);
      cells.push({ iso: toISODate(dt), inMonth: true, dayNum: d });
    }
    while (cells.length % 7 !== 0) {
      const nextIso = addDaysISO(cells[cells.length - 1].iso, 1);
      cells.push({ iso: nextIso, inMonth: false, dayNum: Number(nextIso.slice(8, 10)) });
    }
    return cells;
  }, [calAnchor]);

  const classroomNotes = useMemo(() => {
    const list = (portalData?.notes || []).slice();
    list.sort((a, b) => {
      const ap = String(a.Pinned || '').toLowerCase() === 'yes' ? 1 : 0;
      const bp = String(b.Pinned || '').toLowerCase() === 'yes' ? 1 : 0;
      if (ap !== bp) return bp - ap;
      return String(b.Date || b.Timestamp || '').localeCompare(
        String(a.Date || a.Timestamp || '')
      );
    });
    return list;
  }, [portalData?.notes]);

  const noteTopics = useMemo(() => {
    const s = new Set<string>();
    classroomNotes.forEach((n) => {
      const t = String(n.Topic || '').trim();
      if (t) s.add(t);
    });
    return Array.from(s).sort();
  }, [classroomNotes]);

  const visibleNotes = useMemo(() => {
    if (topicFilter === 'ALL') return classroomNotes;
    return classroomNotes.filter(
      (n) => String(n.Topic || '').trim() === topicFilter
    );
  }, [classroomNotes, topicFilter]);

  function stepCalendar(dir: -1 | 1) {
    if (calView === 'day') setCalAnchor((d) => addDaysISO(d, dir));
    else if (calView === 'week') setCalAnchor((d) => addDaysISO(d, dir * 7));
    else {
      const [y, m] = calAnchor.split('-').map(Number);
      setCalAnchor(toISODate(new Date(y, (m || 1) - 1 + dir, 1)));
    }
  }

  async function handleRefreshChat() {
    setRefreshingChat(true);
    try {
      const res = await fetchStudentMessagesFromGas(webAppUrl, sessionToken);
      setChatMessages(res.messages || []);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to refresh messages.'
      );
    } finally {
      setRefreshingChat(false);
    }
  }

  async function handleSendChat(overrideText?: string) {
    const text = (overrideText ?? chatDraft).trim();
    if (!text) return;
    setSendingChat(true);
    try {
      const res = await sendStudentMessageToGas(webAppUrl, sessionToken, text);
      if (res.message) {
        setChatMessages((prev) => [...prev, res.message]);
      } else {
        await handleRefreshChat();
      }
      setChatDraft('');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to send message.'
      );
    } finally {
      setSendingChat(false);
    }
  }

  async function handleRefreshGroupChat() {
    setRefreshingGroup(true);
    try {
      const res = await fetchGroupMessagesFromGas(webAppUrl, sessionToken);
      setGroupEnabled(Boolean(res.enabled));
      if (typeof res.locked === 'boolean') setGroupLocked(res.locked);
      setGroupMessages(res.messages || []);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to refresh group chat.'
      );
    } finally {
      setRefreshingGroup(false);
    }
  }

  async function handleSendGroupChat() {
    const text = groupDraft.trim();
    if (!text || !groupEnabled || groupLocked) return;
    setSendingGroup(true);
    try {
      const res = await sendGroupMessageToGas(webAppUrl, sessionToken, text);
      if (res.message) {
        setGroupMessages((prev) => [...prev, res.message]);
      } else {
        await handleRefreshGroupChat();
      }
      setGroupDraft('');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to send group message.'
      );
    } finally {
      setSendingGroup(false);
    }
  }

  function handleCopyNote(noteKey: string | number, text: string) {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedNoteId(noteKey);
      window.setTimeout(() => setCopiedNoteId(null), 1600);
    });
  }

  async function handleSubmitQuiz() {
    if (!activeQuiz) return;
    const unanswered = activeQuiz.questions.filter((q) => {
      const ans = quizAnswers[q.id];
      if (q.type === 'short') {
        return typeof ans !== 'string' || !ans.trim();
      }
      return ans === undefined || ans === '';
    }).length;
    if (unanswered > 0) {
      onNotify(
        'error',
        `Please answer all remaining ${unanswered} question(s) before submitting.`
      );
      return;
    }
    setSubmittingQuiz(true);
    try {
      const res = await submitQuizAttemptToGas(
        webAppUrl,
        sessionToken,
        activeQuiz.quizId,
        quizAnswers
      );
      setLastQuizResult(res.result);
      const isPending =
        String(res.result.status).toLowerCase().includes('pending');
      onNotify(
        isPending
          ? 'info'
          : res.result.status === 'Passed'
          ? 'success'
          : 'info',
        isPending
          ? `Quiz submitted! Auto-scored ${res.result.score}/${res.result.total}. Short answer(s) pending review.`
          : `Quiz graded: ${res.result.score}/${res.result.total} (${res.result.percentage}% · ${res.result.grade})`
      );
      await onRefresh();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to submit quiz.'
      );
    } finally {
      setSubmittingQuiz(false);
    }
  }

  const fileSlug = safeSlug(
    `${student?.['Student ID'] || 'STU'}-${student?.['Student Name'] || 'student'}`
  );
  const billing = portalData?.billingSummary || {
    totalBilled: 0,
    totalPaid: 0,
    totalDue: 0,
    isPaidInFull: false,
  };
  const portalAccess = portalData?.portalAccess;
  const studentTypeRaw = String(student?.Type || '').trim().toUpperCase();
  const isGovtStudent = Boolean(
    portalAccess?.isGovtStudent ?? (studentTypeRaw === 'GOVT' || studentTypeRaw === 'GOVERNMENT')
  );
  const receiptLockedByAdmin = Boolean(portalAccess?.receiptLocked);
  const downloadDisabledByAdmin = Boolean(portalAccess?.downloadDisabled);
  const govtInfoLockedByAdmin = Boolean(portalAccess?.govtInfoLocked);
  const showGovtTab = isGovtStudent && !govtInfoLockedByAdmin;

  const certAccess = portalData?.certificateAccess;
  const studentCertFlag = String(student?.['Certificate Locked'] || '').trim().toLowerCase();
  const studentCertExplicitlyUnlocked =
    studentCertFlag === 'no' ||
    studentCertFlag === 'false' ||
    studentCertFlag === '0' ||
    studentCertFlag === 'unlocked';
  const certLockedByAdmin = portalAccess
    ? Boolean(portalAccess.certificateLocked)
    : certAccess
    ? Boolean(certAccess.locked)
    : !studentCertExplicitlyUnlocked;
  const canViewCertificate = !certLockedByAdmin;
  const isCourseCompleted = String(student?.['Student Status'] || '').toLowerCase().includes('complete');
  const certPdfPassword = String(student?.['Mobile Number'] || '').trim();

  const PORTAL_NAV = useMemo(
    () => BASE_PORTAL_NAV.filter((item) => item.id !== 'govt' || showGovtTab),
    [showGovtTab]
  );

  useEffect(() => {
    if (tab === 'govt' && !showGovtTab) {
      setTab('home');
    }
  }, [tab, showGovtTab]);

  // Trigger joyful confetti celebration when a student with a completed course views their unlocked certificate
  useEffect(() => {
    if (tab === 'certificate' && canViewCertificate && isCourseCompleted && !celebrationPlayed) {
      setShowCelebration(true);
      setCelebrationPlayed(true);
      const timer = window.setTimeout(() => setShowCelebration(false), 5500);
      return () => window.clearTimeout(timer);
    }
  }, [tab, canViewCertificate, isCourseCompleted, celebrationPlayed]);

  function triggerReplayCelebration() {
    setShowCelebration(false);
    window.setTimeout(() => {
      setShowCelebration(true);
      window.setTimeout(() => setShowCelebration(false), 5500);
    }, 30);
  }

  const certCourses = useMemo(
    () => (student ? getEffectiveCertificateCourses(student) : []),
    [student]
  );
  const effectiveCertNo =
    certCourses[0]?.certNo ||
    student?.['Certificate No'] ||
    `CTL-${todayISO().slice(0, 4)}-${student?.['Student ID'] || student?.rowIndex || ''}`;
  const hasMultipleCertCourses = certCourses.length > 1;
  const activeCertView = hasMultipleCertCourses ? certViewSelection : '0';
  const activeSingleCertIndex = useMemo(() => {
    const idx = Number(activeCertView);
    if (!Number.isFinite(idx) || idx < 0 || idx >= certCourses.length) return 0;
    return idx;
  }, [activeCertView, certCourses.length]);
  const activeSingleCertEntry = certCourses[activeSingleCertIndex] || certCourses[0];

  async function handleExportAllStudentCertsPdf() {
    const nodes = multiCertRefs.current
      .slice(0, certCourses.length)
      .filter((el): el is HTMLElement => Boolean(el));
    if (nodes.length === 0) return;
    setExportingAllCerts(true);
    try {
      await exportElementsToPdf(
        nodes,
        `Certificates-${fileSlug}-${nodes.length}-courses.pdf`,
        {
          orientation: 'landscape',
          password: certPdfPassword || undefined,
        }
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : 'Failed to export multi-page PDF. Try Print instead.'
      );
    } finally {
      setExportingAllCerts(false);
    }
  }

  const receiptTotals = useMemo(() => {
    const invs = portalData?.invoices || [];
    let totalCoursePrice = 0;
    let totalDiscount = 0;
    let totalNetAmount = 0;
    invs.forEach((inv) => {
      const qty = Math.max(1, toNumber(inv.Quantity) || 1);
      const price = toNumber(inv['Course Price']);
      const discount = toNumber(inv.Discount);
      const amount = toNumber(inv.Amount);
      const gross = price > 0 ? price * qty : amount + discount;
      totalCoursePrice += gross;
      totalDiscount += discount;
      totalNetAmount += amount > 0 ? amount : Math.max(0, gross - discount);
    });
    return {
      totalCoursePrice: totalCoursePrice || billing.totalBilled,
      totalDiscount,
      totalNetAmount: totalNetAmount || billing.totalBilled,
    };
  }, [portalData?.invoices, billing.totalBilled]);

  const notices = portalData?.notices || [];
  const batchRange = formatBatchTimeRange(
    student?.['Batch Start Time'],
    student?.['Batch End Time']
  );
  const govtRecord = portalData?.govtRegRecord || null;

  const studentNotifications = useMemo<AppNotificationItem[]>(() => {
    const items: AppNotificationItem[] = [];
    if (canViewCertificate && isCourseCompleted) {
      items.push({
        id: `cert-ready-${student?.rowIndex || 'stu'}-${effectiveCertNo}`,
        kind: 'certificate',
        priority: 'important',
        title: 'Course Completed — Certificate Ready!',
        message: 'Congratulations! Open your Certificate tab to view and download your password-protected PDF.',
        tag: 'Certificate',
        onSelect: () => setTab('certificate'),
      });
    }
    const staffReplies = (chatMessages.length > 0 ? chatMessages : portalData?.messages || [])
      .filter((m) => {
        const r = String(m['Sender Role'] || '').toLowerCase();
        return r === 'admin' || r === 'teacher';
      });
    if (staffReplies.length > 0) {
      const latest = staffReplies[staffReplies.length - 1];
      const isTeacher = String(latest['Sender Role'] || '').toLowerCase() === 'teacher';
      items.push({
        id: `chat-staff-${latest.rowIndex}-${latest.Timestamp}`,
        kind: 'chat',
        priority: 'important',
        title: isTeacher
          ? `New message from Teacher (${latest['Sender Name'] || 'Instructor'})`
          : 'New message from Computer Training Land',
        message: String(latest.Message || ''),
        date: String(latest.Timestamp || '').slice(0, 10),
        tag: isTeacher ? 'Teacher' : 'Direct Chat',
        onSelect: () => setTab('chat'),
      });
    }
    notices
      .slice()
      .reverse()
      .slice(0, 5)
      .forEach((n) => {
        const pr = String(n.Priority || 'Normal').toLowerCase();
        items.push({
          id: `notice-${n.rowIndex}-${n.Date}-${n.Title}`,
          kind: 'notice',
          priority: pr === 'urgent' ? 'urgent' : pr === 'important' ? 'important' : 'normal',
          title: n.Title || 'Notice',
          message: n.Message || '',
          date: n.Date,
          tag: n.Priority || 'Notice',
          onSelect: () => setTab('notices'),
        });
      });
    if (!billing.isPaidInFull && billing.totalDue > 0) {
      items.push({
        id: `fee-due-${Math.round(billing.totalDue)}`,
        kind: 'fee',
        priority: 'important',
        title: `Fee Balance Due: ${formatBDT(billing.totalDue)}`,
        message: 'View your payment history or check your receipt in the portal.',
        tag: 'Billing',
        onSelect: () => setTab('payments'),
      });
    }
    const attemptedIds = new Set((portalData?.quizResults || []).map((r) => String(r['Quiz ID'] || '')));
    const unattempted = (portalData?.quizzes || []).filter((q) => !attemptedIds.has(String(q.quizId)));
    if (unattempted.length > 0) {
      items.push({
        id: `quiz-avail-${unattempted.map((q) => q.quizId).join(',')}`,
        kind: 'quiz',
        priority: 'normal',
        title: `${unattempted.length} Quiz${unattempted.length === 1 ? '' : 'zes'} Available`,
        message: unattempted.map((q) => q.title).slice(0, 2).join(', '),
        tag: 'Quiz',
        onSelect: () => setTab('quizzes'),
      });
    }
    return items;
  }, [
    canViewCertificate,
    isCourseCompleted,
    student?.rowIndex,
    effectiveCertNo,
    chatMessages,
    portalData?.messages,
    portalData?.quizResults,
    portalData?.quizzes,
    notices,
    billing.isPaidInFull,
    billing.totalDue,
  ]);

  const currentTabLabel = PORTAL_NAV.find((n) => n.id === tab)?.label || 'Student Portal';

  return (
    <div className="min-h-screen flex bg-[#F4F7FC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-gradient-to-b from-[#0E7490] via-[#155E75] to-[#1D4ED8] dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 dark:border-r dark:border-slate-800 text-white sticky top-0 h-screen no-print z-30">
        <div className="px-5 pt-5 pb-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white p-1 shadow-md shrink-0 flex items-center justify-center">
            <img
              src={BRAND_LOGO_URL}
              alt="Computer Training Land"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold leading-tight truncate">
              Computer Training Land
            </p>
            <p className="text-[10px] text-white/75">Student Portal</p>
          </div>
        </div>

        {/* Profile */}
        <div className="px-5 py-4 flex flex-col items-center text-center border-b border-white/15">
          {student?.['Student Photo'] ? (
            <img
              src={String(student['Student Photo'])}
              alt={student['Student Name']}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover ring-4 ring-white/25 shadow-lg"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-white/15 ring-4 ring-white/20 flex items-center justify-center">
              <User className="w-7 h-7 text-white" />
            </div>
          )}
          <p className="mt-2.5 text-sm font-semibold truncate max-w-full">
            {student?.['Student Name'] || 'Student'}
          </p>
          <p className="text-[11px] font-mono text-white/80">
            {student?.['Student ID'] || 'ID Pending'}
          </p>
          {student?.['Course Category'] && (
            <p className="mt-0.5 text-[10px] text-white/70 truncate max-w-full">
              {student['Course Category']}
            </p>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto pl-3 pr-3 py-3 space-y-0.5">
          {PORTAL_NAV.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            const badge =
              item.id === 'notices' && notices.length > 0
                ? notices.length
                : item.id === 'classroom' && classroomNotes.length > 0
                ? classroomNotes.length
                : item.id === 'chat' && chatMessages.length > 0
                ? chatMessages.length
                : item.id === 'quizzes' && (portalData?.quizzes?.length || 0) > 0
                ? portalData!.quizzes.length
                : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  if (item.id !== 'quizzes') setActiveQuiz(null);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] font-medium transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#F4F7FC] dark:bg-[#0B1120] text-[#0E7490] dark:text-sky-300 font-semibold rounded-l-full -mr-3 pr-6 shadow-sm'
                    : 'rounded-xl text-white/90 hover:bg-white/15'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {badge !== null && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      active ? 'bg-cyan-100 text-cyan-800' : 'bg-white/25 text-white'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/15 space-y-1.5">
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-white hover:bg-red-500/30 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-gradient-to-b from-[#0E7490] to-[#1D4ED8] text-white flex flex-col shadow-2xl">
            <div className="px-4 py-4 flex items-center justify-between border-b border-white/15">
              <span className="font-display text-sm font-bold">Student Portal</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {PORTAL_NAV.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active ? 'bg-white text-[#0E7490] font-semibold' : 'text-white/90 hover:bg-white/15'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/15">
              <button
                type="button"
                onClick={() => void onLogout()}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-red-500/30"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-semibold text-sm sm:text-base truncate">
              {currentTabLabel}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell
              panelKey={`student_${student?.rowIndex || 'guest'}`}
              items={studentNotifications}
              label="Student Notifications"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void onRefresh()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {loading && !portalData ? (
            <div className="flex flex-col items-center justify-center py-24 text-sm text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-[#0E7490] mb-3" />
              <p>Loading your Student Portal…</p>
            </div>
          ) : !student ? (
            <EmptyState
              title="Student profile unavailable"
              description="Please refresh or sign in again with your Student Name and Mobile Number."
            />
          ) : (
            <>
              {/* HOME DASHBOARD */}
              {tab === 'home' && (
                <div className="space-y-6">
                  {/* Welcome banner */}
                  <section className="rounded-2xl bg-gradient-to-r from-[#0E7490] to-[#1D4ED8] text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
                    <div className="flex items-center gap-4 min-w-0">
                      {student['Student Photo'] ? (
                        <img
                          src={String(student['Student Photo'])}
                          alt={student['Student Name']}
                          className="w-16 h-16 rounded-2xl object-cover border-2 border-white/60 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                          <User className="w-8 h-8" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs text-white/80">Welcome back,</p>
                        <h2 className="font-display text-xl sm:text-2xl font-bold truncate">
                          {student['Student Name']}
                        </h2>
                        <p className="text-xs text-white/85 mt-0.5">
                          {student['Course Category'] || 'Course Pending'} · ID:{' '}
                          <span className="font-mono font-semibold">
                            {student['Student ID'] || `ROW-${student.rowIndex}`}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                        canViewCertificate
                          ? 'bg-emerald-500 text-white'
                          : billing.isPaidInFull
                          ? 'bg-cyan-500 text-white'
                          : 'bg-amber-400 text-slate-900'
                      }`}
                    >
                      {canViewCertificate
                        ? isCourseCompleted
                          ? 'Completed · Certificate Ready'
                          : 'Certificate Unlocked'
                        : billing.isPaidInFull
                        ? 'Paid · Certificate Locked by Admin'
                        : billing.totalDue > 0
                        ? `Due: ${formatBDT(billing.totalDue)}`
                        : 'Payment Pending'}
                    </span>
                  </section>

                  {/* Live Dashboard Notification Strip */}
                  <DashboardNotificationStrip
                    panelTitle="Student Notifications"
                    items={studentNotifications}
                    maxItems={3}
                  />

                  {/* Admin Online Image Promo / Ad Banner Carousel */}
                  {(() => {
                    const activePromos: PromoPostRecord[] = (portalData?.promoPosts || []).filter(
                      (p) => String(p.Status || 'Active').toLowerCase() === 'active'
                    );
                    if (activePromos.length === 0) return null;
                    const safeIdx = promoSlideIdx % activePromos.length;
                    const promo = activePromos[safeIdx];
                    const promoKey = String(promo['Post ID'] || promo.rowIndex || safeIdx);
                    const hasValidImg = Boolean(promo['Image URL']) && isSafeImageUrl(String(promo['Image URL'])) && !promoBrokenMap[promoKey];
                    const hasCta = Boolean(promo['Link URL']) && isSafeHttpUrl(String(promo['Link URL']));
                    const priority = String(promo.Priority || 'Normal').toLowerCase();
                    return (
                      <section className="rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="relative grid grid-cols-1 md:grid-cols-12">
                          <div className="md:col-span-7 relative bg-slate-100 dark:bg-slate-800 min-h-[190px] sm:min-h-[240px] flex items-center justify-center overflow-hidden">
                            {hasValidImg ? (
                              <img
                                src={String(promo['Image URL'])}
                                alt={promo.Title || 'Announcement'}
                                onError={() =>
                                  setPromoBrokenMap((prev) => ({ ...prev, [promoKey]: true }))
                                }
                                className="w-full h-full max-h-[290px] object-cover"
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center gap-2 text-slate-400 p-6">
                                <ImageIcon className="w-10 h-10" />
                                <span className="text-xs font-medium">Promotional Highlight</span>
                              </div>
                            )}
                            {priority === 'featured' && (
                              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wider shadow">
                                Featured
                              </span>
                            )}
                            {priority === 'important' && (
                              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wider shadow">
                                Important
                              </span>
                            )}
                            {activePromos.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  aria-label="Previous promotion"
                                  onClick={() =>
                                    setPromoSlideIdx(
                                      (i) => (i - 1 + activePromos.length) % activePromos.length
                                    )
                                  }
                                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900/60 hover:bg-slate-900/80 text-white flex items-center justify-center"
                                >
                                  <ChevronLeft className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Next promotion"
                                  onClick={() =>
                                    setPromoSlideIdx((i) => (i + 1) % activePromos.length)
                                  }
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900/60 hover:bg-slate-900/80 text-white flex items-center justify-center"
                                >
                                  <ChevronRight className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                          <div className="md:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                <span className="font-semibold uppercase tracking-wider text-[#0E7490] dark:text-cyan-400">
                                  CTL Update &amp; Promo
                                </span>
                                {activePromos.length > 1 && (
                                  <span className="font-mono">
                                    {safeIdx + 1} / {activePromos.length}
                                  </span>
                                )}
                              </div>
                              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
                                {promo.Title}
                              </h3>
                              {promo.Caption && (
                                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                                  {promo.Caption}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                              {hasCta ? (
                                <a
                                  href={String(promo['Link URL'])}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0E7490] hover:bg-cyan-800 text-white text-xs font-bold shadow-sm"
                                >
                                  <span>{promo['CTA Label'] || 'Learn More'}</span>
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  {promo['Start Date'] ? formatReadableDate(promo['Start Date']) : 'Featured announcement'}
                                </span>
                              )}
                              {activePromos.length > 1 && (
                                <div className="flex items-center gap-1.5">
                                  {activePromos.map((p, idx) => (
                                    <button
                                      key={p['Post ID'] || p.rowIndex || idx}
                                      type="button"
                                      aria-label={`Show slide ${idx + 1}`}
                                      onClick={() => setPromoSlideIdx(idx)}
                                      className={`h-2 rounded-full transition-all ${
                                        idx === safeIdx
                                          ? 'w-6 bg-[#0E7490]'
                                          : 'w-2 bg-slate-300 dark:bg-slate-600 hover:bg-slate-400'
                                      }`}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </section>
                    );
                  })()}

                  {/* Front Dashboard Admin Notices */}
                  {notices.length > 0 && (
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold flex items-center gap-2">
                          <Megaphone className="w-4 h-4 text-[#0E7490]" />
                          Latest Notices from Computer Training Land
                        </h3>
                        <button
                          type="button"
                          onClick={() => setTab('notices')}
                          className="text-xs font-semibold text-[#0E7490] hover:underline"
                        >
                          View All ({notices.length})
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {notices
                          .slice()
                          .reverse()
                          .slice(0, 4)
                          .map((n) => {
                            const urgent = String(n.Priority).toLowerCase() === 'urgent';
                            const important = String(n.Priority).toLowerCase() === 'important';
                            return (
                              <article
                                key={n.rowIndex}
                                className={`rounded-2xl border p-4 bg-white dark:bg-slate-900 ${
                                  urgent
                                    ? 'border-red-300 dark:border-red-800'
                                    : important
                                    ? 'border-amber-300 dark:border-amber-800'
                                    : 'border-slate-200 dark:border-slate-800'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                    {n.Title}
                                  </p>
                                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                    {formatReadableDate(n.Date)}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                                  {n.Message}
                                </p>
                              </article>
                            );
                          })}
                      </div>
                    </section>
                  )}

                  {/* KPIs */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <button
                      type="button"
                      onClick={() => setTab('payments')}
                      className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-emerald-400 transition-colors"
                    >
                      <p className="text-xs text-slate-500">Total Paid</p>
                      <p className="mt-1 font-mono text-xl font-bold text-emerald-600">
                        {formatBDT(billing.totalPaid)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('payments')}
                      className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-amber-400 transition-colors"
                    >
                      <p className="text-xs text-slate-500">Due Balance</p>
                      <p className="mt-1 font-mono text-xl font-bold text-amber-600">
                        {formatBDT(billing.totalDue)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('attendance')}
                      className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-blue-400 transition-colors"
                    >
                      <p className="text-xs text-slate-500">Attendance Rate</p>
                      <p className="mt-1 font-mono text-xl font-bold text-blue-600">
                        {attStats.rate}%
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {attStats.present + attStats.late}/{attStats.total} classes
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('quizzes')}
                      className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-violet-400 transition-colors"
                    >
                      <p className="text-xs text-slate-500">Quiz Average</p>
                      <p className="mt-1 font-mono text-xl font-bold text-violet-600">
                        {avgQuizPct !== null ? `${avgQuizPct}%` : '—'}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {portalData?.quizResults?.length || 0} attempt(s)
                      </p>
                    </button>
                  </div>

                  {/* My Registration Information Card */}
                  <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 flex items-center justify-center shrink-0">
                          <User className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            My Registration Information
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            Official enrollment record on file at Computer Training Land
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 no-print">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wide ${
                            isGovtStudent
                              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {isGovtStudent ? 'GOVT' : 'NON-GOVT'}
                        </span>
                        {!downloadDisabledByAdmin && (
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowFullRegInfo((v) => !v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0E7490]/10 hover:bg-[#0E7490]/20 text-[#0E7490] dark:text-cyan-300 text-[11px] font-semibold"
                        >
                          {showFullRegInfo ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              Compact
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              Show All
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="p-5 flex flex-col sm:flex-row gap-5">
                      <div className="shrink-0 flex sm:flex-col items-center gap-3 sm:w-28">
                        {student['Student Photo'] ? (
                          <img
                            src={String(student['Student Photo'])}
                            alt={student['Student Name']}
                            className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl object-cover border-2 border-slate-200 dark:border-slate-700 shadow-sm"
                          />
                        ) : (
                          <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex flex-col items-center justify-center text-slate-400">
                            <User className="w-7 h-7" />
                            <span className="text-[10px] mt-1">Photo</span>
                          </div>
                        )}
                        <div className="text-left sm:text-center">
                          <p className="text-[10px] text-slate-500">Student Status</p>
                          <p className="text-xs font-bold text-[#0E7490] dark:text-cyan-300">
                            {student['Student Status'] || 'Active'}
                          </p>
                        </div>
                      </div>

                      <div className="flex-1 grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-3 text-xs">
                        {[
                          { label: 'Full Name', value: student['Student Name'] || '—' },
                          { label: 'Student ID', value: student['Student ID'] || `ROW-${student.rowIndex}`, mono: true },
                          { label: 'Course Category', value: student['Course Category'] || '—' },
                          { label: 'Admission Date', value: student.Date ? formatReadableDate(student.Date) : '—' },
                          { label: 'Batch Time', value: batchRange || 'Not scheduled', mono: true },
                          { label: 'Batch Days', value: student['Batch Days'] || 'Every Day' },
                          { label: 'Course Start', value: student['Course Starting Date'] ? formatReadableDate(student['Course Starting Date']) : '—' },
                          { label: 'Course End', value: student['Course Ending Date'] ? formatReadableDate(student['Course Ending Date']) : '—' },
                          { label: 'Mobile Number', value: student['Mobile Number'] || '—', mono: true },
                          ...(showFullRegInfo
                            ? [
                                { label: "Father's Name", value: student["Father's Name"] || '—' },
                                { label: "Mother's Name", value: student["Mother's Name"] || '—' },
                                { label: 'Other Contact', value: student['Other Contact'] || '—', mono: true },
                                { label: 'Email', value: student.Email || '—' },
                                { label: 'NID / Birth Reg', value: student.NID || '—', mono: true },
                                { label: 'Date of Birth', value: student['Date of Birth'] ? formatReadableDate(student['Date of Birth']) : '—' },
                                { label: 'Gender', value: student.Gender || '—' },
                                { label: 'Marital Status', value: student['Marital Status'] || '—' },
                                { label: 'Religion', value: student.Religion || '—' },
                                { label: 'Student Type', value: isGovtStudent ? 'GOVT' : 'NON-GOVT' },
                                { label: 'Full Address', value: student.Address || '—', wide: true },
                              ]
                            : []),
                        ].map((field) => (
                          <div
                            key={field.label}
                            className={'wide' in field && field.wide ? 'col-span-2 md:col-span-3' : ''}
                          >
                            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                              {field.label}
                            </p>
                            <p
                              className={`mt-0.5 text-slate-800 dark:text-slate-100 font-semibold break-words ${
                                'mono' in field && field.mono ? 'font-mono' : ''
                              }`}
                            >
                              {field.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Learning Journey Checklist + Course Progress */}
                  {(() => {
                    const certTaken = String(student['Certificate Taken'] || '').trim().toLowerCase() === 'yes';
                    const journeySteps = [
                      { label: 'Registered & Enrolled', done: true, hint: student.Date ? formatReadableDate(student.Date) : 'On record' },
                      { label: 'Course Active / Completed', done: isCourseCompleted || courseProgress.pct > 0, hint: courseProgress.label },
                      { label: 'Attendance ≥ 75%', done: attStats.total > 0 && attStats.rate >= 75, hint: attStats.total > 0 ? `${attStats.rate}% rate` : 'No classes logged' },
                      { label: 'Quizzes Taken', done: (portalData?.quizResults?.length || 0) > 0, hint: `${portalData?.quizResults?.length || 0} attempt(s)` },
                      { label: 'Fees Paid in Full', done: billing.isPaidInFull, hint: billing.isPaidInFull ? 'Cleared' : `Due ${formatBDT(billing.totalDue)}` },
                      { label: 'Certificate Unlocked', done: canViewCertificate, hint: canViewCertificate ? 'Ready to view' : 'Admin locked' },
                      { label: 'Certificate Collected', done: certTaken, hint: certTaken ? (student['Certificate Taken Date'] ? formatReadableDate(student['Certificate Taken Date']) : 'Collected') : 'Pending handover' },
                    ];
                    const doneCount = journeySteps.filter((s) => s.done).length;
                    const journeyPct = Math.round((doneCount / journeySteps.length) * 100);
                    return (
                      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold flex items-center gap-2">
                              <ShieldCheck className="w-4 h-4 text-emerald-600" />
                              My Learning Journey
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              Track your milestones from admission to certificate collection
                            </p>
                          </div>
                          <span className="text-xs font-mono font-bold text-[#0E7490] dark:text-cyan-300">
                            {doneCount}/{journeySteps.length} Complete ({journeyPct}%)
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 via-[#0E7490] to-[#2186F5] transition-all"
                            style={{ width: `${journeyPct}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          {journeySteps.map((step) => (
                            <div
                              key={step.label}
                              className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs ${
                                step.done
                                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
                                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {step.done ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <p className={`font-semibold ${step.done ? 'text-emerald-900 dark:text-emerald-200' : 'text-slate-700 dark:text-slate-300'}`}>
                                  {step.label}
                                </p>
                                <p className="text-[10px] text-slate-500 truncate">{step.hint}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  })()}

                  {/* Quick Actions + Course Progress */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                      <h3 className="text-sm font-bold">Course Progress</h3>
                      <p className="text-sm font-semibold text-[#0E7490] dark:text-sky-300">
                        {student['Course Category'] || 'Course not assigned'}
                      </p>
                      <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#0E7490] to-[#2186F5] transition-all"
                          style={{ width: `${courseProgress.pct}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-500">{courseProgress.label}</p>
                      {batchRange && (
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Batch: {batchRange}
                          {student['Batch Days'] ? ` (${student['Batch Days']})` : ''}
                        </p>
                      )}
                    </section>

                    <section className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { id: 'calendar' as PortalTab, label: 'My Calendar', sub: 'Personal schedule', icon: CalendarDays, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40' },
                        { id: 'classroom' as PortalTab, label: 'Classroom Notes', sub: `${classroomNotes.length} shared`, icon: GraduationCap, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40' },
                        { id: 'chat' as PortalTab, label: 'Direct Chat', sub: 'Admin & Teacher', icon: MessageSquare, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/40' },
                        {
                          id: 'groupchat' as PortalTab,
                          label: 'Group Chat',
                          sub: !groupEnabled ? 'Paused by Admin' : groupLocked ? 'Muted' : `${groupMessages.length} messages`,
                          icon: Users,
                          color: groupEnabled && !groupLocked ? 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/40' : 'text-slate-500 bg-slate-100 dark:bg-slate-800',
                        },
                        { id: 'receipt' as PortalTab, label: 'My Receipt', sub: 'JPG / PDF', icon: FileText, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
                        { id: 'idcard' as PortalTab, label: 'ID Card & QR', sub: 'Export JPG/PDF', icon: CreditCard, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40' },
                        {
                          id: 'certificate' as PortalTab,
                          label: 'Certificate',
                          sub: canViewCertificate
                            ? isCourseCompleted
                              ? 'Completed · View!'
                              : 'Open'
                            : 'Locked by Admin',
                          icon: Award,
                          color: canViewCertificate
                            ? 'text-teal-600 bg-teal-50 dark:bg-sky-950/40'
                            : 'text-slate-500 bg-slate-100 dark:bg-slate-800',
                        },
                        ...(showGovtTab
                          ? [
                              {
                                id: 'govt' as PortalTab,
                                label: 'Govt MS Office',
                                sub: govtRecord?.['Result / Grade'] ? `Result: ${govtRecord['Result / Grade']}` : 'Result & Certificate',
                                icon: FileSpreadsheet,
                                color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40',
                              },
                            ]
                          : []),
                      ].map((q) => {
                        const Icon = q.icon;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => setTab(q.id)}
                            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-left hover:border-[#0E7490] transition-colors flex flex-col gap-2"
                          >
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${q.color}`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {q.label}
                              </p>
                              <p className="text-[10px] text-slate-500">{q.sub}</p>
                            </div>
                          </button>
                        );
                      })}
                    </section>
                  </div>
                </div>
              )}

              {/* STUDENT-ONLY PERSONAL COURSE CALENDAR */}
              {tab === 'calendar' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                          <CalendarDays className="w-5 h-5 text-[#0E7490]" />
                          My Personal Course Calendar
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Showing only your enrolled course:{' '}
                          <strong className="text-slate-800 dark:text-slate-200">
                            {student['Course Category'] || 'Course not set'}
                          </strong>
                          {batchRange ? ` · ${batchRange}` : ''}
                          {student['Batch Days'] ? ` (${student['Batch Days']})` : ''}
                        </p>
                      </div>
                      <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800">
                        {(['day', 'week', 'month'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setCalView(m)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                              calView === m
                                ? 'bg-white dark:bg-slate-900 text-[#0E7490] shadow-sm'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => stepCalendar(-1)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalAnchor(todayISO())}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() => stepCalendar(1)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <span className="ml-1 text-xs sm:text-sm font-semibold">
                          {calView === 'day'
                            ? formatReadableDate(calAnchor)
                            : calView === 'week'
                            ? `${formatReadableDate(calWeekDates[0])} – ${formatReadableDate(calWeekDates[6])}`
                            : `${MONTH_NAMES[(Number(calAnchor.split('-')[1]) || 1) - 1]} ${calAnchor.slice(0, 4)}`}
                        </span>
                      </div>
                      {studentEvent && (
                        <span className="text-[11px] font-mono text-slate-500">
                          {formatReadableDate(studentEvent.startDate)} →{' '}
                          {formatReadableDate(studentEvent.endDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  {!studentEvent ? (
                    <EmptyState
                      title="No course dates assigned yet"
                      description="Ask Computer Training Land to set your Course Starting Date, Ending Date, and Batch Timing."
                    />
                  ) : calView === 'day' ? (
                    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
                      {eventRunsOnDate(studentEvent, calAnchor) ? (
                        <div className="rounded-xl border-l-4 border-[#0E7490] bg-cyan-50/70 dark:bg-cyan-950/30 p-5 space-y-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-[#0E7490]">
                            Class Scheduled
                          </span>
                          <h3 className="text-lg font-bold">{student['Course Category']}</h3>
                          <p className="text-sm font-medium flex items-center gap-2 text-slate-700 dark:text-slate-200">
                            <Clock className="w-4 h-4 text-[#0E7490]" />
                            {batchRange || 'Time not set'}
                          </p>
                          <p className="text-xs text-slate-500">
                            Days: {student['Batch Days'] || 'Every Day'} · Student:{' '}
                            {student['Student Name']}
                          </p>
                        </div>
                      ) : (
                        <div className="py-10 text-center text-sm text-slate-500">
                          No class scheduled on {formatReadableDate(calAnchor)}.
                        </div>
                      )}
                    </section>
                  ) : calView === 'week' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
                      {calWeekDates.map((iso, dayIdx) => {
                        const runs = eventRunsOnDate(studentEvent, iso);
                        const isToday = iso === todayISO();
                        return (
                          <button
                            key={iso}
                            type="button"
                            onClick={() => {
                              setCalAnchor(iso);
                              setCalView('day');
                            }}
                            className={`rounded-xl border bg-white dark:bg-slate-900 min-h-[150px] flex flex-col overflow-hidden text-left ${
                              isToday
                                ? 'border-[#0E7490] ring-1 ring-[#0E7490]/30'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <div
                              className={`px-2.5 py-2 flex items-center justify-between text-xs font-semibold ${
                                isToday
                                  ? 'bg-[#0E7490] text-white'
                                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <span>{WEEKDAY_SHORT[dayIdx]}</span>
                              <span className="font-mono">{iso.slice(8, 10)}</span>
                            </div>
                            <div className="p-2 flex-1 flex flex-col justify-center">
                              {runs ? (
                                <div className="rounded-lg bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 p-2 space-y-0.5">
                                  <p className="text-[11px] font-bold text-[#0E7490] dark:text-cyan-300 truncate">
                                    {student['Course Category']}
                                  </p>
                                  <p className="text-[10px] font-mono text-slate-600 dark:text-slate-300">
                                    {batchRange || 'Class Day'}
                                  </p>
                                </div>
                              ) : (
                                <p className="text-[10px] text-slate-400 text-center">Off day</p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                        {WEEKDAY_SHORT.map((d) => (
                          <div
                            key={d}
                            className="py-2 text-center text-[11px] font-semibold text-slate-500 uppercase"
                          >
                            {d}
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
                        {calMonthCells.map((cell) => {
                          const isToday = cell.iso === todayISO();
                          const runs = eventRunsOnDate(studentEvent, cell.iso);
                          return (
                            <button
                              key={cell.iso}
                              type="button"
                              onClick={() => {
                                setCalAnchor(cell.iso);
                                setCalView('day');
                              }}
                              className={`min-h-[78px] p-1.5 text-left align-top hover:bg-cyan-50/40 dark:hover:bg-slate-800/40 ${
                                cell.inMonth ? '' : 'bg-slate-50/60 dark:bg-slate-950/30 opacity-50'
                              }`}
                            >
                              <span
                                className={`inline-flex w-5 h-5 items-center justify-center rounded-full text-[11px] font-mono font-bold ${
                                  isToday ? 'bg-[#0E7490] text-white' : ''
                                }`}
                              >
                                {cell.dayNum}
                              </span>
                              {runs && (
                                <div className="mt-1 px-1.5 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950/60 border-l-2 border-[#0E7490] text-[9px] font-semibold text-cyan-900 dark:text-cyan-200 truncate">
                                  {student['Batch Start Time']
                                    ? `${student['Batch Start Time']} `
                                    : ''}
                                  {student['Course Category']}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* GOOGLE CLASSROOM-STYLE NOTES */}
              {tab === 'classroom' && (
                <div className="space-y-5">
                  {/* Course Banner */}
                  <div className="rounded-2xl bg-gradient-to-r from-[#1D4ED8] via-[#0E7490] to-[#0F766E] text-white p-6 shadow-sm flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-white/80 font-semibold">
                        Computer Training Land · Classroom Stream
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold">
                        {student['Course Category'] || 'Class Notes & Materials'}
                      </h2>
                      <p className="text-xs text-white/85 mt-1">
                        {batchRange ? `Batch: ${batchRange}` : 'Study notes, assignments & links shared by your trainer'}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-white/15 text-xs font-semibold">
                      {classroomNotes.length} Note{classroomNotes.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {/* Topic filter chips */}
                  {noteTopics.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setTopicFilter('ALL')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                          topicFilter === 'ALL'
                            ? 'bg-[#0E7490] text-white border-[#0E7490]'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        All Topics
                      </button>
                      {noteTopics.map((tp) => (
                        <button
                          key={tp}
                          type="button"
                          onClick={() => setTopicFilter(tp)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                            topicFilter === tp
                              ? 'bg-[#0E7490] text-white border-[#0E7490]'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {tp}
                        </button>
                      ))}
                    </div>
                  )}

                  {visibleNotes.length === 0 ? (
                    <EmptyState
                      title="No classroom notes yet"
                      description="When your instructor posts lecture notes or study resources, they will appear in your Classroom feed."
                    />
                  ) : (
                    <div className="space-y-3.5">
                      {visibleNotes.map((note) => {
                        const isPinned = String(note.Pinned || '').toLowerCase() === 'yes';
                        const hasLink = Boolean(note['Attachment URL']) && isSafeHttpUrl(String(note['Attachment URL']));
                        const noteKey = note['Note ID'] || note.rowIndex;
                        return (
                          <article
                            key={noteKey}
                            className={`rounded-2xl bg-white dark:bg-slate-900 border p-5 space-y-3 shadow-sm ${
                              isPinned
                                ? 'border-amber-300 dark:border-amber-700 ring-1 ring-amber-200/60 dark:ring-amber-900/40'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-full bg-[#0E7490] text-white flex items-center justify-center shrink-0">
                                  <BookOpen className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                                      {note.Title}
                                    </h3>
                                    {isPinned && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                                        <Pin className="w-2.5 h-2.5" /> Pinned
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {note['Posted By'] || 'Computer Training Land'} ·{' '}
                                    {formatReadableDate(note.Date)}
                                    {note.Topic ? ` · ${note.Topic}` : ''}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyNote(
                                    noteKey,
                                    `${note.Title}\n\n${note.Content || ''}`
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                              >
                                {copiedNoteId === noteKey ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    Copy
                                  </>
                                )}
                              </button>
                            </div>

                            {note.Content && (
                              <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed pl-0 sm:pl-13">
                                {note.Content}
                              </div>
                            )}

                            {hasLink && (
                              <div className="pl-0 sm:pl-13 pt-1">
                                <a
                                  href={String(note['Attachment URL'])}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-[#0E7490] text-xs font-semibold text-[#0E7490] dark:text-cyan-300"
                                >
                                  <Paperclip className="w-3.5 h-3.5" />
                                  <span>{note['Attachment Label'] || 'Open Resource'}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* DIRECT CHAT WITH COMPUTER TRAINING LAND */}
              {tab === 'chat' && (
                <section className="max-w-3xl mx-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col h-[calc(100vh-11rem)] min-h-[480px] shadow-sm">
                  <div className="px-5 py-3.5 bg-gradient-to-r from-[#0E7490] to-[#1D4ED8] text-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={BRAND_LOGO_URL}
                        alt="Computer Training Land"
                        className="w-10 h-10 rounded-xl bg-white p-1 object-contain shrink-0"
                      />
                      <div className="min-w-0">
                        <h2 className="text-sm font-bold truncate">
                          Computer Training Land
                        </h2>
                        <p className="text-[11px] text-white/80">
                          Direct message with Admin &amp; Teacher
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={refreshingChat}
                      onClick={() => void handleRefreshChat()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshingChat ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50/70 dark:bg-slate-950/40">
                    {chatMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-3">
                        <div className="w-14 h-14 rounded-2xl bg-cyan-50 dark:bg-cyan-950/50 text-[#0E7490] flex items-center justify-center">
                          <MessageSquare className="w-7 h-7" />
                        </div>
                        <div>
                          <p className="text-sm font-bold">Start a conversation</p>
                          <p className="text-xs text-slate-500 mt-1 max-w-sm">
                            Ask your Teacher or Admin about class timing, fees, certificate, attendance, or homework.
                          </p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2 pt-1">
                          {[
                            'Assalamu Alaikum, I have a question about my batch timing.',
                            'Can I check my fee due balance?',
                            'When will my certificate be ready?',
                          ].map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => setChatDraft(q)}
                              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:border-[#0E7490]"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      chatMessages.map((m) => {
                        const senderRole = String(m['Sender Role'] || '').toLowerCase();
                        const isMe = senderRole === 'student';
                        const isTeacher = senderRole === 'teacher';
                        return (
                          <div
                            key={m['Message ID'] || m.rowIndex}
                            className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm shadow-sm ${
                                isMe
                                  ? 'bg-[#0E7490] text-white rounded-br-sm'
                                  : isTeacher
                                  ? 'bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                                  : 'bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                              }`}
                            >
                              {!isMe && (
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span
                                    className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                      isTeacher
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-blue-600 text-white'
                                    }`}
                                  >
                                    {isTeacher ? 'Teacher' : 'Admin'}
                                  </span>
                                  <p className={`text-[10px] font-bold ${isTeacher ? 'text-teal-800 dark:text-teal-300' : 'text-blue-700 dark:text-blue-300'}`}>
                                    {m['Sender Name'] || (isTeacher ? 'Instructor' : 'Computer Training Land')}
                                  </p>
                                </div>
                              )}
                              <p className="whitespace-pre-wrap leading-relaxed">{m.Message}</p>
                              <p
                                className={`mt-1 text-[10px] ${
                                  isMe ? 'text-white/75 text-right' : 'text-slate-400'
                                }`}
                              >
                                {m.Timestamp
                                  ? new Date(m.Timestamp).toLocaleString([], {
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : ''}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendChat();
                    }}
                    className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      placeholder="Write a message to Admin or your Teacher…"
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0E7490]/40"
                    />
                    <button
                      type="submit"
                      disabled={sendingChat || !chatDraft.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0E7490] hover:bg-cyan-800 text-white text-xs font-bold disabled:opacity-50"
                    >
                      {sendingChat ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </form>
                </section>
              )}

              {/* ADMIN-CONTROLLED STUDENT GROUP CHAT */}
              {tab === 'groupchat' && (
                <section className="max-w-3xl mx-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col h-[calc(100vh-11rem)] min-h-[480px] shadow-sm">
                  <div className="px-5 py-3.5 bg-gradient-to-r from-[#1D4ED8] to-[#0E7490] text-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-bold truncate">
                          Student Group Chat
                        </h2>
                        <p className="text-[11px] text-white/80">
                          {groupEnabled
                            ? 'Admin-moderated community for CTL students, teachers & admin'
                            : 'Currently paused by Admin'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={refreshingGroup}
                      onClick={() => void handleRefreshGroupChat()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshingGroup ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  </div>

                  {!groupEnabled && (
                    <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2 font-medium">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>Group Chat is currently paused by Admin. Please wait until it is enabled.</span>
                    </div>
                  )}

                  {groupEnabled && groupLocked && (
                    <div className="px-4 py-2.5 bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2 font-medium">
                      <VolumeX className="w-4 h-4 shrink-0" />
                      <span>Your group chat posting has been muted by Admin. You can still read announcements.</span>
                    </div>
                  )}

                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50/70 dark:bg-slate-950/40">
                    {groupMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2.5">
                        <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] flex items-center justify-center">
                          <Users className="w-7 h-7" />
                        </div>
                        <p className="text-sm font-bold">
                          {groupEnabled ? 'No messages yet in Group Chat' : 'Group Chat is paused'}
                        </p>
                        <p className="text-xs text-slate-500 max-w-sm">
                          {groupEnabled
                            ? 'Say hello to classmates and teachers! Keep conversations respectful and study-focused.'
                            : 'When Computer Training Land Admin opens the group chat, messages will appear here.'}
                        </p>
                      </div>
                    ) : (
                      groupMessages.map((m) => {
                        const role = String(m['Sender Role'] || 'Student').toLowerCase();
                        const isMine =
                          role === 'student' &&
                          (String(m['Sender ID'] || '') === String(student['Student ID'] || '') ||
                            (student.rowIndex && String(m['Sender ID'] || '') === `ROW-${student.rowIndex}`));
                        const isAdmin = role === 'admin';
                        const isTeacher = role === 'teacher';
                        return (
                          <div
                            key={m['Message ID'] || m.rowIndex}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm shadow-sm ${
                                isMine
                                  ? 'bg-[#0E7490] text-white rounded-br-sm'
                                  : isAdmin
                                  ? 'bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                                  : isTeacher
                                  ? 'bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                                  : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                              }`}
                            >
                              {!isMine && (
                                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                  <span
                                    className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                      isAdmin
                                        ? 'bg-blue-600 text-white'
                                        : isTeacher
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                    }`}
                                  >
                                    {m['Sender Role'] || 'Student'}
                                  </span>
                                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                    {m['Sender Name'] || 'Member'}
                                  </span>
                                  {m.Course && !isAdmin && (
                                    <span className="text-[10px] text-slate-400">
                                      · {m.Course}
                                    </span>
                                  )}
                                </div>
                              )}
                              <p className="whitespace-pre-wrap leading-relaxed">{m.Message}</p>
                              <p
                                className={`mt-1 text-[10px] ${
                                  isMine ? 'text-white/75 text-right' : 'text-slate-400'
                                }`}
                              >
                                {m.Timestamp
                                  ? new Date(m.Timestamp).toLocaleString([], {
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : ''}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={groupEndRef} />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendGroupChat();
                    }}
                    className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={groupDraft}
                      onChange={(e) => setGroupDraft(e.target.value)}
                      disabled={!groupEnabled || groupLocked}
                      maxLength={2000}
                      placeholder={
                        !groupEnabled
                          ? 'Group chat is paused by Admin'
                          : groupLocked
                          ? 'You are muted by Admin'
                          : 'Share a message with your classmates…'
                      }
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/40 disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={sendingGroup || !groupEnabled || groupLocked || !groupDraft.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
                    >
                      {sendingGroup ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </form>
                </section>
              )}

              {/* NOTICES TAB */}
              {tab === 'notices' && (
                <div className="space-y-4">
                  <h2 className="text-lg font-bold">Notice Board</h2>
                  {notices.length === 0 ? (
                    <EmptyState
                      title="No notices right now"
                      description="Check back later for announcements from Computer Training Land."
                    />
                  ) : (
                    <div className="space-y-3">
                      {notices
                        .slice()
                        .reverse()
                        .map((n) => (
                          <article
                            key={n.rowIndex}
                            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-sm font-bold">{n.Title}</h3>
                              <span className="text-[11px] font-mono text-slate-500">
                                {formatReadableDate(n.Date)} · {n.Priority || 'Normal'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                              {n.Message}
                            </p>
                          </article>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {/* PAYMENT & TRANSACTION HISTORY */}
              {tab === 'payments' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                      <p className="text-xs text-slate-500">Total Billed</p>
                      <p className="mt-1 font-mono text-2xl font-bold">{formatBDT(billing.totalBilled)}</p>
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                      <p className="text-xs text-slate-500">Total Paid</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-emerald-600">
                        {formatBDT(billing.totalPaid)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                      <p className="text-xs text-slate-500">Remaining Due</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-amber-600">
                        {formatBDT(billing.totalDue)}
                      </p>
                    </div>
                  </div>

                  <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <h3 className="text-sm font-bold">
                        Payment Transaction History ({portalData?.payments?.length || 0})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setTab('receipt')}
                        className="text-xs font-semibold text-[#0E7490] hover:underline"
                      >
                        Open Official Receipt →
                      </button>
                    </div>
                    {(portalData?.payments?.length || 0) === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        No fee payments recorded yet.
                      </div>
                    ) : (
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                            <th className="py-3 px-5">#</th>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4">Item / Course</th>
                            <th className="py-3 px-4">Note</th>
                            <th className="py-3 px-5 text-right">Amount Paid</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                          {portalData!.payments.map((p, idx) => (
                            <tr key={p.rowIndex}>
                              <td className="py-3 px-5 font-mono text-slate-400">{idx + 1}</td>
                              <td className="py-3 px-4 font-mono whitespace-nowrap">
                                {formatReadableDate(p.Date)}
                              </td>
                              <td className="py-3 px-4 font-medium">{p['Received By Item']}</td>
                              <td className="py-3 px-4 text-slate-500">{p.Note || '—'}</td>
                              <td className="py-3 px-5 text-right font-mono font-bold text-emerald-600">
                                {formatBDT(p.Amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </section>

                  {(portalData?.invoices?.length || 0) > 0 && (
                    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                        <h3 className="text-sm font-bold">
                          Invoiced Courses ({portalData!.invoices.length})
                        </h3>
                      </div>
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                            <th className="py-3 px-5">Date</th>
                            <th className="py-3 px-4">Course</th>
                            <th className="py-3 px-4 text-right">Course Price</th>
                            <th className="py-3 px-4 text-right">Qty</th>
                            <th className="py-3 px-4 text-right">Discount</th>
                            <th className="py-3 px-4">Note</th>
                            <th className="py-3 px-5 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                          {portalData!.invoices.map((inv) => {
                            const qty = Math.max(1, toNumber(inv.Quantity) || 1);
                            const unitPrice = toNumber(inv['Course Price']);
                            const disc = toNumber(inv.Discount);
                            const amt = toNumber(inv.Amount);
                            const gross = unitPrice > 0 ? unitPrice * qty : amt + disc;
                            return (
                            <tr key={inv.rowIndex}>
                              <td className="py-3 px-5 font-mono">{formatReadableDate(inv.Date)}</td>
                              <td className="py-3 px-4 font-medium">{inv['Course Name']}</td>
                              <td className="py-3 px-4 text-right font-mono">{formatBDT(gross)}</td>
                              <td className="py-3 px-4 text-right font-mono">{qty}</td>
                              <td className="py-3 px-4 text-right font-mono text-amber-600">{disc > 0 ? `-${formatBDT(disc)}` : formatBDT(0)}</td>
                              <td className="py-3 px-4 text-slate-500">{inv.Note || '—'}</td>
                              <td className="py-3 px-5 text-right font-mono font-bold">
                                {formatBDT(amt)}
                              </td>
                            </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </section>
                  )}
                </div>
              )}

              {/* RECEIPT TAB (JPG / PDF / PRINT + COURSE PRICE & DISCOUNT) */}
              {tab === 'receipt' && (
                receiptLockedByAdmin ? (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 p-10 text-center space-y-3 max-w-lg mx-auto">
                    <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto">
                      <Lock className="w-7 h-7" />
                    </div>
                    <h2 className="text-lg font-bold">Receipt Controlled by Admin</h2>
                    <p className="text-xs text-slate-500">
                      Your official fee receipt is currently locked by Computer Training Land Admin. Please contact the office if you need a copy.
                    </p>
                  </div>
                ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                    <h2 className="text-lg font-bold">My Official Fee Receipt</h2>
                    {downloadDisabledByAdmin ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-500">
                        <Lock className="w-3.5 h-3.5" /> Downloads disabled by Admin
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <ExportJpgButton
                          targetRef={receiptRef}
                          filename={`Receipt-${fileSlug}-${todayISO()}.jpg`}
                          label="Export as JPG"
                        />
                        <ExportPdfButton
                          targetRef={receiptRef}
                          filename={`Receipt-${fileSlug}-${todayISO()}.pdf`}
                          label="Export as PDF"
                          orientation="portrait"
                        />
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </button>
                      </div>
                    )}
                  </div>

                  <article
                    ref={receiptRef}
                    className="print-sheet relative overflow-hidden max-w-3xl mx-auto rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-sm p-6 sm:p-10 space-y-6"
                  >
                    <ReceiptWatermark sizeClass="w-80 h-80 sm:w-96 sm:h-96" opacityClass="opacity-[0.08]" />
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pb-5 border-b-2 border-[#2186F5]">
                      <div className="flex items-center gap-3.5">
                        <img
                          src={BRAND_LOGO_URL}
                          alt="Computer Training Land"
                          className="w-16 h-16 object-contain rounded-lg border border-slate-200 p-1 bg-white"
                        />
                        <div>
                          <h3 className="font-display text-xl font-bold text-slate-900">
                            Computer Training Land
                          </h3>
                          <p className="text-xs text-slate-500">
                            Student Fee Receipt &amp; Transaction Statement
                          </p>
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-semibold text-[#2186F5]">OFFICIAL RECEIPT</p>
                        <p className="font-mono text-slate-600 mt-0.5">
                          Date: {formatReadableDate(todayISO())}
                        </p>
                      </div>
                    </div>

                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50/90 border border-slate-200">
                      <div className="flex items-center gap-3.5">
                        {student['Student Photo'] ? (
                          <img
                            src={String(student['Student Photo'])}
                            alt={student['Student Name']}
                            className="w-14 h-14 rounded-lg object-cover border border-slate-300"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                            <User className="w-6 h-6" />
                          </div>
                        )}
                        <div className="text-xs space-y-0.5">
                          <p className="text-sm font-bold text-slate-900">
                            {student['Student Name']}
                          </p>
                          <p className="font-mono text-slate-600">
                            ID: {student['Student ID'] || `ROW-${student.rowIndex}`}
                          </p>
                          <p className="text-slate-600">
                            Course: {student['Course Category'] || '—'}
                          </p>
                          <p className="font-mono text-slate-600">
                            Mobile: {student['Mobile Number'] || '—'}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-right text-xs">
                        <div>
                          <p className="text-slate-500">Course Price</p>
                          <p className="font-mono font-bold text-slate-900 text-sm">
                            {formatBDT(receiptTotals.totalCoursePrice)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Discount</p>
                          <p className="font-mono font-bold text-amber-700 text-sm">
                            -{formatBDT(receiptTotals.totalDiscount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Paid</p>
                          <p className="font-mono font-bold text-emerald-700 text-sm">
                            {formatBDT(billing.totalPaid)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Due</p>
                          <p className="font-mono font-bold text-red-700 text-sm">
                            {formatBDT(billing.totalDue)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Course Fee Breakdown */}
                    {(portalData?.invoices?.length || 0) > 0 && (
                      <div className="relative z-10">
                        <h4 className="text-xs font-bold text-slate-700 mb-2">
                          Course Fee Breakdown
                        </h4>
                        <table className="w-full text-left border-collapse text-xs border border-slate-200">
                          <thead>
                            <tr className="bg-slate-100 text-slate-600">
                              <th className="py-2 px-3 border-b border-slate-200">Course / Description</th>
                              <th className="py-2 px-3 border-b border-slate-200 text-right">Course Price</th>
                              <th className="py-2 px-3 border-b border-slate-200 text-center">Qty</th>
                              <th className="py-2 px-3 border-b border-slate-200 text-right">Discount</th>
                              <th className="py-2 px-3 border-b border-slate-200 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {portalData!.invoices.map((inv) => {
                              const qty = Math.max(1, toNumber(inv.Quantity) || 1);
                              const unitPrice = toNumber(inv['Course Price']);
                              const disc = toNumber(inv.Discount);
                              const amt = toNumber(inv.Amount);
                              const gross = unitPrice > 0 ? unitPrice * qty : amt + disc;
                              return (
                                <tr key={inv.rowIndex}>
                                  <td className="py-2 px-3 font-medium">{inv['Course Name']}</td>
                                  <td className="py-2 px-3 text-right font-mono">{formatBDT(gross)}</td>
                                  <td className="py-2 px-3 text-center font-mono">{qty}</td>
                                  <td className="py-2 px-3 text-right font-mono text-amber-700">
                                    {disc > 0 ? `-${formatBDT(disc)}` : formatBDT(0)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                                    {formatBDT(amt)}
                                  </td>
                                </tr>
                              );
                            })}
                            <tr className="bg-slate-50 font-semibold">
                              <td colSpan={4} className="py-2 px-3 text-right">Total Course Price</td>
                              <td className="py-2 px-3 text-right font-mono">{formatBDT(receiptTotals.totalCoursePrice)}</td>
                            </tr>
                            <tr className="bg-slate-50 font-semibold text-amber-700">
                              <td colSpan={4} className="py-2 px-3 text-right">Total Discount</td>
                              <td className="py-2 px-3 text-right font-mono">-{formatBDT(receiptTotals.totalDiscount)}</td>
                            </tr>
                            <tr className="bg-blue-50/70 font-bold text-slate-900">
                              <td colSpan={4} className="py-2.5 px-3 text-right">Net Payable Amount</td>
                              <td className="py-2.5 px-3 text-right font-mono text-[#1D4ED8]">{formatBDT(receiptTotals.totalNetAmount)}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    )}

                    <div className="relative z-10">
                      <h4 className="text-xs font-bold text-slate-700 mb-2">
                        Payment Transaction History ({portalData?.payments?.length || 0})
                      </h4>
                      {(portalData?.payments?.length || 0) === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                          No fee payments recorded yet.
                        </p>
                      ) : (
                        <table className="w-full text-left border-collapse text-xs border border-slate-200">
                          <thead>
                            <tr className="bg-slate-100 text-slate-600">
                              <th className="py-2 px-3 border-b border-slate-200">#</th>
                              <th className="py-2 px-3 border-b border-slate-200">Date</th>
                              <th className="py-2 px-3 border-b border-slate-200">Course / Item</th>
                              <th className="py-2 px-3 border-b border-slate-200 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {portalData!.payments.map((p, idx) => (
                              <tr key={p.rowIndex}>
                                <td className="py-2 px-3 font-mono">{idx + 1}</td>
                                <td className="py-2 px-3 font-mono">{formatReadableDate(p.Date)}</td>
                                <td className="py-2 px-3">{p['Received By Item']}</td>
                                <td className="py-2 px-3 text-right font-mono font-semibold text-emerald-700">
                                  {formatBDT(p.Amount)}
                                </td>
                              </tr>
                            ))}
                            <tr className="bg-slate-50 font-bold">
                              <td colSpan={3} className="py-2 px-3 text-right">
                                Total Paid
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-emerald-700">
                                {formatBDT(billing.totalPaid)}
                              </td>
                            </tr>
                            <tr className="bg-slate-50 font-bold">
                              <td colSpan={3} className="py-2 px-3 text-right">
                                Balance Due
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-amber-700">
                                {formatBDT(billing.totalDue)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      )}
                    </div>

                    <div className="relative z-10 pt-8 grid grid-cols-2 gap-10 items-end text-center text-xs text-slate-600">
                      <div className="flex flex-col items-center justify-end">
                        <div className="h-16" />
                        <div className="w-full border-t border-slate-400 pt-1.5">
                          Student Signature
                        </div>
                      </div>
                      <AuthorizedSignatureBlock label="Authorized Signature · Computer Training Land" />
                    </div>
                    <ReceiptCustomNote
                      receiptKey={`student:${student['Student ID'] || student.rowIndex || student['Student Name']}`}
                    />
                    <ReceiptFooterAddress />
                  </article>
                </div>
                )
              )}

              {/* ATTENDANCE HISTORY */}
              {tab === 'attendance' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                      <p className="text-xs text-slate-500">Present</p>
                      <p className="mt-1 text-2xl font-bold text-emerald-600">{attStats.present}</p>
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                      <p className="text-xs text-slate-500">Late</p>
                      <p className="mt-1 text-2xl font-bold text-amber-600">{attStats.late}</p>
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                      <p className="text-xs text-slate-500">Absent</p>
                      <p className="mt-1 text-2xl font-bold text-red-600">{attStats.absent}</p>
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                      <p className="text-xs text-slate-500">Attendance Rate</p>
                      <p className="mt-1 text-2xl font-bold text-blue-600">{attStats.rate}%</p>
                    </div>
                  </div>

                  <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    {(portalData?.attendance?.length || 0) === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        No attendance records logged yet.
                      </div>
                    ) : (
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                            <th className="py-3 px-5">Date</th>
                            <th className="py-3 px-4">Course</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-5">Note</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                          {portalData!.attendance
                            .slice()
                            .sort((a, b) => String(b.Date).localeCompare(String(a.Date)))
                            .map((att) => (
                              <tr key={att.rowIndex}>
                                <td className="py-3 px-5 font-mono whitespace-nowrap">
                                  {formatReadableDate(att.Date)}
                                </td>
                                <td className="py-3 px-4">{att['Course Name'] || '—'}</td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`font-bold ${
                                      att.Status === 'Present'
                                        ? 'text-emerald-600'
                                        : att.Status === 'Late'
                                        ? 'text-amber-600'
                                        : 'text-red-600'
                                    }`}
                                  >
                                    {att.Status}
                                  </span>
                                </td>
                                <td className="py-3 px-5 text-slate-500">{att.Note || '—'}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    )}
                  </section>
                </div>
              )}

              {/* COURSE ACTIVITY */}
              {tab === 'course' && (
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#0E7490]">
                        Enrolled Course
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold">
                        {student['Course Category'] || 'Course Not Assigned'}
                      </h2>
                      {portalData?.courseInfo?.description && (
                        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
                          {portalData.courseInfo.description}
                        </p>
                      )}
                    </div>
                    <span className="px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-bold">
                      {student['Student Status'] || 'Running'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span>Course Timeline Progress</span>
                      <span className="font-mono">{courseProgress.pct}%</span>
                    </div>
                    <div className="w-full h-3.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#0E7490] to-[#2186F5]"
                        style={{ width: `${courseProgress.pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500">{courseProgress.label}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5" /> Starting Date
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold">
                        {student['Course Starting Date']
                          ? formatReadableDate(student['Course Starting Date'])
                          : '—'}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5" /> Ending Date
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold">
                        {student['Course Ending Date']
                          ? formatReadableDate(student['Course Ending Date'])
                          : '—'}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> Batch Time
                      </p>
                      <p className="mt-1 text-sm font-bold">{batchRange || 'Not set'}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500">Batch Days</p>
                      <p className="mt-1 text-sm font-bold">
                        {student['Batch Days'] || 'Every Day'}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              {/* GOVT MS OFFICE REGISTRATION & RESULT (GOVT STUDENTS ONLY) */}
              {tab === 'govt' && showGovtTab && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                    <div>
                      <h2 className="text-lg font-bold flex items-center gap-2">
                        <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                        Govt MS Office Registration &amp; Result
                      </h2>
                      <p className="text-xs text-slate-500">
                        Official government registration info, exam result, and certificate collection status.
                      </p>
                    </div>
                    {govtRecord && !downloadDisabledByAdmin && (
                      <div className="flex flex-wrap items-center gap-2">
                        <ExportPdfButton
                          targetRef={govtCardRef}
                          filename={`Govt-MS-Office-${fileSlug}.pdf`}
                          label="Export Result PDF"
                          orientation="portrait"
                        />
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </button>
                      </div>
                    )}
                  </div>

                  {!govtRecord ? (
                    <EmptyState
                      title="Govt MS Office Record Not Linked Yet"
                      description="Your student Type is GOVT, but Admin has not added your matching Govt MS Office registration/result entry yet. Please contact Computer Training Land."
                    />
                  ) : (
                    <article
                      ref={govtCardRef}
                      className="print-sheet max-w-3xl mx-auto rounded-2xl bg-white text-slate-900 border-2 border-indigo-600/30 shadow-md overflow-hidden"
                    >
                      <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-cyan-700 text-white px-6 py-5 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <img
                            src={BRAND_LOGO_URL}
                            alt="CTL"
                            className="w-14 h-14 rounded-xl bg-white p-1 object-contain"
                          />
                          <div>
                            <p className="text-[10px] uppercase tracking-widest text-white/80 font-semibold">
                              Computer Training Land · GOVT Candidate Card
                            </p>
                            <h3 className="font-display text-xl font-bold">
                              Govt MS Office Registration &amp; Result
                            </h3>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-lg bg-white/20 text-xs font-bold">
                          {govtRecord.Status || 'Registered'}
                        </span>
                      </div>

                      <div className="p-6 space-y-6">
                        <div className="flex flex-wrap items-center gap-5 p-4 rounded-xl bg-slate-50 border border-slate-200">
                          {govtRecord['Student Photo'] || student['Student Photo'] ? (
                            <img
                              src={String(govtRecord['Student Photo'] || student['Student Photo'])}
                              alt={govtRecord['Student Name'] || student['Student Name']}
                              className="w-24 h-28 rounded-xl object-cover border-2 border-indigo-300 shadow-sm bg-white shrink-0"
                            />
                          ) : (
                            <div className="w-24 h-28 rounded-xl border border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-slate-400 shrink-0">
                              <User className="w-8 h-8" />
                              <span className="text-[10px] mt-1">Photo</span>
                            </div>
                          )}
                          <div className="flex-1 min-w-[200px] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                              <p className="text-slate-500">Student Name</p>
                              <p className="text-sm font-bold text-slate-900">
                                {govtRecord['Student Name'] || student['Student Name']}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Student ID</p>
                              <p className="font-mono font-bold text-slate-900">
                                {student['Student ID'] || `ROW-${student.rowIndex}`}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Course Registration No</p>
                              <p className="font-mono text-sm font-extrabold text-indigo-700">
                                {govtRecord['Course Registration No'] || 'Pending'}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Registration Institute Name</p>
                              <p className="font-semibold text-slate-900">
                                {govtRecord['Registration Institute Name'] || '—'}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Course Name</p>
                              <p className="font-semibold text-slate-900">
                                {govtRecord['Course Name'] || student['Course Category'] || 'Microsoft Office Application'}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Session / Batch</p>
                              <p className="font-semibold text-slate-900">
                                {govtRecord.Session || '—'}
                                {govtRecord.Batch ? ` · ${govtRecord.Batch}` : ''}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
                            Examination Result &amp; Certificate Details
                          </h4>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                            {[
                              { label: 'Result', val: govtRecord['Result / Grade'] || 'Pending', grade: true },
                              { label: 'Grade Point', val: govtRecord['Grade Point'] || '—', highlight: true },
                              { label: 'Certificate No', val: govtRecord['Certificate No'] || 'Pending' },
                              { label: 'Status', val: govtRecord.Status || 'Registered' },
                            ].map((box) => (
                              <div
                                key={box.label}
                                className={`rounded-xl p-3 border ${
                                  box.grade
                                    ? 'bg-emerald-50 border-emerald-200'
                                    : box.highlight
                                    ? 'bg-indigo-50 border-indigo-200'
                                    : 'bg-slate-50 border-slate-200'
                                }`}
                              >
                                <p className="text-[10px] font-semibold uppercase text-slate-500">{box.label}</p>
                                <p
                                  className={`mt-1 font-mono text-base sm:text-lg font-extrabold break-all ${
                                    box.grade
                                      ? String(box.val).toUpperCase() === 'F' ||
                                        String(box.val).toUpperCase() === 'FAIL'
                                        ? 'text-red-600'
                                        : 'text-emerald-700'
                                      : box.highlight
                                      ? 'text-indigo-700'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {box.val !== '' && box.val !== undefined ? String(box.val) : '—'}
                                </p>
                              </div>
                            ))}
                          </div>
                          {govtRecord.Note && (
                            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
                              <span className="font-semibold text-slate-500 uppercase text-[10px] tracking-wider mr-2">
                                Note:
                              </span>
                              {govtRecord.Note}
                            </div>
                          )}
                        </div>

                        {/* Certificate Taken Status */}
                        {(() => {
                          const takenFlag = String(govtRecord['Certificate Taken'] || '').trim().toLowerCase();
                          const isCertTaken =
                            takenFlag === 'yes' || takenFlag === 'true' || takenFlag === '1' || takenFlag === 'taken';
                          return (
                            <div
                              className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                                isCertTaken
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  : 'bg-amber-50 border-amber-200 text-amber-900'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                    isCertTaken ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
                                  }`}
                                >
                                  {isCertTaken ? (
                                    <CheckCircle2 className="w-5 h-5" />
                                  ) : (
                                    <Clock className="w-5 h-5" />
                                  )}
                                </div>
                                <div>
                                  <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                                    Certificate Taken Status
                                  </p>
                                  <p className="text-sm font-extrabold">
                                    {isCertTaken ? 'Certificate Collected / Taken' : 'Pending Collection'}
                                  </p>
                                </div>
                              </div>
                              {isCertTaken && (
                                <div className="text-xs text-right space-y-0.5">
                                  {govtRecord['Certificate Taken Date'] && (
                                    <p>
                                      <span className="opacity-70">Date:</span>{' '}
                                      <span className="font-mono font-semibold">
                                        {formatReadableDate(govtRecord['Certificate Taken Date'])}
                                      </span>
                                    </p>
                                  )}
                                  {govtRecord['Certificate Receiver'] && (
                                    <p>
                                      <span className="opacity-70">Received By:</span>{' '}
                                      <span className="font-semibold">{govtRecord['Certificate Receiver']}</span>
                                    </p>
                                  )}
                                  {govtRecord['Certificate Handover Note'] && (
                                    <p className="opacity-80">{govtRecord['Certificate Handover Note']}</p>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200">
                          <div>
                            <p className="text-slate-500">Father's Name</p>
                            <p className="font-semibold">{govtRecord["Father's Name"] || student["Father's Name"] || '—'}</p>
                          </div>
                          <div>
                            <p className="text-slate-500">Mother's Name</p>
                            <p className="font-semibold">{govtRecord["Mother's Name"] || student["Mother's Name"] || '—'}</p>
                          </div>
                        </div>

                        <ReceiptFooterAddress />
                      </div>
                    </article>
                  )}
                </div>
              )}

              {/* STUDENT ID CARD (FRONT & BACK WITH DAILY ATTENDANCE QR) */}
              {tab === 'idcard' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                    <h2 className="text-lg font-bold">My Student ID Card</h2>
                    {downloadDisabledByAdmin ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-500">
                        <Lock className="w-3.5 h-3.5" /> Downloads disabled by Admin
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <ExportJpgButton
                          targetRef={idPairRef}
                          filename={`CTL-ID-Card-${fileSlug}.jpg`}
                          label="Export Card as JPG"
                        />
                        <ExportJpgButton
                          targetRef={idFrontRef}
                          filename={`CTL-ID-Front-${fileSlug}.jpg`}
                          label="Front JPG"
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                        />
                        <ExportJpgButton
                          targetRef={idBackRef}
                          filename={`CTL-ID-Back-QR-${fileSlug}.jpg`}
                          label="Back QR JPG"
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                        />
                        <ExportPdfButton
                          targetRef={idPairRef}
                          filename={`CTL-ID-Card-${fileSlug}.pdf`}
                          label="Export as PDF"
                          orientation="landscape"
                          fitSinglePage
                        />
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print
                        </button>
                      </div>
                    )}
                  </div>

                  <div
                    ref={idPairRef}
                    className="print-sheet rounded-2xl bg-white text-slate-900 border border-slate-200 p-6 sm:p-8 flex flex-wrap items-center justify-center gap-6"
                  >
                    <div ref={idFrontRef} className="shrink-0">
                      <StudentIdFrontCard
                        student={student}
                        qrUrl={qrUrl}
                        validUntil={String(student['Course Ending Date'] || '')}
                      />
                    </div>
                    <div ref={idBackRef} className="shrink-0">
                      <StudentIdBackCard student={student} qrUrl={qrUrl} />
                    </div>
                  </div>
                </div>
              )}

              {/* CERTIFICATE (DIRECT ADMIN CONTROL + PASSWORD PDF + CELEBRATION) */}
              {tab === 'certificate' && (
                <div className="space-y-4 relative">
                  {/* Celebration Confetti Burst */}
                  {showCelebration && (
                    <div className="no-print pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
                      {Array.from({ length: 42 }, (_, idx) => {
                        const colors = ['#f59e0b', '#10b981', '#2563eb', '#ec4899', '#8b5cf6', '#06b6d4'];
                        const left = `${(idx * 2.4 + (idx % 5) * 1.1) % 100}%`;
                        const delay = `${(idx % 9) * 0.14}s`;
                        const duration = `${2.8 + (idx % 5) * 0.45}s`;
                        const bg = colors[idx % colors.length];
                        return (
                          <span
                            key={idx}
                            className="ctl-confetti-piece"
                            style={{
                              left,
                              backgroundColor: bg,
                              animationDelay: delay,
                              animationDuration: duration,
                              width: idx % 3 === 0 ? '10px' : '7px',
                              height: idx % 2 === 0 ? '14px' : '8px',
                              borderRadius: idx % 4 === 0 ? '9999px' : '2px',
                            }}
                          />
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                    <div>
                      <h2 className="text-lg font-bold">
                        {hasMultipleCertCourses
                          ? `My Certificates (${certCourses.length} Courses)`
                          : 'My Certificate'}
                      </h2>
                    </div>
                    {canViewCertificate && (
                      downloadDisabledByAdmin ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-500">
                          <Lock className="w-3.5 h-3.5" /> Downloads disabled by Admin
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {isCourseCompleted && (
                            <button
                              type="button"
                              onClick={triggerReplayCelebration}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              Celebrate
                            </button>
                          )}
                          {activeCertView === 'all' && hasMultipleCertCourses ? (
                            <button
                              type="button"
                              disabled={exportingAllCerts}
                              onClick={() => void handleExportAllStudentCertsPdf()}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap shadow-sm"
                            >
                              {exportingAllCerts ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <FileDown className="w-3.5 h-3.5" />
                              )}
                              {exportingAllCerts
                                ? 'Generating PDF…'
                                : `Export All Protected PDF (${certCourses.length})`}
                            </button>
                          ) : (
                            <>
                              <ExportJpgButton
                                targetRef={certRef}
                                filename={`Certificate-${fileSlug}-${(activeSingleCertEntry?.course || 'course').replace(/\s+/g, '_')}.jpg`}
                                label="Export as JPG"
                              />
                              <ExportPdfButton
                                targetRef={certRef}
                                filename={`Certificate-${fileSlug}-${(activeSingleCertEntry?.course || 'course').replace(/\s+/g, '_')}.pdf`}
                                label="Export Protected PDF"
                                orientation="landscape"
                                fitSinglePage
                                password={certPdfPassword || undefined}
                              />
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            {activeCertView === 'all' && hasMultipleCertCourses
                              ? `Print All (${certCourses.length})`
                              : 'Print Certificate'}
                          </button>
                        </div>
                      )
                    )}
                  </div>

                  {canViewCertificate && !downloadDisabledByAdmin && certPdfPassword && (
                    <div className="no-print rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-2.5 text-xs text-blue-800 dark:text-blue-200 flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        PDF is password-protected for your privacy. Use your registered <strong>mobile number</strong> ({certPdfPassword}) to open the downloaded PDF.
                      </span>
                    </div>
                  )}

                  {canViewCertificate && isCourseCompleted && (
                    <div className="no-print rounded-2xl border border-amber-300 dark:border-amber-700/80 bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 dark:from-amber-950/40 dark:via-slate-900 dark:to-emerald-950/30 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-md shrink-0">
                          <Trophy className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
                            Congratulations on Completing Your Course, {student['Student Name']}!
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            You have successfully completed <strong>{student['Course Category'] || 'your course'}</strong> at Computer Training Land. Best wishes for your bright future!
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={triggerReplayCelebration}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-xs font-bold hover:bg-amber-50 shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Replay Celebration
                      </button>
                    </div>
                  )}

                  {canViewCertificate && hasMultipleCertCourses && (
                    <div className="no-print flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCertViewSelection('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          activeCertView === 'all'
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                        }`}
                      >
                        All Certificates ({certCourses.length})
                      </button>
                      {certCourses.map((entry, idx) => (
                        <button
                          key={`student-cert-tab-${idx}`}
                          type="button"
                          onClick={() => setCertViewSelection(String(idx))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            activeCertView === String(idx)
                              ? 'border-[#1A73E8] bg-[#1A73E8] text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                          }`}
                        >
                          {idx + 1}. {entry.course}
                        </button>
                      ))}
                    </div>
                  )}

                  {canViewCertificate ? (
                    <div className="overflow-x-auto pb-2">
                      {activeCertView === 'all' && hasMultipleCertCourses ? (
                        <div className="space-y-6 print:space-y-0">
                          {certCourses.map((entry, idx) => (
                            <div
                              key={`student-all-cert-${idx}`}
                              className={idx < certCourses.length - 1 ? 'print:break-after-page' : ''}
                            >
                              <div className="no-print mx-auto w-[960px] max-w-full mb-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                                <span className="font-semibold text-slate-700 dark:text-slate-200">
                                  Certificate {idx + 1} of {certCourses.length}: {entry.course}
                                </span>
                                <span className="font-mono text-[11px]">{entry.certNo || '—'}</span>
                              </div>
                              <SingleCourseCertificateCard
                                ref={(el) => {
                                  multiCertRefs.current[idx] = el;
                                }}
                                student={student}
                                entry={entry}
                                showPhoto={true}
                                showParents={true}
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        activeSingleCertEntry && (
                          <SingleCourseCertificateCard
                            ref={certRef}
                            student={student}
                            entry={activeSingleCertEntry}
                            showPhoto={true}
                            showParents={true}
                          />
                        )
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 sm:p-10 text-center space-y-4 max-w-lg mx-auto">
                      <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                        <Lock className="w-8 h-8" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        Certificate Locked by Admin
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        Your certificate is controlled by Computer Training Land Admin. Once Admin unlocks your certificate, it will appear here immediately — and exported PDFs will be password-protected using your mobile number.
                      </p>
                      <button
                        type="button"
                        onClick={() => void onRefresh()}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        Refresh Status
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* QUIZZES & RESULTS */}
              {tab === 'quizzes' && (
                <div className="space-y-6">
                  {activeQuiz ? (
                    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveQuiz(null);
                              setLastQuizResult(null);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-1"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" /> Back to Quizzes
                          </button>
                          <h2 className="text-lg font-bold">{activeQuiz.title}</h2>
                          <p className="text-xs text-slate-500">
                            {activeQuiz.questionCount} Questions · {activeQuiz.durationMin} min · Pass {activeQuiz.passScore}%
                          </p>
                        </div>
                      </div>

                      {lastQuizResult && lastQuizResult.quizId === activeQuiz.quizId ? (
                        <div className="space-y-4">
                          <div
                            className={`rounded-2xl p-6 text-center space-y-2 border ${
                              lastQuizResult.status === 'Passed'
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300'
                                : 'bg-red-50 dark:bg-red-950/30 border-red-300'
                            }`}
                          >
                            <Trophy
                              className={`w-10 h-10 mx-auto ${
                                lastQuizResult.status === 'Passed' ? 'text-emerald-600' : 'text-red-600'
                              }`}
                            />
                            <h3 className="text-xl font-bold">
                              {lastQuizResult.status === 'Passed' ? 'Congratulations! You Passed!' : 'Keep Practicing!'}
                            </h3>
                            <p className="font-mono text-2xl font-extrabold">
                              {lastQuizResult.score} / {lastQuizResult.total} ({lastQuizResult.percentage}% · Grade {lastQuizResult.grade})
                            </p>
                          </div>

                          <div className="space-y-3">
                            {lastQuizResult.review.map((rv, idx) => {
                              const isShort = rv.type === 'short';
                              const pending = Boolean(rv.needsReview);
                              return (
                                <div
                                  key={rv.id}
                                  className={`rounded-xl border p-4 text-xs flex items-start gap-2.5 ${
                                    pending
                                      ? 'border-amber-200 bg-amber-50/40 dark:bg-amber-950/20'
                                      : rv.isCorrect
                                      ? 'border-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/20'
                                      : 'border-red-200 bg-red-50/40 dark:bg-red-950/20'
                                  }`}
                                >
                                  {pending ? (
                                    <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                  ) : rv.isCorrect ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                  ) : (
                                    <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                                      {idx + 1}. {rv.question}{' '}
                                      {isShort && (
                                        <span className="ml-1 text-[10px] font-mono text-slate-500">
                                          (Short Answer)
                                        </span>
                                      )}
                                    </p>
                                    {isShort ? (
                                      <div className="mt-1 space-y-0.5 text-slate-600 dark:text-slate-300">
                                        <p>
                                          Your answer:{' '}
                                          <strong>{String(rv.studentAnswer ?? '—')}</strong>
                                        </p>
                                        {pending ? (
                                          <p className="text-amber-700 dark:text-amber-300 font-semibold">
                                            Pending Instructor Review
                                          </p>
                                        ) : rv.isCorrect ? (
                                          <p className="text-emerald-700 font-semibold">
                                            Correct answer!
                                          </p>
                                        ) : (
                                          <p>
                                            Expected answer:{' '}
                                            <strong>{rv.expectedAnswer || '—'}</strong>
                                          </p>
                                        )}
                                      </div>
                                    ) : (
                                      <p className="mt-1 text-slate-600 dark:text-slate-300">
                                        {rv.isCorrect
                                          ? 'Correct answer!'
                                          : `Correct option: ${String.fromCharCode(
                                              65 + rv.correctIndex
                                            )}`}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-5">
                          {activeQuiz.questions.map((q, idx) => (
                            <div
                              key={q.id}
                              className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-semibold">
                                  {idx + 1}. {q.question}
                                </p>
                                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                  {q.type === 'short' ? 'Short Answer' : 'MCQ'}
                                </span>
                              </div>
                              {q.type === 'short' ? (
                                <textarea
                                  rows={2}
                                  value={
                                    typeof quizAnswers[q.id] === 'string'
                                      ? String(quizAnswers[q.id])
                                      : ''
                                  }
                                  onChange={(e) =>
                                    setQuizAnswers((prev) => ({
                                      ...prev,
                                      [q.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Type your answer here…"
                                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0E7490]/40"
                                />
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {q.options.map((opt, optIdx) => {
                                    const selected = quizAnswers[q.id] === optIdx;
                                    return (
                                      <label
                                        key={optIdx}
                                        className={`flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer text-xs transition-colors ${
                                          selected
                                            ? 'border-[#0E7490] bg-cyan-50 dark:bg-cyan-950/40 font-semibold'
                                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                        }`}
                                      >
                                        <input
                                          type="radio"
                                          name={`quiz-${q.id}`}
                                          checked={selected}
                                          onChange={() =>
                                            setQuizAnswers((prev) => ({
                                              ...prev,
                                              [q.id]: optIdx,
                                            }))
                                          }
                                          className="text-[#0E7490]"
                                        />
                                        <span>
                                          <strong>{String.fromCharCode(65 + optIdx)}.</strong> {opt}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          ))}
                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={submittingQuiz}
                              onClick={() => void handleSubmitQuiz()}
                              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-60"
                            >
                              {submittingQuiz && <Loader2 className="w-4 h-4 animate-spin" />}
                              Submit Quiz
                            </button>
                          </div>
                        </div>
                      )}
                    </section>
                  ) : (
                    <>
                      <div className="space-y-3">
                        <h2 className="text-lg font-bold">Available Quizzes</h2>
                        {(portalData?.quizzes?.length || 0) === 0 ? (
                          <EmptyState
                            title="No active quizzes available"
                            description="When your instructor publishes a quiz for your course, it will appear here."
                          />
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {portalData!.quizzes.map((q) => (
                              <article
                                key={q.quizId}
                                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
                              >
                                <div>
                                  <span className="font-mono text-[10px] font-bold text-[#0E7490]">
                                    {q.quizId}
                                  </span>
                                  <h3 className="mt-1 text-sm font-bold">{q.title}</h3>
                                  <p className="mt-1 text-xs text-slate-500">
                                    {q.questionCount} questions · {q.durationMin} min · Pass {q.passScore}%
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveQuiz(q);
                                    setQuizAnswers({});
                                    setLastQuizResult(null);
                                  }}
                                  className="w-full py-2 rounded-xl bg-[#0E7490] hover:bg-cyan-800 text-white text-xs font-semibold"
                                >
                                  Start Quiz
                                </button>
                              </article>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Past results */}
                      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                          <h3 className="text-sm font-bold">
                            My Quiz Results ({portalData?.quizResults?.length || 0})
                          </h3>
                        </div>
                        {(portalData?.quizResults?.length || 0) === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-500">
                            You have not taken any quizzes yet.
                          </div>
                        ) : (
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                                <th className="py-3 px-5">Date</th>
                                <th className="py-3 px-4">Quiz Title</th>
                                <th className="py-3 px-4 text-right">Score</th>
                                <th className="py-3 px-4 text-right">%</th>
                                <th className="py-3 px-4">Grade</th>
                                <th className="py-3 px-5">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                              {portalData!.quizResults
                                .slice()
                                .reverse()
                                .map((res) => (
                                  <tr key={res.rowIndex}>
                                    <td className="py-3 px-5 font-mono">{formatReadableDate(res.Date)}</td>
                                    <td className="py-3 px-4 font-semibold">{res['Quiz Title']}</td>
                                    <td className="py-3 px-4 text-right font-mono">
                                      {res.Score} / {res.Total}
                                    </td>
                                    <td className="py-3 px-4 text-right font-mono">{res.Percentage}%</td>
                                    <td className="py-3 px-4 font-bold">{res.Grade}</td>
                                    <td className="py-3 px-5">
                                      <span
                                        className={`font-bold ${
                                          String(res.Status).toLowerCase() === 'passed'
                                            ? 'text-emerald-600'
                                            : String(res.Status).toLowerCase().includes('pending')
                                            ? 'text-amber-600'
                                            : 'text-red-600'
                                        }`}
                                      >
                                        {res.Status}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        )}
                      </section>
                    </>
                  )}
                </div>
              )}

              {/* COMPUTER TRAINING LAND CONTACT INFO */}
              {tab === 'contact' && (
                <section className="max-w-2xl mx-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
                  <div className="flex items-center gap-4">
                    <img
                      src={BRAND_LOGO_URL}
                      alt="Computer Training Land"
                      className="w-16 h-16 rounded-2xl border border-slate-200 bg-white p-1 object-contain"
                    />
                    <div>
                      <h2 className="font-display text-xl font-bold">
                        Computer Training Land
                      </h2>
                      <p className="text-xs text-slate-500">
                        Skill Development &amp; IT Training Institute · Dinajpur
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-[#0E7490] shrink-0 mt-0.5" />
                    <div className="text-sm font-medium leading-relaxed">
                      <p>{RECEIPT_ADDRESS_BN}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {['01762794404', '01521551330'].map((num) => (
                      <div
                        key={num}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5"
                      >
                        <p className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                          {num}
                        </p>
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:+88${num}`}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            Call Now
                          </a>
                          <a
                            href={`https://wa.me/88${num}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>

                  <ReceiptFooterAddress />
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
