import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Bell,
  Calendar,
  CalendarDays,
  ClipboardCheck,
  Clock,
  CreditCard,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  MessageSquare,
  Phone,
  Printer,
  RefreshCw,
  Search,
  Send,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  ChatMessageRecord,
  GroupMessageRecord,
  TeacherPortalData,
} from '../types';
import {
  formatBatchTimeRange,
  formatReadableDate,
} from '../utils/format';
import {
  BRAND_LOGO_URL,
  RECEIPT_ADDRESS_BN,
  RECEIPT_CONTACT_BN,
} from '../utils/image';
import {
  fetchGroupMessagesFromGas,
  fetchTeacherMessagesFromGas,
  sendGroupMessageToGas,
  sendTeacherMessageToGas,
} from '../services/gasApi';
import { TeacherCalendarView } from './TeacherCalendarView';
import {
  encodeTeacherQrPayload,
  TeacherIdBackCard,
  TeacherIdFrontCard,
} from './TeacherIdCardPanel';
import { ExportJpgButton, ExportPdfButton } from './ReceiptChrome';
import { EmptyState } from './ui';
import {
  DashboardNotificationStrip,
  NotificationBell,
  type AppNotificationItem,
} from './NotificationCenter';

type TeacherTab =
  | 'dashboard'
  | 'calendar'
  | 'idcard'
  | 'attendance'
  | 'students'
  | 'chat'
  | 'groupchat'
  | 'notices'
  | 'contact';

const NAV_ITEMS: Array<{
  id: TeacherTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'calendar', label: 'My Calendar', icon: CalendarDays },
  { id: 'idcard', label: 'My ID Card', icon: CreditCard },
  { id: 'attendance', label: 'My Attendance', icon: ClipboardCheck },
  { id: 'students', label: 'My Students', icon: Users },
  { id: 'chat', label: 'Student Chats', icon: MessageSquare },
  { id: 'groupchat', label: 'Group Chat', icon: MessageCircle },
  { id: 'notices', label: 'Notices', icon: Bell },
  { id: 'contact', label: 'Contact CTL', icon: Phone },
];

type TeacherStudentThreadTarget = {
  key: string;
  rowIndex?: number;
  studentId: string;
  studentName: string;
  course: string;
};

export function TeacherPortalView({
  username,
  data,
  loading,
  webAppUrl,
  sessionToken,
  onNotify,
  onRefresh,
  onLogout,
}: {
  username: string;
  data: TeacherPortalData | null;
  loading: boolean;
  webAppUrl: string;
  sessionToken: string;
  onNotify?: (kind: 'success' | 'error' | 'info', msg: string) => void;
  onRefresh: () => void;
  onLogout: () => void;
}) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAllTeachers, setShowAllTeachers] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const idPairRef = useRef<HTMLDivElement>(null);
  const idFrontRef = useRef<HTMLDivElement>(null);
  const idBackRef = useRef<HTMLDivElement>(null);

  // Teacher-to-student direct chat state
  const [directMessages, setDirectMessages] = useState<ChatMessageRecord[]>([]);
  const [selectedStudentKey, setSelectedStudentKey] = useState<string>('');
  const [chatSearch, setChatSearch] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [refreshingChat, setRefreshingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Admin-controlled group chat state
  const [groupMessages, setGroupMessages] = useState<GroupMessageRecord[]>([]);
  const [groupEnabled, setGroupEnabled] = useState(false);
  const [groupDraft, setGroupDraft] = useState('');
  const [sendingGroup, setSendingGroup] = useState(false);
  const [refreshingGroup, setRefreshingGroup] = useState(false);
  const groupEndRef = useRef<HTMLDivElement>(null);

  const teacher = data?.teacher || null;
  useEffect(() => {
    if (!teacher) {
      setQrUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(encodeTeacherQrPayload(teacher), {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [teacher]);

  const attStats = useMemo(() => {
    const list = data?.attendance || [];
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
  }, [data?.attendance]);

  const displayedTeachers = useMemo(() => {
    if (!data) return [];
    if (showAllTeachers || !teacher) return data.teachers;
    return [teacher];
  }, [data, showAllTeachers, teacher]);

  const batchRange = teacher
    ? formatBatchTimeRange(teacher['Batch Start Time'], teacher['Batch End Time'])
    : '';

  // Sync direct messages & group chat from teacher portal payload
  useEffect(() => {
    setDirectMessages(Array.isArray(data?.messages) ? data.messages : []);
  }, [data?.messages]);

  useEffect(() => {
    if (data?.groupChat) {
      setGroupEnabled(Boolean(data.groupChat.enabled));
      setGroupMessages(Array.isArray(data.groupChat.messages) ? data.groupChat.messages : []);
    } else {
      setGroupEnabled(false);
      setGroupMessages([]);
    }
  }, [data?.groupChat]);

  // Poll direct student messages every 15s while chat tab is open
  useEffect(() => {
    if (activeTab !== 'chat' || !webAppUrl || !sessionToken) return;
    const id = window.setInterval(() => {
      void fetchTeacherMessagesFromGas(webAppUrl, sessionToken)
        .then((res) => {
          if (Array.isArray(res.messages)) setDirectMessages(res.messages);
        })
        .catch(() => undefined);
    }, 15000);
    return () => window.clearInterval(id);
  }, [activeTab, webAppUrl, sessionToken]);

  // Poll group chat every 15s while groupchat tab is open
  useEffect(() => {
    if (activeTab !== 'groupchat' || !webAppUrl || !sessionToken) return;
    const id = window.setInterval(() => {
      void fetchGroupMessagesFromGas(webAppUrl, sessionToken)
        .then((res) => {
          setGroupEnabled(Boolean(res.enabled));
          if (Array.isArray(res.messages)) setGroupMessages(res.messages);
        })
        .catch(() => undefined);
    }, 15000);
    return () => window.clearInterval(id);
  }, [activeTab, webAppUrl, sessionToken]);

  const studentTargets = useMemo<TeacherStudentThreadTarget[]>(() => {
    const map = new Map<string, TeacherStudentThreadTarget>();
    (data?.students || []).forEach((st, idx) => {
      const sid = String(st['Student ID'] || '').trim();
      const srow = st.rowIndex;
      const key = sid || (srow ? `ROW-${srow}` : `IDX-${idx}`);
      map.set(key, {
        key,
        rowIndex: srow,
        studentId: sid,
        studentName: String(st['Student Name'] || 'Student'),
        course: String(st['Course Category'] || ''),
      });
    });
    return Array.from(map.values());
  }, [data?.students]);

  useEffect(() => {
    if (!selectedStudentKey && studentTargets.length > 0) {
      setSelectedStudentKey(studentTargets[0].key);
    }
  }, [selectedStudentKey, studentTargets]);

  function getMessageStudentKey(m: ChatMessageRecord): string {
    const sid = String(m['Student ID'] || '').trim();
    const srow = String(m['Student Row'] || '').trim();
    if (sid) return sid;
    if (srow) return `ROW-${srow}`;
    return '';
  }

  const messagesByStudent = useMemo(() => {
    const grouped = new Map<string, ChatMessageRecord[]>();
    directMessages.forEach((m) => {
      const sid = String(m['Student ID'] || '').trim();
      const srow = String(m['Student Row'] || '').trim();
      const target = studentTargets.find(
        (t) =>
          (sid && t.studentId === sid) ||
          (srow && t.rowIndex !== undefined && String(t.rowIndex) === srow)
      );
      const key = target ? target.key : getMessageStudentKey(m);
      if (!key) return;
      const arr = grouped.get(key) || [];
      arr.push(m);
      grouped.set(key, arr);
    });
    return grouped;
  }, [directMessages, studentTargets]);

  const filteredTargets = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    const list = q
      ? studentTargets.filter(
          (t) =>
            t.studentName.toLowerCase().includes(q) ||
            t.studentId.toLowerCase().includes(q) ||
            t.course.toLowerCase().includes(q)
        )
      : studentTargets;
    return [...list].sort((a, b) => {
      const aMsgs = messagesByStudent.get(a.key) || [];
      const bMsgs = messagesByStudent.get(b.key) || [];
      const aLast = aMsgs.length > 0 ? String(aMsgs[aMsgs.length - 1].Timestamp || '') : '';
      const bLast = bMsgs.length > 0 ? String(bMsgs[bMsgs.length - 1].Timestamp || '') : '';
      if (aLast !== bLast) return bLast.localeCompare(aLast);
      return a.studentName.localeCompare(b.studentName);
    });
  }, [studentTargets, chatSearch, messagesByStudent]);

  const activeTarget = useMemo(
    () => studentTargets.find((t) => t.key === selectedStudentKey) || null,
    [studentTargets, selectedStudentKey]
  );

  const activeThreadMessages = useMemo(
    () => (activeTarget ? messagesByStudent.get(activeTarget.key) || [] : []),
    [activeTarget, messagesByStudent]
  );

  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeTab, activeThreadMessages.length, selectedStudentKey]);

  useEffect(() => {
    if (activeTab === 'groupchat') {
      groupEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeTab, groupMessages.length]);

  async function handleRefreshDirectChat() {
    setRefreshingChat(true);
    try {
      const res = await fetchTeacherMessagesFromGas(webAppUrl, sessionToken);
      setDirectMessages(res.messages || []);
    } catch (err) {
      onNotify?.(
        'error',
        err instanceof Error ? err.message : 'Failed to refresh student chats.'
      );
    } finally {
      setRefreshingChat(false);
    }
  }

  async function handleSendDirectMessage() {
    if (!activeTarget || !chatDraft.trim()) return;
    setSendingChat(true);
    try {
      const res = await sendTeacherMessageToGas(webAppUrl, sessionToken, {
        studentRow: activeTarget.rowIndex,
        studentId: activeTarget.studentId,
        studentName: activeTarget.studentName,
        message: chatDraft.trim(),
      });
      if (res.message) {
        setDirectMessages((prev) => [...prev, res.message]);
      } else {
        await handleRefreshDirectChat();
      }
      setChatDraft('');
    } catch (err) {
      onNotify?.(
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
      setGroupMessages(res.messages || []);
    } catch (err) {
      onNotify?.(
        'error',
        err instanceof Error ? err.message : 'Failed to refresh group chat.'
      );
    } finally {
      setRefreshingGroup(false);
    }
  }

  async function handleSendGroupMessage() {
    const text = groupDraft.trim();
    if (!text || !groupEnabled) return;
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
      onNotify?.(
        'error',
        err instanceof Error ? err.message : 'Failed to send group message.'
      );
    } finally {
      setSendingGroup(false);
    }
  }

  function openStudentChat(targetKey: string) {
    setSelectedStudentKey(targetKey);
    setActiveTab('chat');
  }

  const studentIncomingMsgs = useMemo(
    () =>
      directMessages.filter(
        (m) => String(m['Sender Role'] || '').toLowerCase() === 'student'
      ),
    [directMessages]
  );

  const teacherNotifications = useMemo<AppNotificationItem[]>(() => {
    const items: AppNotificationItem[] = [];
    if (studentIncomingMsgs.length > 0) {
      const latest = studentIncomingMsgs[studentIncomingMsgs.length - 1];
      items.push({
        id: `t-chat-${latest.rowIndex}-${latest.Timestamp}`,
        kind: 'chat',
        priority: 'important',
        title: `Student message: ${latest['Student Name'] || 'Student'}`,
        message: String(latest.Message || ''),
        date: String(latest.Timestamp || '').slice(0, 10),
        tag: 'Student Chat',
        onSelect: () => {
          const sid = String(latest['Student ID'] || '').trim();
          const srow = String(latest['Student Row'] || '').trim();
          const found = studentTargets.find(
            (t) =>
              (sid && t.studentId === sid) ||
              (srow && t.rowIndex !== undefined && String(t.rowIndex) === srow)
          );
          if (found) setSelectedStudentKey(found.key);
          setActiveTab('chat');
        },
      });
    }
    if (batchRange && teacher) {
      items.push({
        id: `teacher-sched-${teacher.rowIndex}-${batchRange}`,
        kind: 'schedule',
        priority: 'normal',
        title: `Your Class Timing: ${batchRange}`,
        message: `${teacher['Assigned Course'] || 'Assigned Batch'} · ${teacher['Batch Days'] || 'Every day'} · ${teacher['Room / Lab'] || 'Main Lab'}`,
        tag: 'Schedule',
        onSelect: () => setActiveTab('calendar'),
      });
    }
    (data?.notices || [])
      .slice()
      .reverse()
      .forEach((n) => {
        const pr = String(n.Priority || 'Normal').toLowerCase();
        items.push({
          id: `t-notice-${n.rowIndex}-${n.Date}-${n.Title}`,
          kind: 'notice',
          priority: pr === 'urgent' ? 'urgent' : pr === 'important' ? 'important' : 'normal',
          title: n.Title || 'Notice',
          message: n.Message || '',
          date: n.Date,
          tag: n.Priority || 'Notice',
          onSelect: () => setActiveTab('notices'),
        });
      });
    if (attStats.absent > 0) {
      items.push({
        id: `t-att-abs-${attStats.absent}`,
        kind: 'alert',
        priority: 'important',
        title: `Attendance Notice: ${attStats.absent} absent day${attStats.absent === 1 ? '' : 's'}`,
        message: `Current attendance rate is ${attStats.rate}% (${attStats.present + attStats.late}/${attStats.total}).`,
        tag: 'Attendance',
        onSelect: () => setActiveTab('attendance'),
      });
    }
    return items;
  }, [batchRange, teacher, data?.notices, attStats, studentIncomingMsgs, studentTargets]);

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
        <img
          src={BRAND_LOGO_URL}
          alt="Computer Training Land"
          className="w-10 h-10 rounded-xl bg-white p-0.5 object-contain border border-slate-200 shrink-0"
        />
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            Teacher Portal
          </h1>
          <p className="text-[11px] text-slate-500 truncate">
            Computer Training Land
          </p>
        </div>
      </div>

      {/* Teacher quick card */}
      <div className="p-3 m-3 rounded-xl bg-gradient-to-br from-blue-50 to-teal-50 dark:from-slate-800 dark:to-slate-800/70 border border-blue-100 dark:border-slate-700">
        <div className="flex items-center gap-2.5">
          {teacher?.['Teacher Photo'] ? (
            <img
              src={teacher['Teacher Photo']}
              alt={teacher['Teacher Name']}
              className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#2186F5] text-white flex items-center justify-center font-bold text-sm shrink-0">
              {(teacher?.['Teacher Name'] || username || 'T').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
              {teacher?.['Teacher Name'] || username}
            </p>
            <p className="text-[10px] font-medium text-teal-700 dark:text-teal-400 truncate">
              {teacher?.['Assigned Course'] || 'Faculty Member'}
            </p>
          </div>
        </div>
        {batchRange && (
          <div className="mt-2 pt-2 border-t border-blue-200/60 dark:border-slate-700 flex items-center gap-1.5 text-[10px] font-semibold text-blue-800 dark:text-blue-300">
            <Clock className="w-3 h-3 shrink-0" />
            <span>{batchRange}</span>
          </div>
        )}
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#2186F5] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
              {item.id === 'notices' && data && data.notices.length > 0 && (
                <span
                  className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    active ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {data.notices.length}
                </span>
              )}
              {item.id === 'chat' && studentIncomingMsgs.length > 0 && (
                <span
                  className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    active ? 'bg-white/25 text-white' : 'bg-teal-100 text-teal-800'
                  }`}
                >
                  {studentIncomingMsgs.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Sync Schedule
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full shadow-2xl z-10 flex flex-col">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-sm sm:text-base font-bold truncate">
              {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <NotificationBell
              panelKey={`teacher_${teacher?.rowIndex || username || 'guest'}`}
              items={teacherNotifications}
              label="Teacher Notifications"
            />
            <span className="hidden sm:inline font-medium">
              {teacher?.['Teacher ID'] ? `ID: ${teacher['Teacher ID']} · ` : ''}
              Teacher Role
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
          {loading && !data ? (
            <div className="py-20 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-[#2186F5]" />
              Loading your Teacher Portal…
            </div>
          ) : !data ? (
            <EmptyState
              title="Unable to load teacher portal data"
              description="Please tap Sync Schedule or verify that your updated Code.gs is deployed."
            />
          ) : activeTab === 'dashboard' ? (
            <div className="space-y-5">
              {/* Welcome Banner */}
              <section className="rounded-2xl bg-gradient-to-r from-[#0E7490] to-[#1D4ED8] text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
                <div className="flex items-center gap-4 min-w-0">
                  {teacher?.['Teacher Photo'] ? (
                    <img
                      src={teacher['Teacher Photo']}
                      alt={teacher['Teacher Name']}
                      className="w-16 h-16 rounded-2xl object-cover border-2 border-white/60 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center font-display text-2xl font-bold shrink-0">
                      {(teacher?.['Teacher Name'] || username || 'T').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs text-white/80">Welcome back, Instructor</p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold truncate">
                      {teacher?.['Teacher Name'] || username}
                    </h2>
                    <p className="text-xs text-white/85 mt-0.5">
                      {teacher?.['Assigned Course'] || 'Faculty Member'}
                      {teacher?.['Teacher ID'] ? ` · ID: ${teacher['Teacher ID']}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-start sm:items-end gap-1">
                  <span className="px-3 py-1 rounded-xl bg-white/20 text-xs font-bold">
                    {batchRange || 'Schedule Pending'}
                  </span>
                  <span className="text-[11px] text-white/80">
                    {teacher?.['Room / Lab'] || 'Main Lab'} · {teacher?.['Batch Days'] || 'Every day'}
                  </span>
                </div>
              </section>

              <DashboardNotificationStrip
                panelTitle="Teacher Notifications"
                items={teacherNotifications}
                maxItems={3}
              />

              {/* KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('students')}
                  className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-blue-400 transition-colors"
                >
                  <p className="text-xs text-slate-500">My Students</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#1D4ED8]">
                    {data.students.length}
                  </p>
                  <p className="text-[10px] text-slate-400">Assigned course roster</p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('attendance')}
                  className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-teal-400 transition-colors"
                >
                  <p className="text-xs text-slate-500">Attendance Rate</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#0E7490]">
                    {attStats.rate}%
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {attStats.present + attStats.late}/{attStats.total} days logged
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('notices')}
                  className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-amber-400 transition-colors"
                >
                  <p className="text-xs text-slate-500">Active Notices</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-amber-600">
                    {data.notices.length}
                  </p>
                  <p className="text-[10px] text-slate-400">From Admin desk</p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-emerald-400 transition-colors"
                >
                  <p className="text-xs text-slate-500">Student Chats</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-emerald-600">
                    {directMessages.length}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {studentIncomingMsgs.length} from students
                  </p>
                </button>
              </div>

              {/* Faculty Profile & Schedule + Quick Actions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <User className="w-4 h-4 text-[#0E7490]" />
                      Faculty Profile &amp; Schedule
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('idcard')}
                      className="text-xs font-semibold text-[#2186F5] hover:underline"
                    >
                      View ID Card
                    </button>
                  </div>
                  {teacher ? (
                    <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {[
                        { label: 'Teacher ID', val: teacher['Teacher ID'] || '—', mono: true },
                        { label: 'Assigned Course', val: teacher['Assigned Course'] || 'Not assigned' },
                        { label: 'Batch Timing', val: batchRange || 'Not scheduled', mono: true },
                        { label: 'Batch Days', val: teacher['Batch Days'] || 'Every day' },
                        { label: 'Room / Lab', val: teacher['Room / Lab'] || 'Main Lab' },
                        { label: 'Phone', val: teacher.Phone || '—', mono: true },
                      ].map((row) => (
                        <div key={row.label} className="py-2 flex justify-between gap-3">
                          <dt className="text-slate-500">{row.label}</dt>
                          <dd className={`font-semibold text-right ${row.mono ? 'font-mono' : ''}`}>
                            {row.val}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Contact Admin to link your Teachers sheet record so your full schedule appears here.
                    </p>
                  )}
                </section>

                <section className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'calendar' as TeacherTab, label: 'My Calendar', sub: 'Batch timetable', icon: CalendarDays, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40' },
                    { id: 'students' as TeacherTab, label: 'My Students', sub: `${data.students.length} enrolled`, icon: Users, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40' },
                    { id: 'chat' as TeacherTab, label: 'Student Chats', sub: '1-to-1 messaging', icon: MessageSquare, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/40' },
                    {
                      id: 'groupchat' as TeacherTab,
                      label: 'Group Chat',
                      sub: groupEnabled ? `${groupMessages.length} messages` : 'Paused by Admin',
                      icon: MessageCircle,
                      color: groupEnabled ? 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/40' : 'text-slate-500 bg-slate-100 dark:bg-slate-800',
                    },
                    { id: 'attendance' as TeacherTab, label: 'My Attendance', sub: `${attStats.rate}% rate`, icon: ClipboardCheck, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
                    { id: 'idcard' as TeacherTab, label: 'My ID Card', sub: 'QR & Export', icon: CreditCard, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/40' },
                  ].map((q) => {
                    const Icon = q.icon;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setActiveTab(q.id)}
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

              {/* Students Preview with Quick Message */}
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold">Students in My Course</h3>
                    <p className="text-[11px] text-slate-500">
                      Quickly message any student assigned to your batch
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('students')}
                    className="text-xs font-semibold text-[#0E7490] hover:underline"
                  >
                    View All ({data.students.length})
                  </button>
                </div>
                {studentTargets.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      title="No students matched yet"
                      description="Students enrolled in your assigned course will appear here."
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {studentTargets.slice(0, 6).map((st) => {
                      const msgCount = (messagesByStudent.get(st.key) || []).length;
                      return (
                        <div
                          key={st.key}
                          className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {st.studentName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              <span className="font-mono">{st.studentId || '—'}</span>
                              {st.course ? ` · ${st.course}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openStudentChat(st.key)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[11px] font-semibold shrink-0"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Message{msgCount > 0 ? ` (${msgCount})` : ''}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          ) : activeTab === 'calendar' ? (
            <div className="space-y-4">
              <DashboardNotificationStrip
                panelTitle="Teacher Notifications"
                items={teacherNotifications}
                maxItems={3}
              />
              {/* My Timing Summary Cards */}
              {teacher && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                    <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#2186F5]" />
                      Assigned Course
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {teacher['Assigned Course'] || 'Not assigned yet'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                    <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-teal-600" />
                      Batch Timing
                    </p>
                    <p className="mt-1 text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                      {batchRange || 'Not scheduled yet'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                    <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-600" />
                      Class Days
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {teacher['Batch Days'] || 'Every day'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                    <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                      Room / Lab
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {teacher['Room / Lab'] || 'Main Lab'}
                    </p>
                  </div>
                </div>
              )}

              {data.teachers.length > 1 && (
                <div className="flex justify-end">
                  <div className="inline-flex p-0.5 rounded-xl bg-slate-200/70 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setShowAllTeachers(false)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        !showAllTeachers
                          ? 'bg-white dark:bg-slate-900 text-[#2186F5] shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      My Schedule Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAllTeachers(true)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        showAllTeachers
                          ? 'bg-white dark:bg-slate-900 text-[#2186F5] shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      All Teachers ({data.teachers.length})
                    </button>
                  </div>
                </div>
              )}

              <TeacherCalendarView
                teachers={displayedTeachers}
                courses={data.courses}
                courseColors={data.courseColors}
                readOnly
                highlightTeacherRow={teacher?.rowIndex}
                title={showAllTeachers ? 'Institute Teacher Calendar' : 'My Batch Timing Calendar'}
                subtitle="Your assigned class dates, batch timings, weekly days, and room/lab."
              />
            </div>
          ) : activeTab === 'idcard' ? (
            <div className="space-y-4">
              {!teacher ? (
                <EmptyState
                  title="Teacher profile not linked"
                  description="Ask Computer Training Land Admin to link your profile in the Teachers tab so your Faculty ID card can be generated."
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Show the back QR code at the office desk to log daily teacher attendance.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <ExportJpgButton
                        targetRef={idFrontRef}
                        filename={`Teacher-ID-Front-${teacher['Teacher ID'] || teacher.rowIndex}.jpg`}
                        label="Export Front JPG"
                      />
                      <ExportJpgButton
                        targetRef={idBackRef}
                        filename={`Teacher-ID-Back-${teacher['Teacher ID'] || teacher.rowIndex}.jpg`}
                        label="Export Back JPG"
                      />
                      <ExportPdfButton
                        targetRef={idPairRef}
                        filename={`Teacher-ID-${teacher['Teacher ID'] || teacher.rowIndex}.pdf`}
                        label="Export PDF"
                        orientation="landscape"
                        fitSinglePage
                      />
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E7490] hover:bg-teal-800 text-white text-xs font-semibold"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto pb-2">
                    <div
                      ref={idPairRef}
                      className="print-sheet mx-auto w-fit flex flex-col sm:flex-row items-center justify-center gap-6 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800"
                    >
                      <div ref={idFrontRef} className="shrink-0">
                        <TeacherIdFrontCard teacher={teacher} qrUrl={qrUrl} />
                      </div>
                      <div ref={idBackRef} className="shrink-0">
                        <TeacherIdBackCard teacher={teacher} qrUrl={qrUrl} />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : activeTab === 'attendance' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                  <p className="text-xs text-slate-500">Attendance Rate</p>
                  <p className="text-2xl font-bold text-[#0E7490] mt-1">{attStats.rate}%</p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900 p-4">
                  <p className="text-xs text-emerald-700">Present</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">{attStats.present}</p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 p-4">
                  <p className="text-xs text-amber-700">Late</p>
                  <p className="text-2xl font-bold text-amber-700 mt-1">{attStats.late}</p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 p-4">
                  <p className="text-xs text-red-700">Absent</p>
                  <p className="text-2xl font-bold text-red-700 mt-1">{attStats.absent}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                {!data.attendance || data.attendance.length === 0 ? (
                  <div className="p-8">
                    <EmptyState
                      title="No attendance records yet"
                      description="Your daily QR check-ins and office attendance logs will appear here."
                    />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="py-3 px-4 font-medium">Date</th>
                          <th className="py-3 px-4 font-medium">Course</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium">Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {[...data.attendance]
                          .sort((a, b) =>
                            `${b.Date || ''} ${b.Timestamp || ''}`.localeCompare(
                              `${a.Date || ''} ${a.Timestamp || ''}`
                            )
                          )
                          .map((a) => (
                            <tr key={a.rowIndex}>
                              <td className="py-3 px-4 font-mono whitespace-nowrap">
                                {formatReadableDate(a.Date)}
                              </td>
                              <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                                {a['Assigned Course'] || teacher?.['Assigned Course'] || '—'}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded font-semibold text-[11px] ${
                                    a.Status === 'Present'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : a.Status === 'Late'
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-red-50 text-red-700'
                                  }`}
                                >
                                  {a.Status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-slate-500">{a.Note || '—'}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'students' ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">Students in My Course</h3>
                  <p className="text-xs text-slate-500">
                    {data.students.length} student{data.students.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              {data.students.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    title="No students matched"
                    description="Students enrolled in your assigned course will appear here."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">ID</th>
                        <th className="py-2.5 px-4 font-semibold">Student Name</th>
                        <th className="py-2.5 px-4 font-semibold">Course</th>
                        <th className="py-2.5 px-4 font-semibold">Batch Time</th>
                        <th className="py-2.5 px-4 font-semibold">Mobile</th>
                        <th className="py-2.5 px-4 font-semibold">Status</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.students.map((st, idx) => {
                        const sid = String(st['Student ID'] || '').trim();
                        const targetKey = sid || (st.rowIndex ? `ROW-${st.rowIndex}` : `IDX-${idx}`);
                        return (
                          <tr key={st.rowIndex || idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                            <td className="py-2.5 px-4 font-mono">{st['Student ID'] || '—'}</td>
                            <td className="py-2.5 px-4 font-semibold">{st['Student Name']}</td>
                            <td className="py-2.5 px-4 text-teal-700 dark:text-teal-400">
                              {st['Course Category'] || '—'}
                            </td>
                            <td className="py-2.5 px-4 font-mono">
                              {formatBatchTimeRange(st['Batch Start Time'], st['Batch End Time']) || '—'}
                            </td>
                            <td className="py-2.5 px-4 font-mono">
                              {st['Mobile Number'] ? (
                                <a
                                  href={`tel:${st['Mobile Number']}`}
                                  className="text-[#2186F5] hover:underline"
                                >
                                  {st['Mobile Number']}
                                </a>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-2.5 px-4">{st['Student Status'] || 'Active'}</td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => openStudentChat(targetKey)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[11px] font-semibold"
                              >
                                <MessageSquare className="w-3 h-3" />
                                Message
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : activeTab === 'chat' ? (
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-11rem)] min-h-[500px] shadow-sm">
              {/* Student Conversation List */}
              <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 flex flex-col min-h-0">
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                      My Students ({studentTargets.length})
                    </h3>
                    <button
                      type="button"
                      disabled={refreshingChat}
                      onClick={() => void handleRefreshDirectChat()}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-50"
                      title="Refresh chats"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshingChat ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={chatSearch}
                      onChange={(e) => setChatSearch(e.target.value)}
                      placeholder="Search student…"
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#0E7490]/30"
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredTargets.length === 0 ? (
                    <p className="p-5 text-xs text-slate-400 text-center">
                      No assigned students found.
                    </p>
                  ) : (
                    filteredTargets.map((st) => {
                      const msgs = messagesByStudent.get(st.key) || [];
                      const last = msgs.length > 0 ? msgs[msgs.length - 1] : null;
                      const active = st.key === selectedStudentKey;
                      return (
                        <button
                          key={st.key}
                          type="button"
                          onClick={() => setSelectedStudentKey(st.key)}
                          className={`w-full text-left px-3.5 py-3 transition-colors ${
                            active
                              ? 'bg-teal-50 dark:bg-teal-950/50 border-l-4 border-[#0E7490]'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {st.studentName}
                            </p>
                            {msgs.length > 0 && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200">
                                {msgs.length}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 truncate mt-0.5">
                            {last ? String(last.Message || '') : `${st.studentId || st.course || 'Start a conversation'}`}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Active Thread */}
              <div className="md:col-span-8 flex flex-col min-h-0">
                {!activeTarget ? (
                  <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-400">
                    Select a student from the left to view or send direct messages.
                  </div>
                ) : (
                  <>
                    <div className="px-4 py-3 bg-gradient-to-r from-[#0E7490] to-[#1D4ED8] text-white flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{activeTarget.studentName}</p>
                        <p className="text-[11px] text-white/80 truncate">
                          {activeTarget.studentId ? `ID: ${activeTarget.studentId} · ` : ''}
                          {activeTarget.course || 'Assigned student'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={refreshingChat}
                        onClick={() => void handleRefreshDirectChat()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold shrink-0 disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${refreshingChat ? 'animate-spin' : ''}`} />
                        Refresh
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/40">
                      {activeThreadMessages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-2">
                          <MessageSquare className="w-8 h-8 text-slate-300" />
                          <p>No messages yet with {activeTarget.studentName}.</p>
                        </div>
                      ) : (
                        activeThreadMessages.map((m) => {
                          const role = String(m['Sender Role'] || '').toLowerCase();
                          const isTeacher = role === 'teacher';
                          const isAdmin = role === 'admin';
                          return (
                            <div
                              key={m['Message ID'] || m.rowIndex}
                              className={`flex ${isTeacher ? 'justify-end' : 'justify-start'}`}
                            >
                              <div
                                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm shadow-sm ${
                                  isTeacher
                                    ? 'bg-[#0E7490] text-white rounded-br-sm'
                                    : isAdmin
                                    ? 'bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                                }`}
                              >
                                {!isTeacher && (
                                  <div className="flex items-center gap-1.5 mb-0.5">
                                    <span
                                      className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                        isAdmin
                                          ? 'bg-blue-600 text-white'
                                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                      }`}
                                    >
                                      {isAdmin ? 'Admin' : 'Student'}
                                    </span>
                                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                      {m['Sender Name'] || (isAdmin ? 'Admin' : activeTarget.studentName)}
                                    </span>
                                  </div>
                                )}
                                <p className="whitespace-pre-wrap leading-relaxed">{m.Message}</p>
                                <p className={`mt-1 text-[10px] ${isTeacher ? 'text-white/75 text-right' : 'text-slate-400'}`}>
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
                        void handleSendDirectMessage();
                      }}
                      className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={chatDraft}
                        onChange={(e) => setChatDraft(e.target.value)}
                        maxLength={2000}
                        placeholder={`Reply to ${activeTarget.studentName}…`}
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0E7490]/40"
                      />
                      <button
                        type="submit"
                        disabled={sendingChat || !chatDraft.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0E7490] hover:bg-cyan-800 text-white text-xs font-bold disabled:opacity-50"
                      >
                        {sendingChat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        <span className="hidden sm:inline">Send</span>
                      </button>
                    </form>
                  </>
                )}
              </div>
            </section>
          ) : activeTab === 'groupchat' ? (
            <section className="max-w-3xl mx-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col h-[calc(100vh-11rem)] min-h-[480px] shadow-sm">
              <div className="px-5 py-3.5 bg-gradient-to-r from-[#1D4ED8] to-[#0E7490] text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold truncate">Student Group Chat</h2>
                    <p className="text-[11px] text-white/80">
                      {groupEnabled
                        ? 'Admin-moderated group room for students, teachers & admin'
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
                  <span>Group Chat is currently paused by Admin. Posting is disabled until Admin enables it.</span>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50/70 dark:bg-slate-950/40">
                {groupMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2">
                    <Users className="w-10 h-10 text-slate-300" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      {groupEnabled ? 'No messages yet' : 'Group Chat is paused'}
                    </p>
                    <p className="text-xs text-slate-500 max-w-sm">
                      {groupEnabled
                        ? 'Post an update or welcome message for your students!'
                        : 'Messages will appear here once Admin opens the group chat.'}
                    </p>
                  </div>
                ) : (
                  groupMessages.map((m) => {
                    const role = String(m['Sender Role'] || 'Student').toLowerCase();
                    const isMe =
                      role === 'teacher' &&
                      ((teacher?.['Teacher ID'] && String(m['Sender ID'] || '') === String(teacher['Teacher ID'])) ||
                        (teacher?.['Teacher Name'] && String(m['Sender Name'] || '') === String(teacher['Teacher Name'])));
                    const isAdmin = role === 'admin';
                    const isTeacher = role === 'teacher';
                    return (
                      <div
                        key={m['Message ID'] || m.rowIndex}
                        className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm shadow-sm ${
                            isMe
                              ? 'bg-[#0E7490] text-white rounded-br-sm'
                              : isAdmin
                              ? 'bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                              : isTeacher
                              ? 'bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                          }`}
                        >
                          {!isMe && (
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
                            </div>
                          )}
                          <p className="whitespace-pre-wrap leading-relaxed">{m.Message}</p>
                          <p className={`mt-1 text-[10px] ${isMe ? 'text-white/75 text-right' : 'text-slate-400'}`}>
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
                  void handleSendGroupMessage();
                }}
                className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={groupDraft}
                  onChange={(e) => setGroupDraft(e.target.value)}
                  disabled={!groupEnabled}
                  maxLength={2000}
                  placeholder={
                    groupEnabled
                      ? 'Send a message to the student group…'
                      : 'Group chat is paused by Admin'
                  }
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/40 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={sendingGroup || !groupEnabled || !groupDraft.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {sendingGroup ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </section>
          ) : activeTab === 'notices' ? (
            <div className="space-y-3">
              {data.notices.length === 0 ? (
                <EmptyState
                  title="No active notices"
                  description="Announcements posted by Computer Training Land Admin will appear here."
                />
              ) : (
                data.notices.map((n) => (
                  <article
                    key={n.rowIndex}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {n.Title}
                      </h3>
                      <span className="text-[11px] font-mono text-slate-500">
                        {formatReadableDate(n.Date || n.Timestamp)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {n.Message}
                    </p>
                    <div className="text-[11px] text-slate-400">
                      Audience: {n.Audience || 'All'} · Priority: {n.Priority || 'Normal'}
                    </div>
                  </article>
                ))
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <img
                    src={BRAND_LOGO_URL}
                    alt="Computer Training Land"
                    className="w-12 h-12 rounded-xl bg-white border border-slate-200 p-1 object-contain"
                  />
                  <div>
                    <h3 className="text-base font-bold">Computer Training Land</h3>
                    <p className="text-xs text-slate-500">Teacher Support &amp; Administration</p>
                  </div>
                </div>
                <div className="space-y-3 text-sm">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
                      Address
                    </p>
                    <p className="font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                      {RECEIPT_ADDRESS_BN}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50">
                    <p className="text-xs font-semibold text-blue-600 uppercase tracking-wide mb-1">
                      Hotline &amp; WhatsApp
                    </p>
                    <p className="font-semibold text-blue-900 dark:text-blue-200 leading-relaxed">
                      {RECEIPT_CONTACT_BN}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href="tel:01762794404"
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold"
                  >
                    <Phone className="w-4 h-4" />
                    Call 01762794404
                  </a>
                  <a
                    href="https://wa.me/8801521551330"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp
                  </a>
                  <a
                    href="tel:01521551330"
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    <Phone className="w-4 h-4" />
                    Call 01521551330
                  </a>
                  <a
                    href="https://wa.me/8801762794404"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WA 01762794404
                  </a>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="text-base font-bold">My Faculty Profile</h3>
                {teacher ? (
                  <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    <div className="py-2.5 flex justify-between gap-3">
                      <dt className="text-slate-500">Teacher ID</dt>
                      <dd className="font-mono font-semibold">{teacher['Teacher ID'] || '—'}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-3">
                      <dt className="text-slate-500">Name</dt>
                      <dd className="font-semibold">{teacher['Teacher Name']}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-3">
                      <dt className="text-slate-500">Phone</dt>
                      <dd className="font-mono">{teacher.Phone || '—'}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-3">
                      <dt className="text-slate-500">Email</dt>
                      <dd className="truncate">{teacher.Email || '—'}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-3">
                      <dt className="text-slate-500">Assigned Course</dt>
                      <dd className="text-teal-700 font-semibold">{teacher['Assigned Course'] || '—'}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-3">
                      <dt className="text-slate-500">Batch Timing</dt>
                      <dd className="font-mono">{batchRange || '—'}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-3">
                      <dt className="text-slate-500">Batch Days</dt>
                      <dd>{teacher['Batch Days'] || 'Every day'}</dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-3">
                      <dt className="text-slate-500">Room / Lab</dt>
                      <dd>{teacher['Room / Lab'] || '—'}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm text-slate-500">
                    Your login is active as a Teacher account. Contact Admin to link your Teachers sheet profile.
                  </p>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
