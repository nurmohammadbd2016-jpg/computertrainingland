import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Printer,
  Download,
  Search,
  X,
  Loader2,
  Users,
  Banknote,
  Camera,
  User,
  FileText,
  CalendarDays,
  Clock,
  MapPin,
  CreditCard,
  QrCode,
  Lock,
  Unlock,
} from 'lucide-react';
import type {
  CourseItem,
  SheetTabName,
  TeacherAttendanceRecord,
  TeacherPayrollRecord,
  TeacherRecord,
} from '../types';
import {
  csvEscape,
  downloadTextFile,
  formatBatchTimeRange,
  formatBDT,
  formatMonthLabel,
  formatReadableDate,
  normalizeTimeHHMM,
  parseBatchDaysList,
  todayISO,
  toNumber,
} from '../utils/format';
import { BRAND_LOGO_URL, compressImageToDataUrl } from '../utils/image';
import { useLanguage } from '../i18n/LanguageContext';
import {
  AuthorizedSignatureBlock,
  clearReceiptCustomNoteForKey,
  ExportPdfButton,
  getReceiptCustomNote,
  getReceiptCustomNoteForKey,
  hasIndividualReceiptNote,
  ReceiptCustomNote,
  ReceiptFooterAddress,
  ReceiptWatermark,
  saveReceiptCustomNoteForKey,
} from './ReceiptChrome';
import { TeacherCalendarView } from './TeacherCalendarView';
import { TeacherIdCardPanel } from './TeacherIdCardPanel';
import { TeacherAttendancePanel } from './TeacherAttendancePanel';
import { EmptyState, Field, inputClass } from './ui';

const TEACHER_DAY_CHIPS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;

export function TeachersView({
  teachers,
  payroll,
  attendance = [],
  courses,
  readOnly = false,
  onSaveRecord,
  onDeleteRecord,
  onSaveTeacherAttendance,
  onSetTeacherPortalControls,
}: {
  teachers: TeacherRecord[];
  payroll: TeacherPayrollRecord[];
  attendance?: TeacherAttendanceRecord[];
  courses: CourseItem[];
  readOnly?: boolean;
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
  onSaveTeacherAttendance?: (records: Array<Record<string, unknown>>) => Promise<void>;
  onSetTeacherPortalControls?: (params: {
    teacherRowIndex: number;
    portalLocked: boolean;
  }) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'teachers' | 'calendar' | 'idcards' | 'attendance' | 'payroll' | 'receipt'>('teachers');
  const [idCardTeacherRow, setIdCardTeacherRow] = useState<number | null>(null);
  const [busyLockRow, setBusyLockRow] = useState<number | null>(null);
  const [lockError, setLockError] = useState('');
  const [search, setSearch] = useState('');
  const [customReceiptNote, setCustomReceiptNote] = useState('');
  const [hasCustomOverride, setHasCustomOverride] = useState(false);

  const isTeacherLocked = (tr: TeacherRecord) => {
    const s = String(tr['Portal Locked'] || '').trim().toLowerCase();
    return s === 'yes' || s === 'true' || s === '1' || s === 'locked';
  };

  async function toggleTeacherPortalLock(tr: TeacherRecord) {
    if (!onSetTeacherPortalControls || readOnly) return;
    setBusyLockRow(tr.rowIndex);
    setLockError('');
    try {
      await onSetTeacherPortalControls({
        teacherRowIndex: tr.rowIndex,
        portalLocked: !isTeacherLocked(tr),
      });
    } catch (err) {
      setLockError(
        err instanceof Error ? err.message : 'Failed to update teacher portal lock.'
      );
    } finally {
      setBusyLockRow(null);
    }
  }

  // Teacher modal
  const [teacherModal, setTeacherModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<TeacherRecord | null>(null);
  const [tForm, setTForm] = useState({
    'Teacher ID': '',
    'Teacher Name': '',
    Phone: '',
    Email: '',
    'Assigned Course': '',
    'Monthly Salary': '',
    'Joining Date': todayISO(),
    Status: 'Active',
    Note: '',
    'Teacher Photo': '',
    'Starting Date': todayISO(),
    'Ending Date': '',
    'Batch Start Time': '',
    'Batch End Time': '',
    'Batch Days': 'Every Day',
    'Room / Lab': '',
    'Portal Locked': 'No',
  });
  const [savingTeacher, setSavingTeacher] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Payroll modal
  const [payModal, setPayModal] = useState(false);
  const [editingPay, setEditingPay] = useState<TeacherPayrollRecord | null>(null);
  const [syncToExpense, setSyncToExpense] = useState(true);
  const [pForm, setPForm] = useState({
    Date: todayISO(),
    Month: todayISO().slice(0, 7),
    'Teacher ID': '',
    'Teacher Name': '',
    'Base Salary': '',
    Bonus: '0',
    Deduction: '0',
    'Payment Method': 'Cash',
    Status: 'Paid',
    Note: '',
  });
  const [savingPay, setSavingPay] = useState(false);
  const [selectedSlipKey, setSelectedSlipKey] = useState('');
  const salaryReceiptRef = useRef<HTMLElement>(null);

  const q = search.trim().toLowerCase();

  const filteredTeachers = useMemo(() => {
    return teachers.filter((tr) => {
      if (!q) return true;
      return (
        String(tr['Teacher Name'] || '').toLowerCase().includes(q) ||
        String(tr['Teacher ID'] || '').toLowerCase().includes(q) ||
        String(tr.Phone || '').toLowerCase().includes(q) ||
        String(tr['Assigned Course'] || '').toLowerCase().includes(q)
      );
    });
  }, [teachers, q]);

  const filteredPayroll = useMemo(() => {
    return payroll
      .filter((p) => {
        if (!q) return true;
        return (
          String(p['Teacher Name'] || '').toLowerCase().includes(q) ||
          String(p['Teacher ID'] || '').toLowerCase().includes(q) ||
          String(p.Month || '').toLowerCase().includes(q) ||
          String(p.Status || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.Date || '').localeCompare(String(a.Date || '')));
  }, [payroll, q]);

  const totalMonthlyCommitment = useMemo(
    () =>
      teachers
        .filter((tr) => String(tr.Status || 'Active').toLowerCase() === 'active')
        .reduce((acc, tr) => acc + toNumber(tr['Monthly Salary']), 0),
    [teachers]
  );

  const totalPayrollPaid = useMemo(
    () =>
      payroll
        .filter((p) => String(p.Status || 'Paid').toLowerCase() === 'paid')
        .reduce((acc, p) => acc + toNumber(p['Net Paid']), 0),
    [payroll]
  );

  const netPay = Math.max(
    0,
    toNumber(pForm['Base Salary']) + toNumber(pForm.Bonus) - toNumber(pForm.Deduction)
  );

  const sortedPayroll = useMemo(
    () =>
      [...payroll].sort((a, b) =>
        String(b.Date || '').localeCompare(String(a.Date || ''))
      ),
    [payroll]
  );

  const activeSlip = useMemo(() => {
    if (sortedPayroll.length === 0) return null;
    if (selectedSlipKey) {
      const found = sortedPayroll.find(
        (p) => String(p.rowIndex) === selectedSlipKey
      );
      if (found) return found;
    }
    return sortedPayroll[0];
  }, [sortedPayroll, selectedSlipKey]);

  const activeTeacherReceiptKey = activeSlip
    ? `teacher:${activeSlip.rowIndex}`
    : '';

  useEffect(() => {
    setCustomReceiptNote(getReceiptCustomNoteForKey(activeTeacherReceiptKey));
    setHasCustomOverride(hasIndividualReceiptNote(activeTeacherReceiptKey));
  }, [activeTeacherReceiptKey]);

  const activeSlipTeacher = useMemo(() => {
    if (!activeSlip) return null;
    return (
      teachers.find(
        (tr) =>
          (activeSlip['Teacher ID'] &&
            String(tr['Teacher ID'] || '') === String(activeSlip['Teacher ID'])) ||
          String(tr['Teacher Name'] || '').toLowerCase() ===
            String(activeSlip['Teacher Name'] || '').toLowerCase()
      ) || null
    );
  }, [activeSlip, teachers]);

  const teacherHistoryForSlip = useMemo(() => {
    if (!activeSlip) return [];
    return sortedPayroll.filter(
      (p) =>
        (activeSlip['Teacher ID'] &&
          String(p['Teacher ID'] || '') === String(activeSlip['Teacher ID'])) ||
        String(p['Teacher Name'] || '').toLowerCase() ===
          String(activeSlip['Teacher Name'] || '').toLowerCase()
    );
  }, [activeSlip, sortedPayroll]);

  function openNewTeacher() {
    setEditingTeacher(null);
    setTForm({
      'Teacher ID': `TCH-${String(teachers.length + 1).padStart(3, '0')}`,
      'Teacher Name': '',
      Phone: '',
      Email: '',
      'Assigned Course': courses[0]?.name || '',
      'Monthly Salary': '',
      'Joining Date': todayISO(),
      Status: 'Active',
      Note: '',
      'Teacher Photo': '',
      'Starting Date': todayISO(),
      'Ending Date': '',
      'Batch Start Time': '',
      'Batch End Time': '',
      'Batch Days': 'Every Day',
      'Room / Lab': '',
      'Portal Locked': 'No',
    });
    setPhotoError('');
    setTeacherModal(true);
  }

  function openEditTeacher(tr: TeacherRecord) {
    setEditingTeacher(tr);
    setTForm({
      'Teacher ID': String(tr['Teacher ID'] || ''),
      'Teacher Name': String(tr['Teacher Name'] || ''),
      Phone: String(tr.Phone || ''),
      Email: String(tr.Email || ''),
      'Assigned Course': String(tr['Assigned Course'] || ''),
      'Monthly Salary': String(tr['Monthly Salary'] ?? ''),
      'Joining Date': String(tr['Joining Date'] || todayISO()).slice(0, 10),
      Status: String(tr.Status || 'Active'),
      Note: String(tr.Note || ''),
      'Teacher Photo': String(tr['Teacher Photo'] || ''),
      'Starting Date': String(tr['Starting Date'] || tr['Joining Date'] || todayISO()).slice(0, 10),
      'Ending Date': tr['Ending Date'] ? String(tr['Ending Date']).slice(0, 10) : '',
      'Batch Start Time': normalizeTimeHHMM(tr['Batch Start Time']),
      'Batch End Time': normalizeTimeHHMM(tr['Batch End Time']),
      'Batch Days': String(tr['Batch Days'] || 'Every Day'),
      'Room / Lab': String(tr['Room / Lab'] || ''),
      'Portal Locked': isTeacherLocked(tr) ? 'Yes' : 'No',
    });
    setPhotoError('');
    setTeacherModal(true);
  }

  async function handleTeacherPhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setPhotoError('');
    try {
      const dataUrl = await compressImageToDataUrl(file, 180, 0.72);
      setTForm((prev) => ({ ...prev, 'Teacher Photo': dataUrl }));
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Failed to process teacher photo.'
      );
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  }

  async function submitTeacher(e: React.FormEvent) {
    e.preventDefault();
    if (!tForm['Teacher Name'].trim()) return;
    setSavingTeacher(true);
    try {
      await onSaveRecord('Teachers', tForm, editingTeacher?.rowIndex);
      setTeacherModal(false);
    } finally {
      setSavingTeacher(false);
    }
  }

  function openNewPayroll(teacher?: TeacherRecord) {
    setEditingPay(null);
    setSyncToExpense(true);
    setPForm({
      Date: todayISO(),
      Month: todayISO().slice(0, 7),
      'Teacher ID': teacher ? String(teacher['Teacher ID'] || '') : '',
      'Teacher Name': teacher ? String(teacher['Teacher Name'] || '') : '',
      'Base Salary': teacher ? String(teacher['Monthly Salary'] ?? '') : '',
      Bonus: '0',
      Deduction: '0',
      'Payment Method': 'Cash',
      Status: 'Paid',
      Note: '',
    });
    setPayModal(true);
  }

  function openEditPayroll(p: TeacherPayrollRecord) {
    setEditingPay(p);
    setSyncToExpense(false);
    setPForm({
      Date: String(p.Date || todayISO()).slice(0, 10),
      Month: String(p.Month || todayISO().slice(0, 7)),
      'Teacher ID': String(p['Teacher ID'] || ''),
      'Teacher Name': String(p['Teacher Name'] || ''),
      'Base Salary': String(p['Base Salary'] ?? ''),
      Bonus: String(p.Bonus ?? '0'),
      Deduction: String(p.Deduction ?? '0'),
      'Payment Method': String(p['Payment Method'] || 'Cash'),
      Status: String(p.Status || 'Paid'),
      Note: String(p.Note || ''),
    });
    setPayModal(true);
  }

  function handleSelectTeacherForPayroll(name: string) {
    const matched = teachers.find(
      (tr) => String(tr['Teacher Name'] || '').toLowerCase() === name.toLowerCase()
    );
    setPForm((prev) => ({
      ...prev,
      'Teacher Name': name,
      'Teacher ID': matched ? String(matched['Teacher ID'] || '') : prev['Teacher ID'],
      'Base Salary': matched ? String(matched['Monthly Salary'] ?? '') : prev['Base Salary'],
    }));
  }

  async function submitPayroll(e: React.FormEvent) {
    e.preventDefault();
    if (!pForm['Teacher Name'].trim()) return;
    setSavingPay(true);
    try {
      const payload = {
        ...pForm,
        'Net Paid': netPay,
      };
      await onSaveRecord('Teacher Payroll', payload, editingPay?.rowIndex);
      if (!editingPay && syncToExpense && pForm.Status === 'Paid' && netPay > 0) {
        await onSaveRecord('Expense Data', {
          Date: pForm.Date,
          Type: 'Expense',
          Category: 'Teacher Salary',
          Amount: netPay,
          'Recipient No': pForm['Teacher ID'] || pForm['Teacher Name'],
          Note: `Salary (${pForm.Month}) - ${pForm['Teacher Name']} via ${pForm['Payment Method']}${pForm.Note ? ` · ${pForm.Note}` : ''}`,
        });
      }
      setPayModal(false);
    } finally {
      setSavingPay(false);
    }
  }

  function exportCsv() {
    if (tab === 'teachers') {
      const headers = ['Teacher ID', 'Teacher Name', 'Phone', 'Email', 'Assigned Course', 'Monthly Salary', 'Joining Date', 'Status', 'Note'];
      const rows = filteredTeachers.map((tr) => headers.map((h) => (tr as unknown as Record<string, unknown>)[h] ?? ''));
      const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
      downloadTextFile('ctl-teachers.csv', csv, 'text/csv;charset=utf-8');
    } else {
      const headers = ['Date', 'Month', 'Teacher ID', 'Teacher Name', 'Base Salary', 'Bonus', 'Deduction', 'Net Paid', 'Payment Method', 'Status', 'Note'];
      const rows = filteredPayroll.map((p) => headers.map((h) => (p as unknown as Record<string, unknown>)[h] ?? ''));
      const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
      downloadTextFile('ctl-teacher-payroll.csv', csv, 'text/csv;charset=utf-8');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('teach.title')}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {readOnly
              ? 'Read-only summary of course instructors and assigned subjects.'
              : 'Manage course instructors, monthly salaries, payroll slips, and optional Expense sync.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {t('exportCsv')}
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={() => (tab === 'teachers' ? openNewTeacher() : openNewPayroll())}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              {tab === 'teachers' ? 'Add Teacher' : 'Pay Salary'}
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
        <div className="rounded-2xl kpi-card-blue text-white p-5">
          <p className="text-xs text-white/80 font-medium">Total Teachers</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{teachers.length}</p>
        </div>
        {readOnly ? (
          <>
            <div className="rounded-2xl kpi-card-green text-white p-5">
              <p className="text-xs text-white/80 font-medium">Active Teachers</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {
                  teachers.filter(
                    (tr) => String(tr.Status || 'Active').toLowerCase() === 'active'
                  ).length
                }
              </p>
            </div>
            <div className="rounded-2xl kpi-card-orange text-white p-5">
              <p className="text-xs text-white/80 font-medium">Courses Covered</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {
                  new Set(
                    teachers
                      .map((tr) => String(tr['Assigned Course'] || '').trim())
                      .filter(Boolean)
                  ).size
                }
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-2xl kpi-card-orange text-white p-5">
              <p className="text-xs text-white/80 font-medium">Active Monthly Payroll</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums">
                {formatBDT(totalMonthlyCommitment)}
              </p>
            </div>
            <div className="rounded-2xl kpi-card-green text-white p-5">
              <p className="text-xs text-white/80 font-medium">Total Salary Paid</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums">
                {formatBDT(totalPayrollPaid)}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('teachers')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'teachers'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Teachers ({teachers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('calendar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'calendar'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Teacher Calendar
          </button>
          <button
            type="button"
            onClick={() => setTab('idcards')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'idcards'
                ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            ID Cards
          </button>
          <button
            type="button"
            onClick={() => setTab('attendance')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'attendance'
                ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            Attendance
          </button>
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => setTab('payroll')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  tab === 'payroll'
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                Salary Payroll ({payroll.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('receipt')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  tab === 'receipt'
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Salary Receipt
              </button>
            </>
          )}
        </div>

        {(tab === 'teachers' || tab === 'payroll') && (
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('search')}
              className={`${inputClass} pl-8 py-1.5 text-xs`}
            />
          </div>
        )}
      </div>

      {/* Teacher Calendar Tab */}
      {tab === 'calendar' && (
        <TeacherCalendarView
          teachers={teachers}
          courses={courses}
          readOnly={readOnly}
          onEditTeacher={readOnly ? undefined : openEditTeacher}
        />
      )}

      {/* Teacher ID Cards Tab */}
      {tab === 'idcards' && (
        <TeacherIdCardPanel
          teachers={teachers}
          initialTeacherRow={idCardTeacherRow}
        />
      )}

      {/* Teacher QR & Manual Attendance Tab */}
      {tab === 'attendance' && (
        <TeacherAttendancePanel
          teachers={teachers}
          attendance={attendance}
          readOnly={readOnly}
          onSaveTeacherAttendance={onSaveTeacherAttendance}
        />
      )}

      {/* Teachers Table */}
      {tab === 'teachers' && (
        <div className="space-y-2 no-print">
        {lockError && (
          <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
            {lockError}
          </div>
        )}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-print">
          {filteredTeachers.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No teachers added yet"
                description={
                  readOnly
                    ? 'No course instructors are listed yet.'
                    : 'Add your course instructors to manage salaries and generate printable payroll slips.'
                }
                actionLabel={readOnly ? undefined : 'Add Teacher'}
                onAction={readOnly ? undefined : openNewTeacher}
              />
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">ID</th>
                  <th className="py-3 px-4 font-medium">Teacher</th>
                  <th className="py-3 px-4 font-medium">Course</th>
                  <th className="py-3 px-4 font-medium">Batch Schedule</th>
                  <th className="py-3 px-4 font-medium">Phone</th>
                  <th className="py-3 px-4 font-medium text-right">Monthly Salary</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Portal Access</th>
                  {!readOnly && (
                    <th className="py-3 px-5 font-medium text-right">{t('actions')}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredTeachers.map((tr) => (
                  <tr key={tr.rowIndex} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-mono text-slate-500">{tr['Teacher ID'] || '—'}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {tr['Teacher Photo'] ? (
                          <img
                            src={String(tr['Teacher Photo'])}
                            alt={tr['Teacher Name']}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-slate-800 flex items-center justify-center text-blue-500 dark:text-slate-400 shrink-0">
                            <User className="w-4 h-4" />
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{tr['Teacher Name']}</p>
                          {tr.Email && <p className="text-[11px] text-slate-400">{tr.Email}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">{tr['Assigned Course'] || '—'}</td>
                    <td className="py-3 px-4">
                      {formatBatchTimeRange(tr['Batch Start Time'], tr['Batch End Time']) ? (
                        <div className="space-y-0.5 text-[11px]">
                          <p className="font-mono font-semibold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatBatchTimeRange(tr['Batch Start Time'], tr['Batch End Time'])}
                          </p>
                          <p className="text-slate-500">
                            {tr['Batch Days'] || 'Every Day'}
                            {tr['Room / Lab'] ? ` · ${tr['Room / Lab']}` : ''}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400 inline-flex items-center gap-1">
                          {tr['Room / Lab'] ? (
                            <>
                              <MapPin className="w-3 h-3" />
                              {tr['Room / Lab']}
                            </>
                          ) : (
                            'Not set'
                          )}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono">{tr.Phone || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {formatBDT(toNumber(tr['Monthly Salary']))}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[11px] font-semibold ${
                          String(tr.Status).toLowerCase() === 'active'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {tr.Status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={readOnly || busyLockRow === tr.rowIndex || !onSetTeacherPortalControls}
                        onClick={() => toggleTeacherPortalLock(tr)}
                        title={
                          isTeacherLocked(tr)
                            ? 'Teacher Portal is LOCKED — click to unlock login'
                            : 'Teacher Portal is UNLOCKED — click to lock login'
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors disabled:opacity-60 ${
                          isTeacherLocked(tr)
                            ? 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                            : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {busyLockRow === tr.rowIndex ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : isTeacherLocked(tr) ? (
                          <Lock className="w-3 h-3" />
                        ) : (
                          <Unlock className="w-3 h-3" />
                        )}
                        {isTeacherLocked(tr) ? 'Portal Off' : 'Portal On'}
                      </button>
                    </td>
                    {!readOnly && (
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIdCardTeacherRow(tr.rowIndex);
                              setTab('idcards');
                            }}
                            title="Generate Teacher ID Card with QR"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[11px] font-semibold hover:bg-teal-100 dark:hover:bg-teal-900/60"
                          >
                            <CreditCard className="w-3 h-3" />
                            ID
                          </button>
                          <button
                            type="button"
                            onClick={() => openNewPayroll(tr)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                          >
                            Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditTeacher(tr)}
                            aria-label={`Edit ${tr['Teacher Name']}`}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onDeleteRecord('Teachers', tr.rowIndex, `Teacher "${tr['Teacher Name']}"`)
                            }
                            aria-label={`Delete ${tr['Teacher Name']}`}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        </div>
      )}

      {/* Payroll Table */}
      {tab === 'payroll' && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-print">
          {filteredPayroll.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No salary payments recorded"
                description="Record monthly teacher salaries to keep payroll history and print salary slips."
                actionLabel="Pay Salary"
                onAction={() => openNewPayroll()}
              />
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Month</th>
                  <th className="py-3 px-4 font-medium">Teacher</th>
                  <th className="py-3 px-4 font-medium text-right">Base</th>
                  <th className="py-3 px-4 font-medium text-right">Bonus / Ded.</th>
                  <th className="py-3 px-4 font-medium text-right">Net Paid</th>
                  <th className="py-3 px-4 font-medium">Method / Status</th>
                  <th className="py-3 px-5 font-medium text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredPayroll.map((p) => (
                  <tr key={p.rowIndex} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-mono whitespace-nowrap">
                      {formatReadableDate(p.Date)}
                    </td>
                    <td className="py-3 px-4 font-medium">{p.Month ? formatMonthLabel(p.Month) : '—'}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{p['Teacher Name']}</p>
                      <p className="font-mono text-[11px] text-slate-400">{p['Teacher ID'] || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatBDT(toNumber(p['Base Salary']))}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      +{toNumber(p.Bonus)} / -{toNumber(p.Deduction)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatBDT(toNumber(p['Net Paid']))}
                    </td>
                    <td className="py-3 px-4">
                      {p['Payment Method'] || 'Cash'} ·{' '}
                      <span
                        className={
                          String(p.Status).toLowerCase() === 'paid'
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-400 font-semibold'
                        }
                      >
                        {p.Status || 'Paid'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSlipKey(String(p.rowIndex));
                            setTab('receipt');
                          }}
                          className="p-1.5 rounded text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                          title="Open Salary Receipt"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditPayroll(p)}
                          className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteRecord(
                              'Teacher Payroll',
                              p.rowIndex,
                              `Payroll (${p.Month}) for "${p['Teacher Name']}"`
                            )
                          }
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Interactive Teacher Salary Pay Receipt Tab */}
      {tab === 'receipt' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <select
              value={activeSlip ? String(activeSlip.rowIndex) : ''}
              onChange={(e) => setSelectedSlipKey(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 min-w-[260px]"
            >
              {sortedPayroll.map((p) => (
                <option key={p.rowIndex} value={String(p.rowIndex)}>
                  {p['Teacher Name']} · {p.Month ? formatMonthLabel(p.Month) : formatReadableDate(p.Date)} · {formatBDT(toNumber(p['Net Paid']))}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-2">
              <ExportPdfButton
                targetRef={salaryReceiptRef}
                filename={`Salary-Receipt-${activeSlip?.['Teacher ID'] || activeSlip?.['Teacher Name'] || 'teacher'}-${activeSlip?.Month || todayISO()}.pdf`}
                disabled={!activeSlip}
                orientation="portrait"
              />
              <button
                type="button"
                disabled={!activeSlip}
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Salary Receipt
              </button>
            </div>
          </div>

          {activeSlip && (
            <div className="no-print max-w-3xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <label
                htmlFor="teacher-receipt-custom-note"
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0"
              >
                Note for {activeSlip['Teacher Name']}&apos;s Slip:
              </label>
              <input
                id="teacher-receipt-custom-note"
                type="text"
                value={customReceiptNote}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomReceiptNote(val);
                  saveReceiptCustomNoteForKey(activeTeacherReceiptKey, val);
                  setHasCustomOverride(true);
                }}
                placeholder="Write a custom note for this salary slip…"
                className={`${inputClass} py-1.5 text-xs flex-1`}
              />
              <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                {customReceiptNote && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomReceiptNote('');
                      saveReceiptCustomNoteForKey(activeTeacherReceiptKey, '');
                      setHasCustomOverride(true);
                    }}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
                  >
                    Clear
                  </button>
                )}
                {hasCustomOverride && (
                  <button
                    type="button"
                    onClick={() => {
                      clearReceiptCustomNoteForKey(activeTeacherReceiptKey);
                      setCustomReceiptNote(getReceiptCustomNote());
                      setHasCustomOverride(false);
                    }}
                    className="text-[11px] font-medium text-blue-600 hover:underline"
                  >
                    Use Default
                  </button>
                )}
              </div>
            </div>
          )}

          {!activeSlip ? (
            <EmptyState
              title="No salary payments yet"
              description="Record a teacher salary payment to generate a printable salary receipt."
              actionLabel="Pay Salary"
              onAction={() => openNewPayroll()}
            />
          ) : (
            <article
              ref={salaryReceiptRef}
              className="print-sheet relative overflow-hidden max-w-3xl mx-auto rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-sm p-6 sm:p-10 space-y-6"
            >
              <ReceiptWatermark sizeClass="w-80 h-80 sm:w-96 sm:h-96" opacityClass="opacity-[0.08]" />

              {/* Header */}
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
                      Teacher Salary Payment Receipt &amp; Payroll Voucher
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <p className="font-semibold text-[#2186F5]">SALARY RECEIPT</p>
                  <p className="font-mono text-slate-600 mt-0.5">
                    Date: {formatReadableDate(activeSlip.Date)}
                  </p>
                  <p className="font-mono text-slate-600">
                    Month: {activeSlip.Month ? formatMonthLabel(activeSlip.Month) : '—'}
                  </p>
                </div>
              </div>

              {/* Teacher Details */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50/90 border border-slate-200">
                <div className="flex items-center gap-3.5">
                  {activeSlipTeacher?.['Teacher Photo'] ? (
                    <img
                      src={String(activeSlipTeacher['Teacher Photo'])}
                      alt={activeSlip['Teacher Name']}
                      className="w-16 h-16 rounded-lg object-cover border border-slate-300"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                      <User className="w-7 h-7" />
                    </div>
                  )}
                  <div className="text-xs space-y-0.5">
                    <p className="text-sm font-bold text-slate-900">
                      {activeSlip['Teacher Name']}
                    </p>
                    {activeSlip['Teacher ID'] && (
                      <p className="font-mono text-slate-600">
                        ID: {activeSlip['Teacher ID']}
                      </p>
                    )}
                    {activeSlipTeacher?.['Assigned Course'] && (
                      <p className="text-slate-600">
                        Course: {activeSlipTeacher['Assigned Course']}
                      </p>
                    )}
                    {activeSlipTeacher?.Phone && (
                      <p className="font-mono text-slate-600">
                        Mobile: {activeSlipTeacher.Phone}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right text-xs space-y-1">
                  <p className="text-slate-500">Payment Method</p>
                  <p className="font-semibold text-slate-900">
                    {activeSlip['Payment Method'] || 'Cash'}
                  </p>
                  <span
                    className={`inline-block text-[11px] font-bold ${
                      String(activeSlip.Status).toLowerCase() === 'paid'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    Status: {activeSlip.Status || 'Paid'}
                  </span>
                </div>
              </div>

              {/* Breakdown Table */}
              <div className="relative z-10">
                <h4 className="text-xs font-bold text-slate-700 mb-2">
                  Salary Breakdown
                </h4>
                <table className="w-full text-left border-collapse text-xs border border-slate-200">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600">
                      <th className="py-2.5 px-3 border-b border-slate-200">Description</th>
                      <th className="py-2.5 px-3 border-b border-slate-200 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-2.5 px-3">Base Monthly Salary</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatBDT(toNumber(activeSlip['Base Salary']))}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3">Bonus / Allowance</td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                        +{formatBDT(toNumber(activeSlip.Bonus))}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3">Deduction / Advance</td>
                      <td className="py-2.5 px-3 text-right font-mono text-red-600">
                        -{formatBDT(toNumber(activeSlip.Deduction))}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-bold text-sm">
                      <td className="py-3 px-3 text-slate-900">Net Paid Amount</td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-700">
                        {formatBDT(toNumber(activeSlip['Net Paid']))}
                      </td>
                    </tr>
                  </tbody>
                </table>
                {activeSlip.Note && (
                  <p className="mt-2.5 text-xs text-slate-600">
                    <strong>Note:</strong> {activeSlip.Note}
                  </p>
                )}
              </div>

              {/* Recent History */}
              {teacherHistoryForSlip.length > 1 && (
                <div className="relative z-10">
                  <h4 className="text-xs font-bold text-slate-700 mb-2">
                    Recent Salary History ({teacherHistoryForSlip.length})
                  </h4>
                  <table className="w-full text-left border-collapse text-xs border border-slate-200">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600">
                        <th className="py-2 px-3 border-b border-slate-200">Date</th>
                        <th className="py-2 px-3 border-b border-slate-200">Month</th>
                        <th className="py-2 px-3 border-b border-slate-200">Method</th>
                        <th className="py-2 px-3 border-b border-slate-200 text-right">Net Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {teacherHistoryForSlip.slice(0, 6).map((h) => (
                        <tr key={h.rowIndex}>
                          <td className="py-1.5 px-3 font-mono">{formatReadableDate(h.Date)}</td>
                          <td className="py-1.5 px-3">{h.Month ? formatMonthLabel(h.Month) : '—'}</td>
                          <td className="py-1.5 px-3">{h['Payment Method'] || 'Cash'}</td>
                          <td className="py-1.5 px-3 text-right font-mono font-semibold text-emerald-700">
                            {formatBDT(toNumber(h['Net Paid']))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Signatures */}
              <div className="relative z-10 pt-8 grid grid-cols-2 gap-10 items-end text-center text-xs text-slate-600">
                <div className="flex flex-col items-center justify-end">
                  <div className="h-16" />
                  <div className="w-full border-t border-slate-400 pt-1.5">
                    Teacher Signature
                  </div>
                </div>
                <AuthorizedSignatureBlock label="Authorized Signature · Computer Training Land" />
              </div>

              <ReceiptCustomNote text={customReceiptNote} receiptKey={activeTeacherReceiptKey} />
              <ReceiptFooterAddress />
            </article>
          )}
        </div>
      )}

      {/* Teacher Modal */}
      {teacherModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 no-print">
          <form
            onSubmit={submitTeacher}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
          >
            <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h3 className="text-base font-semibold">
                {editingTeacher ? 'Edit Teacher' : 'Add Course Teacher'}
              </h3>
              <button type="button" onClick={() => setTeacherModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Teacher Photo Upload Block */}
              <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                {tForm['Teacher Photo'] ? (
                  <img
                    src={tForm['Teacher Photo']}
                    alt="Teacher preview"
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                )}
                <div className="flex-1 min-w-[180px] space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleTeacherPhotoPick}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-medium disabled:opacity-60"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      Upload Photo
                    </button>
                    {tForm['Teacher Photo'] && (
                      <button
                        type="button"
                        onClick={() =>
                          setTForm((prev) => ({ ...prev, 'Teacher Photo': '' }))
                        }
                        className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Saved directly to the Teacher Photo column in Teachers sheet.
                  </p>
                  {photoError && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">{photoError}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Teacher ID">
                <input
                  value={tForm['Teacher ID']}
                  onChange={(e) => setTForm({ ...tForm, 'Teacher ID': e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Teacher Name" required>
                <input
                  value={tForm['Teacher Name']}
                  onChange={(e) => setTForm({ ...tForm, 'Teacher Name': e.target.value })}
                  required
                  className={inputClass}
                />
              </Field>
              <Field label="Phone">
                <input
                  value={tForm.Phone}
                  onChange={(e) => setTForm({ ...tForm, Phone: e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  value={tForm.Email}
                  onChange={(e) => setTForm({ ...tForm, Email: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Assigned Course">
                <input
                  list="ctl-teacher-courses"
                  value={tForm['Assigned Course']}
                  onChange={(e) => setTForm({ ...tForm, 'Assigned Course': e.target.value })}
                  className={inputClass}
                />
                <datalist id="ctl-teacher-courses">
                  {courses.map((c) => (
                    <option key={c.rowIndex} value={c.name} />
                  ))}
                </datalist>
              </Field>
              <Field label="Monthly Salary (BDT)">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={tForm['Monthly Salary']}
                  onChange={(e) => setTForm({ ...tForm, 'Monthly Salary': e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Joining Date">
                <input
                  type="date"
                  value={tForm['Joining Date']}
                  onChange={(e) => setTForm({ ...tForm, 'Joining Date': e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Status">
                <select
                  value={tForm.Status}
                  onChange={(e) => setTForm({ ...tForm, Status: e.target.value })}
                  className={inputClass}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </Field>
              <Field label="Teacher Portal Access">
                <select
                  value={tForm['Portal Locked']}
                  onChange={(e) => setTForm({ ...tForm, 'Portal Locked': e.target.value })}
                  className={inputClass}
                >
                  <option value="No">Unlocked (Can Login)</option>
                  <option value="Yes">Locked (Blocked from Login)</option>
                </select>
              </Field>
              <div className="sm:col-span-2 rounded-xl bg-blue-50/70 dark:bg-slate-800/60 border border-blue-100 dark:border-slate-700 p-4 space-y-3">
                <p className="text-xs font-bold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5" />
                  Teacher Batch Schedule (shown in Teacher Calendar &amp; Course Schedule)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Starting Date">
                    <input
                      type="date"
                      value={tForm['Starting Date']}
                      onChange={(e) => setTForm({ ...tForm, 'Starting Date': e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Ending Date (Optional)">
                    <input
                      type="date"
                      value={tForm['Ending Date']}
                      onChange={(e) => setTForm({ ...tForm, 'Ending Date': e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Batch Start Time">
                    <input
                      type="time"
                      value={tForm['Batch Start Time']}
                      onChange={(e) => setTForm({ ...tForm, 'Batch Start Time': e.target.value })}
                      className={`${inputClass} font-mono`}
                    />
                  </Field>
                  <Field label="Batch End Time">
                    <input
                      type="time"
                      value={tForm['Batch End Time']}
                      onChange={(e) => setTForm({ ...tForm, 'Batch End Time': e.target.value })}
                      className={`${inputClass} font-mono`}
                    />
                  </Field>
                  <Field label="Room / Lab">
                    <input
                      value={tForm['Room / Lab']}
                      onChange={(e) => setTForm({ ...tForm, 'Room / Lab': e.target.value })}
                      placeholder="e.g. Lab 1, Room 202"
                      className={inputClass}
                    />
                  </Field>
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Batch Days
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {(() => {
                        const activeDays = parseBatchDaysList(tForm['Batch Days']);
                        const isEveryDay = activeDays.length === 0;
                        const toggleDay = (d: string) => {
                          const next = activeDays.includes(d)
                            ? activeDays.filter((x) => x !== d)
                            : [...activeDays, d];
                          const ordered = TEACHER_DAY_CHIPS.filter((x) => next.includes(x));
                          setTForm((prev) => ({
                            ...prev,
                            'Batch Days': ordered.length > 0 ? ordered.join(', ') : 'Every Day',
                          }));
                        };
                        return (
                          <>
                            <button
                              type="button"
                              onClick={() => setTForm((prev) => ({ ...prev, 'Batch Days': 'Every Day' }))}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                                isEveryDay
                                  ? 'bg-[#2186F5] border-[#2186F5] text-white'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              Every Day
                            </button>
                            {TEACHER_DAY_CHIPS.map((d) => {
                              const on = activeDays.includes(d);
                              return (
                                <button
                                  key={d}
                                  type="button"
                                  onClick={() => toggleDay(d)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                                    on
                                      ? 'bg-[#2186F5] border-[#2186F5] text-white'
                                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  {d}
                                </button>
                              );
                            })}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
              <div className="sm:col-span-2">
                <Field label="Note">
                  <textarea
                    rows={2}
                    value={tForm.Note}
                    onChange={(e) => setTForm({ ...tForm, Note: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTeacherModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={savingTeacher}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
              >
                {savingTeacher && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payroll Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 no-print">
          <form
            onSubmit={submitPayroll}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
          >
            <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h3 className="text-base font-semibold">
                {editingPay ? 'Edit Salary Payment' : 'Pay Teacher Salary'}
              </h3>
              <button type="button" onClick={() => setPayModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Teacher Name" required>
                <select
                  value={pForm['Teacher Name']}
                  onChange={(e) => handleSelectTeacherForPayroll(e.target.value)}
                  required
                  className={inputClass}
                >
                  <option value="">Select teacher…</option>
                  {teachers.map((tr) => (
                    <option key={tr.rowIndex} value={tr['Teacher Name']}>
                      {tr['Teacher Name']} ({formatBDT(toNumber(tr['Monthly Salary']))})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Salary Month" required>
                <input
                  type="month"
                  value={pForm.Month}
                  onChange={(e) => setPForm({ ...pForm, Month: e.target.value })}
                  required
                  className={inputClass}
                />
              </Field>
              <Field label="Payment Date">
                <input
                  type="date"
                  value={pForm.Date}
                  onChange={(e) => setPForm({ ...pForm, Date: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Base Salary (BDT)">
                <input
                  type="number"
                  step="any"
                  value={pForm['Base Salary']}
                  onChange={(e) => setPForm({ ...pForm, 'Base Salary': e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Bonus (BDT)">
                <input
                  type="number"
                  step="any"
                  value={pForm.Bonus}
                  onChange={(e) => setPForm({ ...pForm, Bonus: e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Deduction (BDT)">
                <input
                  type="number"
                  step="any"
                  value={pForm.Deduction}
                  onChange={(e) => setPForm({ ...pForm, Deduction: e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Payment Method">
                <select
                  value={pForm['Payment Method']}
                  onChange={(e) => setPForm({ ...pForm, 'Payment Method': e.target.value })}
                  className={inputClass}
                >
                  <option value="Cash">Cash</option>
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </Field>
              <Field label="Status">
                <select
                  value={pForm.Status}
                  onChange={(e) => setPForm({ ...pForm, Status: e.target.value })}
                  className={inputClass}
                >
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </select>
              </Field>
              <div className="sm:col-span-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  Net Payable Amount
                </span>
                <span className="text-lg font-bold font-mono tabular-nums text-blue-700 dark:text-blue-300">
                  {formatBDT(netPay)}
                </span>
              </div>
              {!editingPay && (
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncToExpense}
                    onChange={(e) => setSyncToExpense(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Also record this paid salary automatically in <strong>Expense Data</strong>
                </label>
              )}
              <div className="sm:col-span-2">
                <Field label="Note">
                  <input
                    value={pForm.Note}
                    onChange={(e) => setPForm({ ...pForm, Note: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={savingPay}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
              >
                {savingPay && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
