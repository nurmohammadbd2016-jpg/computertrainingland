import React, { useMemo, useState } from 'react';
import {
  Bell,
  HelpCircle,
  Trophy,
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Download,
  CheckCircle2,
  Megaphone,
  BookOpen,
  MessageSquare,
  Send,
  Pin,
  ExternalLink,
  Paperclip,
  RefreshCw,
  Image as ImageIcon,
  Users,
  Lock,
  Unlock,
  VolumeX,
  Volume2,
  Sparkles,
} from 'lucide-react';
import type {
  ChatMessageRecord,
  ClassroomNoteRecord,
  CourseItem,
  GroupMessageRecord,
  NoticeRecord,
  PromoPostRecord,
  QuizQuestion,
  QuizRecord,
  QuizResultRecord,
  SheetTabName,
  StudentRecord,
} from '../types';
import {
  csvEscape,
  downloadTextFile,
  formatReadableDate,
  todayISO,
} from '../utils/format';
import { EmptyState, Field, inputClass } from './ui';

function makeEmptyQuestion(idx: number, type: 'mcq' | 'short' = 'mcq'): QuizQuestion {
  return {
    id: `q-${Date.now()}-${idx}`,
    type,
    question: '',
    options: type === 'short' ? [] : ['', '', '', ''],
    correctIndex: 0,
    expectedAnswer: '',
  };
}

function parseQuestions(raw: string): QuizQuestion[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (Array.isArray(parsed)) {
      return parsed.map((q, i) => {
        const qType: 'mcq' | 'short' =
          String(q.type || 'mcq').toLowerCase() === 'short' ? 'short' : 'mcq';
        return {
          id: String(q.id || `q-${i + 1}`),
          type: qType,
          question: String(q.question || ''),
          options:
            qType === 'short'
              ? []
              : Array.isArray(q.options) && q.options.length > 0
              ? q.options.map(String)
              : ['', '', '', ''],
          correctIndex: Number.isFinite(Number(q.correctIndex))
            ? Number(q.correctIndex)
            : 0,
          expectedAnswer: String(q.expectedAnswer || ''),
        };
      });
    }
  } catch {
    // ignore
  }
  return [];
}

function safeGradeForPct(pct: number): string {
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'A-';
  if (pct >= 50) return 'B';
  if (pct >= 40) return 'C';
  if (pct >= 33) return 'D';
  return 'F';
}

function isSafePromoUrl(url: string): boolean {
  return /^https?:\/\//i.test(String(url || '').trim());
}

function isSafePromoImageUrl(url: string): boolean {
  const s = String(url || '').trim();
  return /^https?:\/\//i.test(s) || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s);
}

export function PortalAdminView({
  notices,
  quizzes,
  quizResults,
  classroomNotes = [],
  messages = [],
  groupMessages = [],
  promoPosts = [],
  groupChatEnabled = false,
  students = [],
  courses,
  currentUser,
  onSaveRecord,
  onDeleteRecord,
  onSendAdminMessage,
  onSendGroupMessage,
  onSetGroupChatEnabled,
  onSetStudentGroupChatLock,
  onRefresh,
}: {
  notices: NoticeRecord[];
  quizzes: QuizRecord[];
  quizResults: QuizResultRecord[];
  classroomNotes?: ClassroomNoteRecord[];
  messages?: ChatMessageRecord[];
  groupMessages?: GroupMessageRecord[];
  promoPosts?: PromoPostRecord[];
  groupChatEnabled?: boolean;
  students?: StudentRecord[];
  courses: CourseItem[];
  currentUser: string;
  onSaveRecord: (
    sheetName: SheetTabName,
    record: Record<string, unknown>,
    rowIndex?: number
  ) => Promise<void>;
  onDeleteRecord: (
    sheetName: SheetTabName,
    rowIndex: number,
    label: string
  ) => void;
  onSendAdminMessage?: (payload: {
    studentRow?: number | string;
    studentId?: string;
    studentName: string;
    mobileNumber?: string;
    message: string;
  }) => Promise<void>;
  onSendGroupMessage?: (message: string) => Promise<void>;
  onSetGroupChatEnabled?: (enabled: boolean) => Promise<void>;
  onSetStudentGroupChatLock?: (studentRowIndex: number, locked: boolean) => Promise<void>;
  onRefresh?: () => void;
}) {
  const [tab, setTab] = useState<
    'notices' | 'classroom' | 'quizzes' | 'results' | 'chat' | 'groupchat' | 'promos'
  >('notices');

  // Notice modal
  const [noticeModal, setNoticeModal] = useState(false);
  const [editingNotice, setEditingNotice] = useState<NoticeRecord | null>(null);
  const [nForm, setNForm] = useState({
    Date: todayISO(),
    Title: '',
    Message: '',
    Audience: 'All Students',
    Priority: 'Normal',
    Status: 'Active',
  });
  const [savingNotice, setSavingNotice] = useState(false);

  // Classroom Note modal
  const [noteModal, setNoteModal] = useState(false);
  const [editingNote, setEditingNote] = useState<ClassroomNoteRecord | null>(null);
  const [cForm, setCForm] = useState({
    Date: todayISO(),
    Course: 'All Courses',
    Topic: 'General',
    Title: '',
    Content: '',
    'Attachment Label': '',
    'Attachment URL': '',
    Pinned: 'No',
    Status: 'Active',
  });
  const [savingNote, setSavingNote] = useState(false);

  // Quiz Result Grading modal
  const [gradingResult, setGradingResult] = useState<QuizResultRecord | null>(null);
  const [gradeForm, setGradeForm] = useState({
    Score: '0',
    Total: '0',
    Grade: '',
    Status: 'Passed',
  });
  const [savingGrade, setSavingGrade] = useState(false);

  // Chat inbox state
  const [selectedThreadKey, setSelectedThreadKey] = useState<string>('');
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [newChatStudentRow, setNewChatStudentRow] = useState<string>('');

  // Group Chat state
  const [groupDraft, setGroupDraft] = useState('');
  const [sendingGroup, setSendingGroup] = useState(false);
  const [togglingGroup, setTogglingGroup] = useState(false);
  const [mutingRow, setMutingRow] = useState<number | null>(null);
  const [studentMuteSearch, setStudentMuteSearch] = useState('');

  // Promo Ads modal state
  const [promoModal, setPromoModal] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromoPostRecord | null>(null);
  const [pForm, setPForm] = useState({
    Title: '',
    Caption: '',
    'Image URL': '',
    'Link URL': '',
    'CTA Label': 'Learn More',
    Audience: 'All Students',
    Priority: 'Featured',
    'Start Date': todayISO(),
    'End Date': '',
    Status: 'Active',
  });
  const [promoError, setPromoError] = useState('');
  const [savingPromo, setSavingPromo] = useState(false);

  // Quiz modal
  const [quizModal, setQuizModal] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<QuizRecord | null>(null);
  const [qForm, setQForm] = useState({
    'Quiz ID': '',
    Title: '',
    Course: 'All Courses',
    'Duration Min': '15',
    'Pass Score': '50',
    Status: 'Active',
  });
  const [questions, setQuestions] = useState<QuizQuestion[]>([
    makeEmptyQuestion(1),
  ]);
  const [quizError, setQuizError] = useState('');
  const [savingQuiz, setSavingQuiz] = useState(false);

  const courseNames = useMemo(
    () => Array.from(new Set(courses.map((c) => c.name).filter(Boolean))).sort(),
    [courses]
  );

  // Notice handlers
  function openNewNotice() {
    setEditingNotice(null);
    setNForm({
      Date: todayISO(),
      Title: '',
      Message: '',
      Audience: 'All Students',
      Priority: 'Normal',
      Status: 'Active',
    });
    setNoticeModal(true);
  }

  function openEditNotice(n: NoticeRecord) {
    setEditingNotice(n);
    setNForm({
      Date: n.Date || todayISO(),
      Title: n.Title || '',
      Message: n.Message || '',
      Audience: n.Audience || 'All Students',
      Priority: String(n.Priority || 'Normal'),
      Status: String(n.Status || 'Active'),
    });
    setNoticeModal(true);
  }

  async function submitNotice(e: React.FormEvent) {
    e.preventDefault();
    if (!nForm.Title.trim() || !nForm.Message.trim()) return;
    setSavingNotice(true);
    try {
      await onSaveRecord(
        'Notices',
        {
          ...nForm,
          Title: nForm.Title.trim(),
          Message: nForm.Message.trim(),
          'Posted By': currentUser || 'Admin',
        },
        editingNotice?.rowIndex
      );
      setNoticeModal(false);
    } finally {
      setSavingNotice(false);
    }
  }

  // Quiz handlers
  function openNewQuiz() {
    setEditingQuiz(null);
    const id = `QZ-${todayISO().replace(/-/g, '').slice(2)}-${String(
      quizzes.length + 1
    ).padStart(2, '0')}`;
    setQForm({
      'Quiz ID': id,
      Title: '',
      Course: 'All Courses',
      'Duration Min': '15',
      'Pass Score': '50',
      Status: 'Active',
    });
    setQuestions([makeEmptyQuestion(1)]);
    setQuizError('');
    setQuizModal(true);
  }

  function openEditQuiz(q: QuizRecord) {
    setEditingQuiz(q);
    setQForm({
      'Quiz ID': String(q['Quiz ID'] || ''),
      Title: String(q.Title || ''),
      Course: String(q.Course || 'All Courses'),
      'Duration Min': String(q['Duration Min'] || '15'),
      'Pass Score': String(q['Pass Score'] || '50'),
      Status: String(q.Status || 'Active'),
    });
    const parsed = parseQuestions(String(q['Questions JSON'] || ''));
    setQuestions(parsed.length > 0 ? parsed : [makeEmptyQuestion(1)]);
    setQuizError('');
    setQuizModal(true);
  }

  function updateQuestion(idx: number, patch: Partial<QuizQuestion>) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  }

  function updateOption(qIdx: number, optIdx: number, val: string) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      })
    );
  }

  // Classroom Note handlers
  function openNewNote() {
    setEditingNote(null);
    setCForm({
      Date: todayISO(),
      Course: 'All Courses',
      Topic: 'Lecture Notes',
      Title: '',
      Content: '',
      'Attachment Label': '',
      'Attachment URL': '',
      Pinned: 'No',
      Status: 'Active',
    });
    setNoteModal(true);
  }

  function openEditNote(note: ClassroomNoteRecord) {
    setEditingNote(note);
    setCForm({
      Date: String(note.Date || todayISO()).slice(0, 10),
      Course: note.Course || 'All Courses',
      Topic: note.Topic || 'General',
      Title: note.Title || '',
      Content: note.Content || '',
      'Attachment Label': note['Attachment Label'] || '',
      'Attachment URL': note['Attachment URL'] || '',
      Pinned: String(note.Pinned || 'No'),
      Status: String(note.Status || 'Active'),
    });
    setNoteModal(true);
  }

  async function submitNote(e: React.FormEvent) {
    e.preventDefault();
    if (!cForm.Title.trim() || !cForm.Content.trim()) return;
    setSavingNote(true);
    try {
      const noteId =
        editingNote?.['Note ID'] ||
        `NT-${todayISO().replace(/-/g, '').slice(2)}-${String(
          classroomNotes.length + 1
        ).padStart(2, '0')}`;
      await onSaveRecord(
        'Classroom Notes',
        {
          'Note ID': noteId,
          ...cForm,
          Title: cForm.Title.trim(),
          Content: cForm.Content.trim(),
          Topic: cForm.Topic.trim() || 'General',
          'Attachment Label': cForm['Attachment Label'].trim(),
          'Attachment URL': cForm['Attachment URL'].trim(),
          'Posted By': currentUser || 'Admin',
        },
        editingNote?.rowIndex
      );
      setNoteModal(false);
    } finally {
      setSavingNote(false);
    }
  }

  // Grade Quiz Result handlers
  function openGradeResult(r: QuizResultRecord) {
    setGradingResult(r);
    setGradeForm({
      Score: String(r.Score ?? '0'),
      Total: String(r.Total ?? '0'),
      Grade: String(r.Grade || ''),
      Status: String(r.Status || 'Passed'),
    });
  }

  async function submitGrade(e: React.FormEvent) {
    e.preventDefault();
    if (!gradingResult) return;
    setSavingGrade(true);
    try {
      const scoreNum = Math.max(0, Number(gradeForm.Score) || 0);
      const totalNum = Math.max(1, Number(gradeForm.Total) || 1);
      const pct = Math.min(100, Math.round((scoreNum / totalNum) * 100));
      const updated = {
        ...gradingResult,
        Score: scoreNum,
        Total: totalNum,
        Percentage: pct,
        Grade: gradeForm.Grade.trim() || safeGradeForPct(pct),
        Status: gradeForm.Status || (pct >= 50 ? 'Passed' : 'Failed'),
      };
      delete (updated as Record<string, unknown>).rowIndex;
      await onSaveRecord('Quiz Results', updated, gradingResult.rowIndex);
      setGradingResult(null);
    } finally {
      setSavingGrade(false);
    }
  }

  // Chat threads grouping
  const chatThreads = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        studentRow?: number | string;
        studentId: string;
        studentName: string;
        mobileNumber: string;
        messages: ChatMessageRecord[];
        lastMessage: ChatMessageRecord;
        studentLastCount: number;
      }
    >();
    messages.forEach((m) => {
      const key =
        String(m['Student Row'] || '') ||
        String(m['Student ID'] || '').toLowerCase() ||
        `${String(m['Student Name'] || '').toLowerCase()}|${String(
          m['Mobile Number'] || ''
        )}`;
      if (!key) return;
      const existing = map.get(key);
      if (existing) {
        existing.messages.push(m);
        existing.lastMessage = m;
        if (String(m['Sender Role']).toLowerCase() === 'student') {
          existing.studentLastCount += 1;
        }
      } else {
        map.set(key, {
          key,
          studentRow: m['Student Row'],
          studentId: String(m['Student ID'] || ''),
          studentName: String(m['Student Name'] || 'Student'),
          mobileNumber: String(m['Mobile Number'] || ''),
          messages: [m],
          lastMessage: m,
          studentLastCount:
            String(m['Sender Role']).toLowerCase() === 'student' ? 1 : 0,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      String(b.lastMessage.Timestamp || '').localeCompare(
        String(a.lastMessage.Timestamp || '')
      )
    );
  }, [messages]);

  const activeThread = useMemo(() => {
    if (selectedThreadKey) {
      const found = chatThreads.find((t) => t.key === selectedThreadKey);
      if (found) return found;
    }
    return chatThreads[0] || null;
  }, [chatThreads, selectedThreadKey]);

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!onSendAdminMessage || !activeThread || !replyText.trim()) return;
    setSendingReply(true);
    try {
      await onSendAdminMessage({
        studentRow: activeThread.studentRow,
        studentId: activeThread.studentId,
        studentName: activeThread.studentName,
        mobileNumber: activeThread.mobileNumber,
        message: replyText.trim(),
      });
      setReplyText('');
    } finally {
      setSendingReply(false);
    }
  }

  async function handleStartStudentChat() {
    if (!onSendAdminMessage || !newChatStudentRow || !replyText.trim()) return;
    const st = students.find((s) => String(s.rowIndex) === newChatStudentRow);
    if (!st) return;
    setSendingReply(true);
    try {
      await onSendAdminMessage({
        studentRow: st.rowIndex,
        studentId: String(st['Student ID'] || ''),
        studentName: String(st['Student Name'] || ''),
        mobileNumber: String(st['Mobile Number'] || ''),
        message: replyText.trim(),
      });
      setSelectedThreadKey(String(st.rowIndex));
      setNewChatStudentRow('');
      setReplyText('');
    } finally {
      setSendingReply(false);
    }
  }

  // Group chat handlers
  async function handleToggleGroupChat() {
    if (!onSetGroupChatEnabled) return;
    setTogglingGroup(true);
    try {
      await onSetGroupChatEnabled(!groupChatEnabled);
    } finally {
      setTogglingGroup(false);
    }
  }

  async function handleSendAdminGroupMsg(e: React.FormEvent) {
    e.preventDefault();
    if (!onSendGroupMessage || !groupDraft.trim()) return;
    setSendingGroup(true);
    try {
      await onSendGroupMessage(groupDraft.trim());
      setGroupDraft('');
    } finally {
      setSendingGroup(false);
    }
  }

  async function handleToggleStudentMute(st: StudentRecord) {
    if (!onSetStudentGroupChatLock) return;
    const raw = String(st['Group Chat Locked'] || '').trim().toLowerCase();
    const currentlyLocked = raw === 'yes' || raw === 'true' || raw === '1' || raw === 'locked';
    setMutingRow(st.rowIndex);
    try {
      await onSetStudentGroupChatLock(st.rowIndex, !currentlyLocked);
    } finally {
      setMutingRow(null);
    }
  }

  // Promo Ads handlers
  function openNewPromo() {
    setEditingPromo(null);
    setPromoError('');
    setPForm({
      Title: '',
      Caption: '',
      'Image URL': '',
      'Link URL': '',
      'CTA Label': 'Learn More',
      Audience: 'All Students',
      Priority: 'Featured',
      'Start Date': todayISO(),
      'End Date': '',
      Status: 'Active',
    });
    setPromoModal(true);
  }

  function openEditPromo(p: PromoPostRecord) {
    setEditingPromo(p);
    setPromoError('');
    setPForm({
      Title: String(p.Title || ''),
      Caption: String(p.Caption || ''),
      'Image URL': String(p['Image URL'] || ''),
      'Link URL': String(p['Link URL'] || ''),
      'CTA Label': String(p['CTA Label'] || 'Learn More'),
      Audience: String(p.Audience || 'All Students'),
      Priority: String(p.Priority || 'Featured'),
      'Start Date': String(p['Start Date'] || '').slice(0, 10),
      'End Date': String(p['End Date'] || '').slice(0, 10),
      Status: String(p.Status || 'Active'),
    });
    setPromoModal(true);
  }

  async function submitPromo(e: React.FormEvent) {
    e.preventDefault();
    if (!pForm.Title.trim()) {
      setPromoError('Please enter a promotional post title.');
      return;
    }
    if (!isSafePromoImageUrl(pForm['Image URL'])) {
      setPromoError('Please enter a valid online image URL starting with https:// or http://.');
      return;
    }
    if (pForm['Link URL'].trim() && !isSafePromoUrl(pForm['Link URL'])) {
      setPromoError('Optional link URL must start with https:// or http://.');
      return;
    }
    setPromoError('');
    setSavingPromo(true);
    try {
      const postId =
        editingPromo?.['Post ID'] ||
        `AD-${todayISO().replace(/-/g, '').slice(2)}-${String(promoPosts.length + 1).padStart(2, '0')}`;
      await onSaveRecord(
        'Promo Posts',
        {
          'Post ID': postId,
          Title: pForm.Title.trim(),
          Caption: pForm.Caption.trim(),
          'Image URL': pForm['Image URL'].trim(),
          'Link URL': pForm['Link URL'].trim(),
          'CTA Label': pForm['CTA Label'].trim() || 'Learn More',
          Audience: pForm.Audience || 'All Students',
          Priority: pForm.Priority || 'Featured',
          'Start Date': pForm['Start Date'],
          'End Date': pForm['End Date'],
          Status: pForm.Status || 'Active',
          'Posted By': currentUser || 'Admin',
        },
        editingPromo?.rowIndex
      );
      setPromoModal(false);
    } finally {
      setSavingPromo(false);
    }
  }

  async function submitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!qForm.Title.trim()) {
      setQuizError('Quiz title is required.');
      return;
    }
    const validQuestions = questions
      .map((q, idx) => {
        const qType: 'mcq' | 'short' = q.type === 'short' ? 'short' : 'mcq';
        if (qType === 'short') {
          return {
            id: q.id || `q-${idx + 1}`,
            type: 'short' as const,
            question: q.question.trim(),
            options: [],
            expectedAnswer: String(q.expectedAnswer || '').trim(),
          };
        }
        return {
          id: q.id || `q-${idx + 1}`,
          type: 'mcq' as const,
          question: q.question.trim(),
          options: q.options.map((o) => o.trim()),
          correctIndex: Number(q.correctIndex ?? 0),
        };
      })
      .filter((q) => {
        if (!q.question) return false;
        if (q.type === 'short') return true;
        return q.options.filter(Boolean).length >= 2;
      });

    if (validQuestions.length === 0) {
      setQuizError(
        'Add at least one valid question (Short Answer with text, or MCQ with 2+ options).'
      );
      return;
    }
    setQuizError('');
    setSavingQuiz(true);
    try {
      await onSaveRecord(
        'Quizzes',
        {
          'Quiz ID': qForm['Quiz ID'].trim() || `QZ-${Date.now()}`,
          Title: qForm.Title.trim(),
          Course: qForm.Course || 'All Courses',
          'Duration Min': Number(qForm['Duration Min']) || 15,
          'Pass Score': Number(qForm['Pass Score']) || 50,
          Status: qForm.Status || 'Active',
          'Questions JSON': JSON.stringify(validQuestions),
          'Created By': currentUser || 'Admin',
        },
        editingQuiz?.rowIndex
      );
      setQuizModal(false);
    } finally {
      setSavingQuiz(false);
    }
  }

  function exportResultsCsv() {
    const headers = [
      'Date',
      'Quiz ID',
      'Quiz Title',
      'Student ID',
      'Student Name',
      'Mobile Number',
      'Course',
      'Score',
      'Total',
      'Percentage',
      'Grade',
      'Status',
    ];
    const rows = quizResults.map((r) =>
      headers.map((h) => csvEscape((r as unknown as Record<string, unknown>)[h]))
    );
    downloadTextFile(
      'ctl-quiz-results.csv',
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n'),
      'text/csv;charset=utf-8'
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Student Portal · Classroom, Notices, Quizzes &amp; Chat
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Manage Google Classroom–style notes, notices, MCQ/short-answer quizzes, and direct student chat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'notices' && (
            <button
              type="button"
              onClick={openNewNotice}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Post Notice
            </button>
          )}
          {tab === 'classroom' && (
            <button
              type="button"
              onClick={openNewNote}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-teal-800 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Post Classroom Note
            </button>
          )}
          {tab === 'quizzes' && (
            <button
              type="button"
              onClick={openNewQuiz}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Quiz
            </button>
          )}
          {tab === 'results' && quizResults.length > 0 && (
            <button
              type="button"
              onClick={exportResultsCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          {(tab === 'chat' || tab === 'groupchat') && onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Chat
            </button>
          )}
          {tab === 'promos' && (
            <button
              type="button"
              onClick={openNewPromo}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#2186F5] to-[#0E7490] hover:opacity-95 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              New Promo Ad Post
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl kpi-card-blue text-white p-4">
          <p className="text-xs text-white/80 font-medium">Active Notices</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {notices.filter((n) => String(n.Status || 'Active').toLowerCase() === 'active').length}
          </p>
        </div>
        <div className="rounded-2xl kpi-card-green text-white p-4">
          <p className="text-xs text-white/80 font-medium">Classroom Notes</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {classroomNotes.filter((n) => String(n.Status || 'Active').toLowerCase() === 'active').length}
          </p>
        </div>
        <div className="rounded-2xl kpi-card-orange text-white p-4">
          <p className="text-xs text-white/80 font-medium">Active Quizzes</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {quizzes.filter((q) => String(q.Status || 'Active').toLowerCase() === 'active').length}
          </p>
        </div>
        <div className="rounded-2xl kpi-card-pink text-white p-4">
          <p className="text-xs text-white/80 font-medium">Chat Threads</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{chatThreads.length}</p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 gap-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('notices')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'notices'
              ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-blue-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          Notices ({notices.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('classroom')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'classroom'
              ? 'bg-white dark:bg-slate-800 text-[#0F766E] dark:text-teal-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Classroom ({classroomNotes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('quizzes')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'quizzes'
              ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-blue-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          Quizzes ({quizzes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('results')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'results'
              ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-blue-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          Results ({quizResults.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('chat')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'chat'
              ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Direct Chat ({chatThreads.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('groupchat')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'groupchat'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Group Chat ({groupChatEnabled ? 'ON' : 'OFF'})
        </button>
        <button
          type="button"
          onClick={() => setTab('promos')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'promos'
              ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          Promo Ads ({promoPosts.length})
        </button>
      </div>

      {/* NOTICES */}
      {tab === 'notices' && (
        notices.length === 0 ? (
          <EmptyState
            title="No notices posted yet"
            description="Post announcements, exam schedules, or holiday notices — they appear immediately at the top of the Student Portal."
            actionLabel="Post First Notice"
            onAction={openNewNotice}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {notices
              .slice()
              .reverse()
              .map((n) => {
                const isUrgent = String(n.Priority).toLowerCase() === 'urgent';
                const isImportant = String(n.Priority).toLowerCase() === 'important';
                const active = String(n.Status || 'Active').toLowerCase() === 'active';
                return (
                  <article
                    key={n.rowIndex}
                    className={`rounded-2xl bg-white dark:bg-slate-900 border p-5 space-y-2.5 shadow-sm ${
                      isUrgent
                        ? 'border-red-300 dark:border-red-900'
                        : isImportant
                        ? 'border-amber-300 dark:border-amber-900'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isUrgent
                              ? 'bg-red-100 text-red-600'
                              : isImportant
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-blue-100 text-blue-600'
                          }`}
                        >
                          <Megaphone className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                            {n.Title}
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatReadableDate(n.Date)} · {n.Audience || 'All Students'} ·{' '}
                            <span className={active ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
                              {n.Status || 'Active'}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditNotice(n)}
                          className="p-1.5 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white"
                          title="Edit Notice"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteRecord('Notices', n.rowIndex, `notice "${n.Title}"`)
                          }
                          className="p-1.5 rounded text-slate-400 hover:text-red-600"
                          title="Delete Notice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {n.Message}
                    </p>
                  </article>
                );
              })}
          </div>
        )
      )}

      {/* CLASSROOM NOTES (Google Classroom Style) */}
      {tab === 'classroom' && (
        classroomNotes.length === 0 ? (
          <EmptyState
            title="No Classroom notes yet"
            description="Post lesson notes, homework guides, or resource links here — students see them in a Google Classroom–style feed inside their portal."
            actionLabel="Post First Note"
            onAction={openNewNote}
          />
        ) : (
          <div className="space-y-3">
            {classroomNotes
              .slice()
              .sort((a, b) => {
                const pa = String(a.Pinned || '').toLowerCase() === 'yes' ? 1 : 0;
                const pb = String(b.Pinned || '').toLowerCase() === 'yes' ? 1 : 0;
                if (pa !== pb) return pb - pa;
                return String(b.Date || '').localeCompare(String(a.Date || ''));
              })
              .map((note) => {
                const pinned = String(note.Pinned || '').toLowerCase() === 'yes';
                const active = String(note.Status || 'Active').toLowerCase() === 'active';
                return (
                  <article
                    key={note.rowIndex}
                    className={`rounded-2xl bg-white dark:bg-slate-900 border p-5 shadow-sm transition-shadow hover:shadow-md ${
                      pinned
                        ? 'border-teal-400 dark:border-teal-700'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-teal-600 text-white flex items-center justify-center shrink-0">
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {note.Title}
                            </h3>
                            {pinned && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-teal-700 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-300 px-1.5 py-0.5 rounded">
                                <Pin className="w-2.5 h-2.5" />
                                Pinned
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {note.Course || 'All Courses'} · Topic: <strong>{note.Topic || 'General'}</strong> ·{' '}
                            {formatReadableDate(note.Date)} ·{' '}
                            <span className={active ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
                              {note.Status || 'Active'}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditNote(note)}
                          className="p-1.5 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white"
                          title="Edit Note"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteRecord(
                              'Classroom Notes',
                              note.rowIndex,
                              `classroom note "${note.Title}"`
                            )
                          }
                          className="p-1.5 rounded text-slate-400 hover:text-red-600"
                          title="Delete Note"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed pl-[52px]">
                      {note.Content}
                    </p>
                    {note['Attachment URL'] && (
                      <div className="mt-3 pl-[52px]">
                        <a
                          href={note['Attachment URL']}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          {note['Attachment Label'] || 'Open Resource'}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </article>
                );
              })}
          </div>
        )
      )}

      {/* QUIZZES */}
      {tab === 'quizzes' && (
        quizzes.length === 0 ? (
          <EmptyState
            title="No quizzes created yet"
            description="Create multiple-choice quizzes for any course. Students take them inside the Student Portal and results are graded automatically."
            actionLabel="Create First Quiz"
            onAction={openNewQuiz}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {quizzes.map((q) => {
              const qCount = parseQuestions(String(q['Questions JSON'] || '')).length;
              return (
                <article
                  key={q.rowIndex}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                        {q['Quiz ID']}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          String(q.Status).toLowerCase() === 'active'
                            ? 'text-emerald-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {q.Status || 'Active'}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                      {q.Title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Course: {q.Course || 'All Courses'}
                    </p>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                      {qCount} question{qCount === 1 ? '' : 's'} · {q['Duration Min'] || 15} min · Pass {q['Pass Score'] || 50}%
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => openEditQuiz(q)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onDeleteRecord('Quizzes', q.rowIndex, `quiz "${q.Title}"`)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* QUIZ RESULTS */}
      {tab === 'results' && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {quizResults.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No quiz attempts yet"
                description="When students submit quizzes in the Student Portal, their graded scores appear here automatically."
              />
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Student</th>
                  <th className="py-3 px-4 font-medium">Quiz</th>
                  <th className="py-3 px-4 font-medium text-right">Score</th>
                  <th className="py-3 px-4 font-medium text-right">%</th>
                  <th className="py-3 px-4 font-medium">Grade</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {quizResults
                  .slice()
                  .reverse()
                  .map((r) => {
                    const stLow = String(r.Status).toLowerCase();
                    return (
                      <tr key={r.rowIndex}>
                        <td className="py-3 px-5 font-mono text-slate-500 whitespace-nowrap">
                          {formatReadableDate(r.Date)}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {r['Student Name']}
                          </p>
                          <p className="font-mono text-[10px] text-slate-400">
                            {r['Student ID'] || r['Mobile Number']}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium">{r['Quiz Title']}</p>
                          <p className="text-[10px] text-slate-400">{r.Course}</p>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold">
                          {r.Score} / {r.Total}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">{r.Percentage}%</td>
                        <td className="py-3 px-4 font-bold">{r.Grade}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`font-semibold ${
                              stLow === 'passed'
                                ? 'text-emerald-600'
                                : stLow.includes('pending')
                                ? 'text-amber-600'
                                : 'text-red-600'
                            }`}
                          >
                            {r.Status}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openGradeResult(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold"
                          >
                            <Pencil className="w-3 h-3" />
                            Grade
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* STUDENT CHAT INBOX */}
      {tab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[460px]">
          <section className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Student Conversations ({chatThreads.length})
              </h3>
              {students.length > 0 && (
                <div className="flex gap-1.5">
                  <select
                    value={newChatStudentRow}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewChatStudentRow(val);
                      if (val) setSelectedThreadKey('');
                    }}
                    className={`${inputClass} py-1.5 text-xs flex-1`}
                  >
                    <option value="">Start new chat with student…</option>
                    {students.map((s) => (
                      <option key={s.rowIndex} value={String(s.rowIndex)}>
                        {s['Student Name']} {s['Student ID'] ? `(${s['Student ID']})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px]">
              {chatThreads.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-400">
                  No student messages yet. When a student messages Computer Training Land from the Student Portal, it appears here.
                </p>
              ) : (
                chatThreads.map((th) => {
                  const selected = !newChatStudentRow && activeThread?.key === th.key;
                  return (
                    <button
                      key={th.key}
                      type="button"
                      onClick={() => {
                        setNewChatStudentRow('');
                        setSelectedThreadKey(th.key);
                      }}
                      className={`w-full text-left p-3.5 transition-colors ${
                        selected
                          ? 'bg-blue-50 dark:bg-blue-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {th.studentName}
                        </p>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {th.messages.length} msg
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {th.lastMessage['Sender Role'] === 'Admin' ? 'You: ' : ''}
                        {th.lastMessage.Message}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          <section className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            {newChatStudentRow ? (
              <>
                <div className="p-4 border-b border-slate-100 dark:border-slate-800">
                  <p className="text-sm font-bold">
                    New message to{' '}
                    {students.find((s) => String(s.rowIndex) === newChatStudentRow)?.['Student Name'] || 'Student'}
                  </p>
                </div>
                <div className="flex-1 p-6 text-center text-xs text-slate-400 flex items-center justify-center">
                  Send your first message below to start this conversation.
                </div>
                <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type a message to student…"
                    className={`${inputClass} flex-1 text-xs`}
                  />
                  <button
                    type="button"
                    disabled={sendingReply || !replyText.trim()}
                    onClick={handleStartStudentChat}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {sendingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    Send
                  </button>
                </div>
              </>
            ) : !activeThread ? (
              <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-400">
                Select a conversation on the left to read and reply.
              </div>
            ) : (
              <>
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{activeThread.studentName}</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {activeThread.studentId ? `ID: ${activeThread.studentId} · ` : ''}
                      {activeThread.mobileNumber || 'No mobile'}
                    </p>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[360px] bg-slate-50/50 dark:bg-slate-950/30">
                  {activeThread.messages.map((m, idx) => {
                    const roleLow = String(m['Sender Role'] || '').toLowerCase();
                    const isAdmin = roleLow === 'admin';
                    const isTeacher = roleLow === 'teacher';
                    return (
                      <div
                        key={m['Message ID'] || m.rowIndex || idx}
                        className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
                            isAdmin
                              ? 'bg-[#2186F5] text-white rounded-br-sm'
                              : isTeacher
                              ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-950 dark:text-teal-100 border border-teal-200 dark:border-teal-800 rounded-bl-sm'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                          }`}
                        >
                          {!isAdmin && (
                            <p className="text-[10px] font-bold mb-0.5 flex items-center gap-1.5">
                              <span>{m['Sender Name']}</span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  isTeacher
                                    ? 'bg-teal-600 text-white'
                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                }`}
                              >
                                {isTeacher ? 'Teacher' : 'Student'}
                              </span>
                            </p>
                          )}
                          <p className="whitespace-pre-wrap">{m.Message}</p>
                          <p
                            className={`mt-1 text-[9px] ${
                              isAdmin ? 'text-white/75 text-right' : 'text-slate-400'
                            }`}
                          >
                            {isAdmin ? `${m['Sender Name']} · ` : ''}{m.Timestamp}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form
                  onSubmit={handleSendReply}
                  className="p-3 border-t border-slate-100 dark:border-slate-800 flex gap-2"
                >
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write your reply…"
                    className={`${inputClass} flex-1 text-xs`}
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {sendingReply ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    Reply
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}

      {/* STUDENT GROUP CHAT (ADMIN CONTROLLED) */}
      {tab === 'groupchat' && (
        <div className="space-y-4">
          {/* Global On/Off Control Bar */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  groupChatEnabled
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {groupChatEnabled ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Student &amp; Teacher Group Chat —{' '}
                  <span className={groupChatEnabled ? 'text-emerald-600' : 'text-amber-600'}>
                    {groupChatEnabled ? 'ENABLED' : 'LOCKED / PAUSED'}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  When enabled, unlocked students and teachers can chat together inside the shared group room. Turn off anytime to pause student/teacher posting server-side.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={togglingGroup || !onSetGroupChatEnabled}
              onClick={handleToggleGroupChat}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm disabled:opacity-50 ${
                groupChatEnabled
                  ? 'bg-amber-500 hover:bg-amber-600 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {togglingGroup ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : groupChatEnabled ? (
                <Lock className="w-4 h-4" />
              ) : (
                <Unlock className="w-4 h-4" />
              )}
              {groupChatEnabled ? 'Pause Group Chat' : 'Enable Group Chat'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Group message feed */}
            <section className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden min-h-[420px]">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Group Chat Moderation Feed ({groupMessages.length})
                </h4>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[380px] bg-slate-50/50 dark:bg-slate-950/30">
                {groupMessages.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-400">
                    No group messages yet. Enable Group Chat and send a welcome announcement below.
                  </p>
                ) : (
                  groupMessages.map((m) => {
                    const r = String(m['Sender Role'] || '').toLowerCase();
                    const isAdmin = r === 'admin';
                    const isTeacher = r === 'teacher';
                    return (
                      <div
                        key={m['Message ID'] || m.rowIndex}
                        className={`rounded-xl border p-3 flex items-start justify-between gap-3 ${
                          isAdmin
                            ? 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800'
                            : isTeacher
                            ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {m['Sender Name']}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                isAdmin
                                  ? 'bg-[#2186F5] text-white'
                                  : isTeacher
                                  ? 'bg-teal-600 text-white'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {m['Sender Role']}
                            </span>
                            {m.Course && !isAdmin && (
                              <span className="text-[10px] text-slate-400">{m.Course}</span>
                            )}
                            <span className="text-[10px] font-mono text-slate-400 ml-auto">
                              {m.Timestamp}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                            {m.Message}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteRecord(
                              'Group Messages',
                              m.rowIndex,
                              `group message from "${m['Sender Name']}"`
                            )
                          }
                          title="Delete message"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
              <form
                onSubmit={handleSendAdminGroupMsg}
                className="p-3 border-t border-slate-100 dark:border-slate-800 flex gap-2"
              >
                <input
                  value={groupDraft}
                  onChange={(e) => setGroupDraft(e.target.value)}
                  placeholder="Post an Admin announcement to Group Chat…"
                  className={`${inputClass} flex-1 text-xs`}
                />
                <button
                  type="submit"
                  disabled={sendingGroup || !groupDraft.trim() || !onSendGroupMessage}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {sendingGroup ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Post
                </button>
              </form>
            </section>

            {/* Per-student mute/unmute controls */}
            <section className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
              <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Student Group Permissions
                </h4>
                <input
                  value={studentMuteSearch}
                  onChange={(e) => setStudentMuteSearch(e.target.value)}
                  placeholder="Search student name or ID…"
                  className={`${inputClass} py-1.5 text-xs`}
                />
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px]">
                {students
                  .filter((s) => {
                    const q = studentMuteSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      String(s['Student Name'] || '').toLowerCase().includes(q) ||
                      String(s['Student ID'] || '').toLowerCase().includes(q)
                    );
                  })
                  .slice(0, 60)
                  .map((s) => {
                    const raw = String(s['Group Chat Locked'] || '').trim().toLowerCase();
                    const muted = raw === 'yes' || raw === 'true' || raw === '1' || raw === 'locked';
                    return (
                      <div key={s.rowIndex} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{s['Student Name']}</p>
                          <p className="text-[10px] font-mono text-slate-400 truncate">
                            {s['Student ID'] || `ROW-${s.rowIndex}`} · {s['Course Category'] || '—'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={mutingRow === s.rowIndex || !onSetStudentGroupChatLock}
                          onClick={() => void handleToggleStudentMute(s)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 disabled:opacity-50 ${
                            muted
                              ? 'bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300'
                          }`}
                        >
                          {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                          {muted ? 'Muted' : 'Allowed'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* PROMO ADS / ONLINE IMAGE POSTS FOR STUDENT DASHBOARD */}
      {tab === 'promos' && (
        promoPosts.length === 0 ? (
          <EmptyState
            title="No promotional image ads yet"
            description="Create online image posts with optional links and dates — active promos appear in a featured banner carousel on the Student Dashboard."
            actionLabel="Create First Promo Ad"
            onAction={openNewPromo}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {promoPosts
              .slice()
              .reverse()
              .map((p) => {
                const active = String(p.Status || 'Active').toLowerCase() === 'active';
                return (
                  <article
                    key={p.rowIndex}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col"
                  >
                    <div className="relative h-44 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      {isSafePromoImageUrl(p['Image URL']) ? (
                        <img
                          src={p['Image URL']}
                          alt={p.Title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <ImageIcon className="w-8 h-8" />
                        </div>
                      )}
                      <span
                        className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold shadow ${
                          active
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-700 text-white'
                        }`}
                      >
                        {p.Status || 'Active'}
                      </span>
                      {String(p.Priority || '').toLowerCase() === 'featured' && (
                        <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-900 shadow">
                          <Sparkles className="w-2.5 h-2.5" />
                          Featured
                        </span>
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                          {p.Title}
                        </h3>
                        {p.Caption && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                            {p.Caption}
                          </p>
                        )}
                        <p className="text-[10px] text-slate-400 pt-1">
                          Audience: {p.Audience || 'All Students'}
                          {p['Start Date'] ? ` · From ${p['Start Date'].slice(0, 10)}` : ''}
                          {p['End Date'] ? ` to ${p['End Date'].slice(0, 10)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {p['Link URL'] && isSafePromoUrl(p['Link URL']) ? (
                          <a
                            href={p['Link URL']}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2186F5] hover:underline"
                          >
                            {p['CTA Label'] || 'Open Link'}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-[10px] text-slate-400">No click link</span>
                        )}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditPromo(p)}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white"
                            title="Edit Promo"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onDeleteRecord('Promo Posts', p.rowIndex, `promo ad "${p.Title}"`)
                            }
                            className="p-1.5 rounded text-slate-400 hover:text-red-600"
                            title="Delete Promo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        )
      )}

      {/* Promo Ad Modal */}
      {promoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold">
                {editingPromo ? 'Edit Promo Image Ad' : 'Create Online Image Promo Ad'}
              </h3>
              <button
                type="button"
                onClick={() => setPromoModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={submitPromo} className="p-6 space-y-4">
              {promoError && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  {promoError}
                </div>
              )}
              <Field label="Ad Title *">
                <input
                  required
                  value={pForm.Title}
                  onChange={(e) => setPForm({ ...pForm, Title: e.target.value })}
                  placeholder="e.g. New Graphic Design Batch — 20% Off!"
                  className={inputClass}
                />
              </Field>
              <Field label="Online Image URL (https://...) *">
                <input
                  required
                  value={pForm['Image URL']}
                  onChange={(e) => setPForm({ ...pForm, 'Image URL': e.target.value })}
                  placeholder="https://example.com/banner.jpg"
                  className={`${inputClass} font-mono text-xs`}
                />
              </Field>
              {isSafePromoImageUrl(pForm['Image URL']) && (
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 h-40 bg-slate-50 dark:bg-slate-800">
                  <img
                    src={pForm['Image URL']}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <Field label="Caption / Offer Details">
                <textarea
                  rows={2}
                  value={pForm.Caption}
                  onChange={(e) => setPForm({ ...pForm, Caption: e.target.value })}
                  placeholder="Short promotional description shown under the image banner..."
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Click Link URL (optional)">
                  <input
                    value={pForm['Link URL']}
                    onChange={(e) => setPForm({ ...pForm, 'Link URL': e.target.value })}
                    placeholder="https://..."
                    className={`${inputClass} font-mono text-xs`}
                  />
                </Field>
                <Field label="Button Label">
                  <input
                    value={pForm['CTA Label']}
                    onChange={(e) => setPForm({ ...pForm, 'CTA Label': e.target.value })}
                    placeholder="Learn More / Enroll Now"
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Audience">
                  <select
                    value={pForm.Audience}
                    onChange={(e) => setPForm({ ...pForm, Audience: e.target.value })}
                    className={inputClass}
                  >
                    <option value="All Students">All Students</option>
                    <option value="GOVT">GOVT Students</option>
                    <option value="NON-GOVT">NON-GOVT Students</option>
                    {courseNames.map((cn) => (
                      <option key={cn} value={cn}>
                        {cn}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Priority">
                  <select
                    value={pForm.Priority}
                    onChange={(e) => setPForm({ ...pForm, Priority: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Featured">Featured</option>
                    <option value="Important">Important</option>
                    <option value="Normal">Normal</option>
                  </select>
                </Field>
                <Field label="Status">
                  <select
                    value={pForm.Status}
                    onChange={(e) => setPForm({ ...pForm, Status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Active">Active</option>
                    <option value="Draft">Draft</option>
                    <option value="Archived">Archived</option>
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Start Date (optional)">
                  <input
                    type="date"
                    value={pForm['Start Date']}
                    onChange={(e) => setPForm({ ...pForm, 'Start Date': e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="End Date (optional)">
                  <input
                    type="date"
                    value={pForm['End Date']}
                    onChange={(e) => setPForm({ ...pForm, 'End Date': e.target.value })}
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPromoModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPromo}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-xl bg-[#2186F5] hover:bg-blue-600 text-white disabled:opacity-60"
                >
                  {savingPromo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingPromo ? 'Save Changes' : 'Publish Promo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Notice Modal */}
      {noticeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold">
                {editingNotice ? 'Edit Notice' : 'Post Student Portal Notice'}
              </h3>
              <button
                type="button"
                onClick={() => setNoticeModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={submitNotice} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Date">
                  <input
                    type="date"
                    value={nForm.Date}
                    onChange={(e) => setNForm({ ...nForm, Date: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Priority">
                  <select
                    value={nForm.Priority}
                    onChange={(e) => setNForm({ ...nForm, Priority: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Normal">Normal</option>
                    <option value="Important">Important</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </Field>
              </div>
              <Field label="Title" required>
                <input
                  value={nForm.Title}
                  onChange={(e) => setNForm({ ...nForm, Title: e.target.value })}
                  placeholder="e.g. Exam Date Announcement"
                  required
                  className={inputClass}
                />
              </Field>
              <Field label="Message" required>
                <textarea
                  rows={4}
                  value={nForm.Message}
                  onChange={(e) => setNForm({ ...nForm, Message: e.target.value })}
                  placeholder="Write the notice students will see on their dashboard…"
                  required
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Audience">
                  <select
                    value={nForm.Audience}
                    onChange={(e) => setNForm({ ...nForm, Audience: e.target.value })}
                    className={inputClass}
                  >
                    <option value="All Students">All Students</option>
                    {courseNames.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Status">
                  <select
                    value={nForm.Status}
                    onChange={(e) => setNForm({ ...nForm, Status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Active">Active (Visible)</option>
                    <option value="Archived">Archived (Hidden)</option>
                  </select>
                </Field>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setNoticeModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNotice}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white disabled:opacity-60"
                >
                  {savingNotice && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingNotice ? 'Update Notice' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quiz Modal */}
      {quizModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold">
                {editingQuiz ? 'Edit Quiz' : 'Create Student Quiz'}
              </h3>
              <button
                type="button"
                onClick={() => setQuizModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={submitQuiz} className="overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Quiz ID">
                  <input
                    value={qForm['Quiz ID']}
                    onChange={(e) => setQForm({ ...qForm, 'Quiz ID': e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Quiz Title" required>
                    <input
                      value={qForm.Title}
                      onChange={(e) => setQForm({ ...qForm, Title: e.target.value })}
                      placeholder="e.g. MS Word Basics Quiz"
                      required
                      className={inputClass}
                    />
                  </Field>
                </div>
                <Field label="Course">
                  <select
                    value={qForm.Course}
                    onChange={(e) => setQForm({ ...qForm, Course: e.target.value })}
                    className={inputClass}
                  >
                    <option value="All Courses">All Courses</option>
                    {courseNames.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Duration (Minutes)">
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={qForm['Duration Min']}
                    onChange={(e) => setQForm({ ...qForm, 'Duration Min': e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                <Field label="Pass Score (%)">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={qForm['Pass Score']}
                    onChange={(e) => setQForm({ ...qForm, 'Pass Score': e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </Field>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Questions ({questions.length}) — Supports MCQ &amp; Short Answer
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setQuestions((prev) => [
                        ...prev,
                        makeEmptyQuestion(prev.length + 1, 'mcq'),
                      ])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#2186F5] dark:text-blue-300 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add MCQ
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setQuestions((prev) => [
                        ...prev,
                        makeEmptyQuestion(prev.length + 1, 'short'),
                      ])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Short Q&amp;A
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {questions.map((q, qIdx) => {
                  const isShort = q.type === 'short';
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 bg-slate-50/60 dark:bg-slate-950/40"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            Question {qIdx + 1}
                          </span>
                          <select
                            value={isShort ? 'short' : 'mcq'}
                            onChange={(e) => {
                              const nextType = e.target.value === 'short' ? 'short' : 'mcq';
                              updateQuestion(qIdx, {
                                type: nextType,
                                options:
                                  nextType === 'short'
                                    ? []
                                    : q.options.length >= 2
                                    ? q.options
                                    : ['', '', '', ''],
                              });
                            }}
                            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold"
                          >
                            <option value="mcq">Multiple Choice (MCQ)</option>
                            <option value="short">Short Answer</option>
                          </select>
                        </div>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                            }
                            className="text-xs text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <input
                        value={q.question}
                        onChange={(e) =>
                          updateQuestion(qIdx, { question: e.target.value })
                        }
                        placeholder={
                          isShort
                            ? 'Enter short answer question (e.g. What is the shortcut for Paste?)'
                            : 'Enter question text…'
                        }
                        className={inputClass}
                      />
                      {isShort ? (
                        <div className="space-y-1">
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                            Accepted / Expected Answer (Optional — separate alternatives with comma or | )
                          </label>
                          <input
                            value={q.expectedAnswer || ''}
                            onChange={(e) =>
                              updateQuestion(qIdx, { expectedAnswer: e.target.value })
                            }
                            placeholder="e.g. Ctrl+V | Ctrl + V  (leave blank for manual grading)"
                            className={inputClass}
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = Number(q.correctIndex) === optIdx;
                            return (
                              <div
                                key={optIdx}
                                className={`flex items-center gap-2 p-2 rounded-lg border ${
                                  isCorrect
                                    ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`correct-${q.id}`}
                                  checked={isCorrect}
                                  onChange={() =>
                                    updateQuestion(qIdx, { correctIndex: optIdx })
                                  }
                                  className="text-emerald-600"
                                  title="Mark as correct answer"
                                />
                                <input
                                  value={opt}
                                  onChange={(e) =>
                                    updateOption(qIdx, optIdx, e.target.value)
                                  }
                                  placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                                  className="flex-1 bg-transparent text-xs focus:outline-none"
                                />
                                {isCorrect && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <select
                  value={qForm.Status}
                  onChange={(e) => setQForm({ ...qForm, Status: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
                >
                  <option value="Active">Active (Visible to Students)</option>
                  <option value="Draft">Draft (Hidden)</option>
                  <option value="Archived">Archived</option>
                </select>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuizModal(false)}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingQuiz}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white disabled:opacity-60"
                  >
                    {savingQuiz && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {editingQuiz ? 'Update Quiz' : 'Save Quiz'}
                  </button>
                </div>
              </div>
              {quizError && (
                <p className="text-xs text-red-600 font-medium">{quizError}</p>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Classroom Note Modal */}
      {noteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h3 className="text-base font-semibold">
                {editingNote ? 'Edit Classroom Note' : 'Post Classroom Note'}
              </h3>
              <button
                type="button"
                onClick={() => setNoteModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={submitNote} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Course">
                  <select
                    value={cForm.Course}
                    onChange={(e) => setCForm({ ...cForm, Course: e.target.value })}
                    className={inputClass}
                  >
                    <option value="All Courses">All Courses</option>
                    {courseNames.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Topic">
                  <input
                    value={cForm.Topic}
                    onChange={(e) => setCForm({ ...cForm, Topic: e.target.value })}
                    placeholder="e.g. MS Word, Assignment, Sheet"
                    className={inputClass}
                  />
                </Field>
              </div>
              <Field label="Note Title" required>
                <input
                  value={cForm.Title}
                  onChange={(e) => setCForm({ ...cForm, Title: e.target.value })}
                  placeholder="e.g. Class 3 Practice Sheet & Shortcuts"
                  required
                  className={inputClass}
                />
              </Field>
              <Field label="Instructions / Content" required>
                <textarea
                  rows={5}
                  value={cForm.Content}
                  onChange={(e) => setCForm({ ...cForm, Content: e.target.value })}
                  placeholder="Write detailed class notes, homework, or instructions for students…"
                  required
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Attachment Label (Optional)">
                  <input
                    value={cForm['Attachment Label']}
                    onChange={(e) =>
                      setCForm({ ...cForm, 'Attachment Label': e.target.value })
                    }
                    placeholder="e.g. Download PDF Guide"
                    className={inputClass}
                  />
                </Field>
                <Field label="Attachment URL (Optional)">
                  <input
                    type="url"
                    value={cForm['Attachment URL']}
                    onChange={(e) =>
                      setCForm({ ...cForm, 'Attachment URL': e.target.value })
                    }
                    placeholder="https://drive.google.com/…"
                    className={inputClass}
                  />
                </Field>
                <Field label="Pin to Top">
                  <select
                    value={cForm.Pinned}
                    onChange={(e) => setCForm({ ...cForm, Pinned: e.target.value })}
                    className={inputClass}
                  >
                    <option value="No">No</option>
                    <option value="Yes">Yes (Pin at top)</option>
                  </select>
                </Field>
                <Field label="Status">
                  <select
                    value={cForm.Status}
                    onChange={(e) => setCForm({ ...cForm, Status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Active">Active (Visible)</option>
                    <option value="Archived">Archived (Hidden)</option>
                  </select>
                </Field>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setNoteModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNote}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F766E] hover:bg-teal-800 text-white disabled:opacity-60"
                >
                  {savingNote && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingNote ? 'Update Note' : 'Post Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Quiz Result Grading Modal */}
      {gradingResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold">Grade Quiz Attempt</h3>
                <p className="text-xs text-slate-500">
                  {gradingResult['Student Name']} · {gradingResult['Quiz Title']}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGradingResult(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={submitGrade} className="p-6 space-y-4">
              {gradingResult['Answers JSON'] && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 space-y-1.5 max-h-48 overflow-y-auto">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">
                    Submitted Answers
                  </p>
                  {(() => {
                    try {
                      const ansObj = JSON.parse(gradingResult['Answers JSON'] || '{}');
                      return Object.entries(ansObj).map(([k, v]) => (
                        <div key={k} className="text-xs flex justify-between gap-2">
                          <span className="font-mono text-slate-500">{k}:</span>
                          <span className="font-medium text-slate-800 dark:text-slate-100 text-right break-words">
                            {String(v)}
                          </span>
                        </div>
                      ));
                    } catch {
                      return (
                        <p className="text-xs font-mono break-all">
                          {gradingResult['Answers JSON']}
                        </p>
                      );
                    }
                  })()}
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <Field label="Score">
                  <input
                    type="number"
                    min={0}
                    value={gradeForm.Score}
                    onChange={(e) => setGradeForm({ ...gradeForm, Score: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                <Field label="Total Marks">
                  <input
                    type="number"
                    min={1}
                    value={gradeForm.Total}
                    onChange={(e) => setGradeForm({ ...gradeForm, Total: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                <Field label="Grade (blank = auto)">
                  <input
                    value={gradeForm.Grade}
                    onChange={(e) => setGradeForm({ ...gradeForm, Grade: e.target.value })}
                    placeholder="e.g. A+"
                    className={inputClass}
                  />
                </Field>
                <Field label="Status">
                  <select
                    value={gradeForm.Status}
                    onChange={(e) => setGradeForm({ ...gradeForm, Status: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Passed">Passed</option>
                    <option value="Failed">Failed</option>
                    <option value="Pending Review">Pending Review</option>
                  </select>
                </Field>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setGradingResult(null)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingGrade}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white disabled:opacity-60"
                >
                  {savingGrade && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Grade
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
