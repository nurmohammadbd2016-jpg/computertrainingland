import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Download,
  X,
  Loader2,
  Camera,
  User,
  Clock,
  Calendar,
  Award,
  Users,
  CreditCard,
  Lock,
  Unlock,
  ShieldCheck,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
} from 'lucide-react';
import type { CourseItem, InvoiceRecord, StudentRecord } from '../types';
import {
  addMinutesToHHMM,
  csvEscape,
  downloadTextFile,
  formatBatchTimeRange,
  formatPlainTextPhone,
  formatReadableDate,
  isDateInRange,
  normalizeDateISO,
  normalizeTimeHHMM,
  parseBatchDaysList,
  todayISO,
} from '../utils/format';
import { compressImageToDataUrl } from '../utils/image';
import { exportRowsToXlsx } from '../utils/xlsx';
import { useLanguage } from '../i18n/LanguageContext';
import { BatchTimeCalendarPreview } from './BatchTimeCalendarPreview';
import { CertificatePanel } from './CertificatePanel';
import { StudentIdCardPanel } from './StudentIdCardPanel';
import { DateRangeFilter } from './DateRangeFilter';
import { EmptyState, Field, inputClass } from './ui';

const EMPTY_STUDENT = {
  Date: todayISO(),
  Type: 'NON-GOVT',
  'Course Category': '',
  'Student ID': '',
  'Student Name': '',
  "Father's Name": '',
  "Mother's Name": '',
  Address: '',
  'Mobile Number': '',
  'Other Contact': '',
  Email: '',
  NID: '',
  'Date of Birth': '',
  'Marital Status': 'Single',
  Religion: '',
  Gender: 'Male',
  'Course Starting Date': todayISO(),
  'Course Ending Date': todayISO(),
  'Batch Start Time': '',
  'Batch End Time': '',
  'Batch Days': '',
  'Student Status': 'Running',
  Note: '',
  'Student Photo': '',
  'Certificate No': '',
  'Certificate Issue Date': '',
  'Certificate Grade': '',
  'Certificate Courses JSON': '',
  'Certificate Taken': 'No',
  'Certificate Taken Date': '',
  'Certificate Receiver': '',
  'Certificate Handover Note': '',
  'Examination Name': '',
  'Subject/Department': '',
  Board: '',
  'Passing Year': '',
  Result: '',
};

function normalizeStudentType(raw: unknown): 'GOVT' | 'NON-GOVT' {
  const s = String(raw || '').trim().toUpperCase();
  if (s === 'GOVT' || s === 'GOVERNMENT') return 'GOVT';
  return 'NON-GOVT';
}

const BATCH_DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;
const BATCH_PRESETS: Array<{ label: string; start: string; end: string }> = [
  { label: '9:00 – 10:30 AM', start: '09:00', end: '10:30' },
  { label: '11:00 AM – 12:30 PM', start: '11:00', end: '12:30' },
  { label: '2:00 – 3:30 PM', start: '14:00', end: '15:30' },
  { label: '4:00 – 5:30 PM', start: '16:00', end: '17:30' },
  { label: '7:00 – 8:30 PM', start: '19:00', end: '20:30' },
];

export interface StudentPrefillSlot {
  date?: string;
  startTime?: string;
  endTime?: string;
}

export function StudentsView({
  students,
  courses,
  invoices = [],
  sheetCourseColors,
  prefillSlot,
  readOnly = false,
  onClearPrefillSlot,
  onOpenCalendar,
  onSaveStudent,
  onDeleteStudent,
  onSetPortalControls,
  onSetCertificateTaken,
}: {
  students: StudentRecord[];
  courses: CourseItem[];
  invoices?: InvoiceRecord[];
  sheetCourseColors?: Record<string, string>;
  prefillSlot?: StudentPrefillSlot | null;
  readOnly?: boolean;
  onClearPrefillSlot?: () => void;
  onOpenCalendar?: (isoDate?: string) => void;
  onSaveStudent: (
    record: Record<string, unknown>,
    rowIndex?: number
  ) => Promise<void>;
  onDeleteStudent: (student: StudentRecord) => void;
  onSetPortalControls?: (params: {
    studentRowIndex: number;
    portalLocked?: boolean;
    certificateLocked?: boolean;
    receiptLocked?: boolean;
    downloadDisabled?: boolean;
    govtInfoLocked?: boolean;
    accessExpiryDate?: string;
  }) => Promise<void>;
  onSetCertificateTaken?: (params: {
    studentRowIndex: number;
    certificateTaken: boolean;
    takenDate?: string;
    receiver?: string;
    handoverNote?: string;
  }) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'GOVT' | 'NON-GOVT'>('ALL');
  const [takenFilter, setTakenFilter] = useState<'ALL' | 'TAKEN' | 'PENDING'>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<StudentRecord | null>(null);
  const [form, setForm] = useState<Record<string, string>>(EMPTY_STUDENT);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [viewTab, setViewTab] = useState<'students' | 'idcards' | 'certificates' | 'taken'>('students');
  const [certStudentRow, setCertStudentRow] = useState<number | null>(null);
  const [idCardStudentRow, setIdCardStudentRow] = useState<number | null>(null);
  const [securityStudentRow, setSecurityStudentRow] = useState<number | null>(null);
  const [expiryDraft, setExpiryDraft] = useState('');
  const [busyControlRow, setBusyControlRow] = useState<number | null>(null);
  const [controlError, setControlError] = useState('');
  const [takenModalStudent, setTakenModalStudent] = useState<StudentRecord | null>(null);
  const [takenForm, setTakenForm] = useState({
    taken: true,
    takenDate: todayISO(),
    receiver: '',
    handoverNote: '',
  });
  const [savingTaken, setSavingTaken] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isFlagYes = (v?: string) => {
    const s = String(v || '').trim().toLowerCase();
    return s === 'yes' || s === 'true' || s === '1' || s === 'locked';
  };
  const isFlagNo = (v?: string) => {
    const s = String(v || '').trim().toLowerCase();
    return s === 'no' || s === 'false' || s === '0' || s === 'unlocked';
  };

  const securityStudent = useMemo(
    () =>
      securityStudentRow
        ? students.find((s) => s.rowIndex === securityStudentRow) || null
        : null,
    [securityStudentRow, students]
  );

  React.useEffect(() => {
    if (securityStudent) {
      setExpiryDraft(normalizeDateISO(securityStudent['Access Expiry Date']));
    }
  }, [securityStudent]);

  async function togglePortalControl(
    student: StudentRecord,
    patch: {
      portalLocked?: boolean;
      certificateLocked?: boolean;
      receiptLocked?: boolean;
      downloadDisabled?: boolean;
      govtInfoLocked?: boolean;
      accessExpiryDate?: string;
    }
  ) {
    if (!onSetPortalControls || readOnly) return;
    setBusyControlRow(student.rowIndex);
    setControlError('');
    try {
      await onSetPortalControls({
        studentRowIndex: student.rowIndex,
        ...patch,
      });
    } catch (err) {
      setControlError(
        err instanceof Error ? err.message : 'Failed to update access control.'
      );
    } finally {
      setBusyControlRow(null);
    }
  }

  function openTakenModal(s: StudentRecord, defaultTaken = true) {
    setTakenModalStudent(s);
    setControlError('');
    setTakenForm({
      taken: defaultTaken,
      takenDate: normalizeDateISO(s['Certificate Taken Date']) || todayISO(),
      receiver: String(s['Certificate Receiver'] || s['Student Name'] || ''),
      handoverNote: String(s['Certificate Handover Note'] || ''),
    });
  }

  async function handleSaveTaken(e: React.FormEvent) {
    e.preventDefault();
    if (!takenModalStudent) return;
    setSavingTaken(true);
    setControlError('');
    try {
      if (onSetCertificateTaken) {
        await onSetCertificateTaken({
          studentRowIndex: takenModalStudent.rowIndex,
          certificateTaken: takenForm.taken,
          takenDate: takenForm.taken ? takenForm.takenDate : '',
          receiver: takenForm.taken ? takenForm.receiver.trim() : '',
          handoverNote: takenForm.taken ? takenForm.handoverNote.trim() : '',
        });
      } else {
        const merged: Record<string, unknown> = {
          ...takenModalStudent,
          'Certificate Taken': takenForm.taken ? 'Yes' : 'No',
          'Certificate Taken Date': takenForm.taken ? takenForm.takenDate : '',
          'Certificate Receiver': takenForm.taken ? takenForm.receiver.trim() : '',
          'Certificate Handover Note': takenForm.taken ? takenForm.handoverNote.trim() : '',
        };
        delete merged.rowIndex;
        await onSaveStudent(merged, takenModalStudent.rowIndex);
      }
      setTakenModalStudent(null);
    } catch (err) {
      setControlError(
        err instanceof Error ? err.message : 'Failed to update Certificate Taken Register.'
      );
    } finally {
      setSavingTaken(false);
    }
  }

  // If user clicked an empty hour slot in Course Calendar, open registration pre-filled
  React.useEffect(() => {
    if (!prefillSlot || readOnly) return;
    setEditingRow(null);
    setForm({
      ...EMPTY_STUDENT,
      Date: todayISO(),
      'Course Starting Date': prefillSlot.date || todayISO(),
      'Course Ending Date': prefillSlot.date || todayISO(),
      'Batch Start Time': normalizeTimeHHMM(prefillSlot.startTime),
      'Batch End Time': normalizeTimeHHMM(prefillSlot.endTime),
      'Batch Days': 'Every Day',
    });
    setError('');
    setModalOpen(true);
    onClearPrefillSlot?.();
  }, [prefillSlot, readOnly, onClearPrefillSlot]);

  const courseOptions = useMemo(() => {
    const set = new Set<string>(courses.map((c) => c.name));
    students.forEach((s) => {
      if (s['Course Category']) set.add(String(s['Course Category']));
    });
    return Array.from(set).filter(Boolean).sort();
  }, [courses, students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (courseFilter !== 'ALL' && s['Course Category'] !== courseFilter) {
        return false;
      }
      if (typeFilter !== 'ALL' && normalizeStudentType(s.Type) !== typeFilter) {
        return false;
      }
      if (!isDateInRange(s.Date, fromDate, toDate)) return false;
      if (!q) return true;
      return (
        String(s['Student Name'] || '').toLowerCase().includes(q) ||
        String(s['Student ID'] || '').toLowerCase().includes(q) ||
        String(s['Mobile Number'] || '').toLowerCase().includes(q) ||
        String(s.Email || '').toLowerCase().includes(q) ||
        String(s['Course Category'] || '').toLowerCase().includes(q) ||
        String(s['Batch Days'] || '').toLowerCase().includes(q) ||
        String(s['Certificate No'] || '').toLowerCase().includes(q)
      );
    });
  }, [students, search, courseFilter, typeFilter, fromDate, toDate]);

  const takenStats = useMemo(() => {
    const takenCount = students.filter((s) => isFlagYes(s['Certificate Taken'])).length;
    return { total: students.length, taken: takenCount, pending: Math.max(0, students.length - takenCount) };
  }, [students]);

  const takenFiltered = useMemo(() => {
    return filtered.filter((s) => {
      const taken = isFlagYes(s['Certificate Taken']);
      if (takenFilter === 'TAKEN' && !taken) return false;
      if (takenFilter === 'PENDING' && taken) return false;
      return true;
    });
  }, [filtered, takenFilter]);

  function openNew() {
    setEditingRow(null);
    setForm({ ...EMPTY_STUDENT, Date: todayISO() });
    setError('');
    setModalOpen(true);
  }

  function openEdit(s: StudentRecord) {
    setEditingRow(s);
    setForm({
      Date: normalizeDateISO(s.Date) || todayISO(),
      Type: normalizeStudentType(s.Type),
      'Course Category': String(s['Course Category'] || ''),
      'Student ID': String(s['Student ID'] || ''),
      'Student Name': String(s['Student Name'] || ''),
      "Father's Name": String(s["Father's Name"] || ''),
      "Mother's Name": String(s["Mother's Name"] || ''),
      Address: String(s.Address || ''),
      'Mobile Number': String(s['Mobile Number'] || ''),
      'Other Contact': String(s['Other Contact'] || ''),
      Email: String(s.Email || ''),
      NID: String(s.NID || ''),
      'Date of Birth': normalizeDateISO(s['Date of Birth']),
      'Marital Status': String(s['Marital Status'] || ''),
      Religion: String(s.Religion || ''),
      Gender: String(s.Gender || ''),
      'Course Starting Date': normalizeDateISO(s['Course Starting Date']),
      'Course Ending Date': normalizeDateISO(s['Course Ending Date']),
      'Batch Start Time': normalizeTimeHHMM(s['Batch Start Time']),
      'Batch End Time': normalizeTimeHHMM(s['Batch End Time']),
      'Batch Days': String(s['Batch Days'] || ''),
      'Student Status': String(s['Student Status'] || 'Running'),
      Note: String(s.Note || ''),
      'Student Photo': String(s['Student Photo'] || ''),
      'Certificate No': String(s['Certificate No'] || ''),
      'Certificate Issue Date': normalizeDateISO(s['Certificate Issue Date']),
      'Certificate Grade': String(s['Certificate Grade'] || ''),
      'Certificate Courses JSON': String(s['Certificate Courses JSON'] || ''),
      'Certificate Taken': isFlagYes(s['Certificate Taken']) ? 'Yes' : 'No',
      'Certificate Taken Date': normalizeDateISO(s['Certificate Taken Date']),
      'Certificate Receiver': String(s['Certificate Receiver'] || ''),
      'Certificate Handover Note': String(s['Certificate Handover Note'] || ''),
      'Examination Name': String(s['Examination Name'] || ''),
      'Subject/Department': String(s['Subject/Department'] || ''),
      Board: String(s.Board || ''),
      'Passing Year': formatPlainTextPhone(s['Passing Year'] || ''),
      Result: String(s.Result || ''),
    });
    setError('');
    setModalOpen(true);
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const dataUrl = await compressImageToDataUrl(file, 180, 0.72);
      setForm((prev) => ({ ...prev, 'Student Photo': dataUrl }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to process student photo.'
      );
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form['Student Name'].trim()) {
      setError('Student Name is required.');
      return;
    }
    if (!form['Mobile Number'].trim()) {
      setError('Mobile Number is required.');
      return;
    }
    if (
      form['Course Starting Date'] &&
      form['Course Ending Date'] &&
      form['Course Ending Date'] < form['Course Starting Date']
    ) {
      setError('Course ending date cannot be earlier than starting date.');
      return;
    }
    if (
      form['Batch Start Time'] &&
      form['Batch End Time'] &&
      form['Batch End Time'] <= form['Batch Start Time']
    ) {
      setError('Batch end time must be later than batch start time.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        'Mobile Number': formatPlainTextPhone(form['Mobile Number']),
        'Other Contact': formatPlainTextPhone(form['Other Contact']),
        'Student ID': formatPlainTextPhone(form['Student ID']),
        NID: formatPlainTextPhone(form.NID),
        'Batch Start Time': normalizeTimeHHMM(form['Batch Start Time']),
        'Batch End Time':
          form['Batch Start Time'] && !form['Batch End Time']
            ? addMinutesToHHMM(form['Batch Start Time'], 60)
            : normalizeTimeHHMM(form['Batch End Time']),
        'Batch Days':
          form['Batch Days'].trim() ||
          (normalizeTimeHHMM(form['Batch Start Time']) ? 'Every Day' : ''),
        'Passing Year': formatPlainTextPhone(form['Passing Year']),
      };
      await onSaveStudent(payload, editingRow?.rowIndex);
      setModalOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save student record.'
      );
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const headers = [
      'Date',
      'Type',
      'Course Category',
      'Student ID',
      'Student Name',
      "Father's Name",
      "Mother's Name",
      'Address',
      'Mobile Number',
      'Other Contact',
      'Email',
      'NID',
      'Date of Birth',
      'Marital Status',
      'Religion',
      'Gender',
      'Course Starting Date',
      'Course Ending Date',
      'Batch Start Time',
      'Batch End Time',
      'Batch Days',
      'Student Status',
      'Certificate No',
      'Certificate Taken',
      'Certificate Taken Date',
      'Certificate Receiver',
      'Certificate Handover Note',
      'Examination Name',
      'Subject/Department',
      'Board',
      'Passing Year',
      'Result',
      'Note',
    ];
    const rows = filtered.map((s) =>
      headers.map((h) => csvEscape(s[h as keyof StudentRecord])).join(',')
    );
    downloadTextFile(
      'ctl-students.csv',
      [headers.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
  }

  function handleExportTakenXlsx() {
    const rows = takenFiltered.map((s, idx) => ({
      '#': idx + 1,
      'Student ID': s['Student ID'] || '',
      'Student Name': s['Student Name'] || '',
      Type: normalizeStudentType(s.Type),
      Course: s['Course Category'] || '',
      'Mobile Number': s['Mobile Number'] || '',
      'Course Status': s['Student Status'] || 'Running',
      'Certificate No': s['Certificate No'] || '',
      'Certificate Taken': isFlagYes(s['Certificate Taken']) ? 'Taken' : 'Pending',
      'Taken Date': normalizeDateISO(s['Certificate Taken Date']) || '',
      Receiver: s['Certificate Receiver'] || '',
      'Handover Note': s['Certificate Handover Note'] || '',
    }));
    exportRowsToXlsx('ctl-certificate-taken-register.xlsx', 'Certificate Taken', rows);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t('stu.title')}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} of {students.length} students · Student Info tab
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenCalendar && (
            <button
              type="button"
              onClick={() => onOpenCalendar()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-[#1A73E8] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 whitespace-nowrap shrink-0"
            >
              <Calendar className="w-3.5 h-3.5" />
              Course Calendar
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            {t('exportCsv')}
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('stu.add')}
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs: Student Directory / ID Cards / Certificates */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setViewTab('students')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              viewTab === 'students'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Students ({students.length})
          </button>
          <button
            type="button"
            onClick={() => setViewTab('idcards')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              viewTab === 'idcards'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            ID Cards
          </button>
          <button
            type="button"
            onClick={() => setViewTab('certificates')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              viewTab === 'certificates'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            Certificates
          </button>
          <button
            type="button"
            onClick={() => setViewTab('taken')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              viewTab === 'taken'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Taken Register ({takenStats.taken})
          </button>
        </div>
      </div>

      {viewTab === 'idcards' ? (
        <StudentIdCardPanel
          students={students}
          initialStudentRow={idCardStudentRow}
        />
      ) : viewTab === 'certificates' ? (
        <CertificatePanel
          students={students}
          courses={courses}
          invoices={invoices}
          initialStudentRow={certStudentRow}
          readOnly={readOnly}
          onSaveStudent={onSaveStudent}
        />
      ) : viewTab === 'taken' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl kpi-card-blue text-white p-4">
              <p className="text-xs text-white/80 font-medium">Total Students</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{takenStats.total}</p>
            </div>
            <div className="rounded-2xl kpi-card-green text-white p-4">
              <p className="text-xs text-white/80 font-medium">Certificate Taken</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{takenStats.taken}</p>
            </div>
            <div className="rounded-2xl kpi-card-orange text-white p-4">
              <p className="text-xs text-white/80 font-medium">Pending Handover</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{takenStats.pending}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, ID, cert no…"
                  className={`${inputClass} pl-8 py-1.5 text-xs`}
                />
              </div>
              <select
                value={takenFilter}
                onChange={(e) => setTakenFilter(e.target.value as 'ALL' | 'TAKEN' | 'PENDING')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">All Statuses</option>
                <option value="TAKEN">Taken Only</option>
                <option value="PENDING">Pending Only</option>
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'GOVT' | 'NON-GOVT')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">All Types</option>
                <option value="GOVT">GOVT</option>
                <option value="NON-GOVT">NON-GOVT</option>
              </select>
            </div>
            <button
              type="button"
              disabled={takenFiltered.length === 0}
              onClick={handleExportTakenXlsx}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export XLSX
            </button>
          </div>

          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm overflow-x-auto">
            {takenFiltered.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="No matching records"
                  description="Adjust filters or register students to track certificate handovers."
                />
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                    <th className="py-3 px-4 font-medium">Student &amp; ID</th>
                    <th className="py-3 px-3 font-medium">Type</th>
                    <th className="py-3 px-3 font-medium">Course</th>
                    <th className="py-3 px-3 font-medium">Cert No</th>
                    <th className="py-3 px-3 font-medium">Taken Status</th>
                    <th className="py-3 px-3 font-medium">Taken Date</th>
                    <th className="py-3 px-3 font-medium">Receiver &amp; Note</th>
                    {!readOnly && <th className="py-3 px-4 font-medium text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {takenFiltered.map((s) => {
                    const taken = isFlagYes(s['Certificate Taken']);
                    const stType = normalizeStudentType(s.Type);
                    return (
                      <tr key={s.rowIndex} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{s['Student Name']}</p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {s['Student ID'] || `ROW-${s.rowIndex}`} · {s['Mobile Number'] || '—'}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${stType === 'GOVT' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                            {stType}
                          </span>
                        </td>
                        <td className="py-3 px-3">{s['Course Category'] || '—'}</td>
                        <td className="py-3 px-3 font-mono">{s['Certificate No'] || '—'}</td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${taken ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'}`}>
                            {taken && <CheckCircle2 className="w-3 h-3" />}
                            {taken ? 'Taken' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono whitespace-nowrap">
                          {s['Certificate Taken Date'] ? formatReadableDate(s['Certificate Taken Date']) : '—'}
                        </td>
                        <td className="py-3 px-3 max-w-[200px]">
                          <p className="text-slate-800 dark:text-slate-200 truncate">{s['Certificate Receiver'] || '—'}</p>
                          {s['Certificate Handover Note'] && (
                            <p className="text-[11px] text-slate-400 truncate">{s['Certificate Handover Note']}</p>
                          )}
                        </td>
                        {!readOnly && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openTakenModal(s, !taken)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${taken ? 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}`}
                            >
                              {taken ? 'Edit / Undo' : 'Mark Taken'}
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </div>
      ) : (
        <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, mobile, email…"
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select
          aria-label="Filter students by course"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        >
          <option value="ALL">All Courses</option>
          {courseOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter students by type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'GOVT' | 'NON-GOVT')}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        >
          <option value="ALL">All Types</option>
          <option value="GOVT">GOVT</option>
          <option value="NON-GOVT">NON-GOVT</option>
        </select>
        <DateRangeFilter
          fromDate={fromDate}
          toDate={toDate}
          onChange={(f, td) => {
            setFromDate(f);
            setToDate(td);
          }}
        />
      </div>

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No student records yet"
              description={
                readOnly
                  ? 'No students are currently registered.'
                  : 'Register students with full profile details and photo saved directly to the Student Info tab.'
              }
              actionLabel={readOnly ? undefined : t('stu.add')}
              onAction={readOnly ? undefined : openNew}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium whitespace-nowrap">Photo &amp; ID</th>
                  <th className="py-3 px-4 font-medium">Student &amp; Guardian</th>
                  <th className="py-3 px-4 font-medium">Course</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Mobile / Contact</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Schedule</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Portal &amp; Cert Access</th>
                  <th className="py-3 px-5 font-medium text-right whitespace-nowrap">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.map((s) => {
                  const portalLocked = isFlagYes(s['Portal Locked']);
                  const certLocked = !isFlagNo(s['Certificate Locked']);
                  const rowBusy = busyControlRow === s.rowIndex;
                  const studentType = normalizeStudentType(s.Type);
                  const certTaken = isFlagYes(s['Certificate Taken']);
                  return (
                  <tr
                    key={s.rowIndex}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3 px-5 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        {s['Student Photo'] ? (
                          <img
                            src={String(s['Student Photo'])}
                            alt={s['Student Name']}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-slate-800 flex items-center justify-center text-blue-500 dark:text-slate-400 shrink-0">
                            <User className="w-4 h-4" />
                          </div>
                        )}
                        <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                          {s['Student ID'] || `ROW-${s.rowIndex}`}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 min-w-[180px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {s['Student Name']}
                        </p>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                            studentType === 'GOVT'
                              ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {studentType}
                        </span>
                        {certTaken && (
                          <span
                            title={`Certificate Taken${s['Certificate Taken Date'] ? ` · ${formatReadableDate(s['Certificate Taken Date'])}` : ''}`}
                            className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            Cert Taken
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {s["Father's Name"]
                          ? `S/O ${s["Father's Name"]}`
                          : s.Email || '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                      {s['Course Category'] || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <p>{s['Mobile Number'] || '—'}</p>
                      {s['Other Contact'] && (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          {s['Other Contact']}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      <p className="font-mono">
                        {s['Course Starting Date']
                          ? `${formatReadableDate(s['Course Starting Date'])} – ${formatReadableDate(s['Course Ending Date'] || s['Course Starting Date'])}`
                          : formatReadableDate(s.Date)}
                      </p>
                      {(s['Batch Start Time'] || s['Batch Days']) && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenCalendar?.(
                              normalizeDateISO(s['Course Starting Date']) || undefined
                            )
                          }
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#1A73E8] dark:text-blue-400 hover:underline"
                          title="View this batch on Course Calendar"
                        >
                          <Clock className="w-3 h-3" />
                          <span>
                            {formatBatchTimeRange(
                              s['Batch Start Time'],
                              s['Batch End Time']
                            ) || 'Time not set'}
                            {s['Batch Days'] ? ` · ${s['Batch Days']}` : ''}
                          </span>
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {s['Student Status'] || 'Running'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={readOnly || rowBusy || !onSetPortalControls}
                          onClick={() =>
                            togglePortalControl(s, { portalLocked: !portalLocked })
                          }
                          title={
                            portalLocked
                              ? 'Student Portal is LOCKED — click to unlock login'
                              : 'Student Portal is UNLOCKED — click to lock login'
                          }
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors disabled:opacity-60 ${
                            portalLocked
                              ? 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                              : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {portalLocked ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <Unlock className="w-3 h-3" />
                          )}
                          {portalLocked ? 'Portal Off' : 'Portal On'}
                        </button>
                        <button
                          type="button"
                          disabled={readOnly || rowBusy || !onSetPortalControls}
                          onClick={() =>
                            togglePortalControl(s, { certificateLocked: !certLocked })
                          }
                          title={
                            certLocked
                              ? 'Certificate is LOCKED — click to unlock'
                              : 'Certificate is UNLOCKED — click to lock'
                          }
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors disabled:opacity-60 ${
                            certLocked
                              ? 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                              : 'border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          }`}
                        >
                          {certLocked ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <Award className="w-3 h-3" />
                          )}
                          {certLocked ? 'Cert Off' : 'Cert On'}
                        </button>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => {
                              setSecurityStudentRow(s.rowIndex);
                              setControlError('');
                            }}
                            title="Manage Student Portal security locks & access expiry"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-teal-400 transition-colors"
                          >
                            <ShieldCheck className="w-3 h-3 text-teal-600" />
                            Security
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIdCardStudentRow(s.rowIndex);
                            setViewTab('idcards');
                          }}
                          title="Generate Student ID Card with Attendance QR"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                        >
                          <CreditCard className="w-3 h-3" />
                          ID
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCertStudentRow(s.rowIndex);
                            setViewTab('certificates');
                          }}
                          title="Generate Certificate"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                        >
                          <Award className="w-3 h-3" />
                          Cert
                        </button>
                        {!readOnly && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-3 h-3" />
                              {t('edit')}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteStudent(s)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="w-3 h-3" />
                              {t('delete')}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
        </>
      )}

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingRow ? 'Edit Student Record' : 'Register New Student'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="overflow-y-auto p-6 space-y-4"
            >
              {/* Student Photo Upload Block */}
              <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                {form['Student Photo'] ? (
                  <img
                    src={form['Student Photo']}
                    alt="Student preview"
                    className="w-20 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 shrink-0">
                    <User className="w-7 h-7" />
                  </div>
                )}
                <div className="flex-1 min-w-[200px] space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoPick}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-medium disabled:opacity-60"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      {t('stu.uploadPhoto')}
                    </button>
                    {form['Student Photo'] && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, 'Student Photo': '' }))
                        }
                        className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        {t('stu.removePhoto')}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('stu.photoHint')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <Field label="Admission Date" required>
                  <input
                    type="date"
                    value={form.Date}
                    onChange={(e) => setForm({ ...form, Date: e.target.value })}
                    className={inputClass}
                    required
                  />
                </Field>
                <Field label="Type (GOVT / NON-GOVT)" required>
                  <select
                    value={form.Type || 'NON-GOVT'}
                    onChange={(e) => setForm({ ...form, Type: e.target.value })}
                    className={inputClass}
                  >
                    <option value="NON-GOVT">NON-GOVT</option>
                    <option value="GOVT">GOVT</option>
                  </select>
                </Field>
                <Field label="Student ID">
                  <input
                    type="text"
                    value={form['Student ID']}
                    onChange={(e) =>
                      setForm({ ...form, 'Student ID': e.target.value })
                    }
                    placeholder="e.g. STU-101"
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                <Field label="Course Category">
                  {courseOptions.length > 0 ? (
                    <select
                      value={form['Course Category']}
                      onChange={(e) =>
                        setForm({ ...form, 'Course Category': e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="">Select course…</option>
                      {courseOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={form['Course Category']}
                      onChange={(e) =>
                        setForm({ ...form, 'Course Category': e.target.value })
                      }
                      placeholder="Course name"
                      className={inputClass}
                    />
                  )}
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Student Name" required>
                  <input
                    type="text"
                    value={form['Student Name']}
                    onChange={(e) =>
                      setForm({ ...form, 'Student Name': e.target.value })
                    }
                    required
                    className={inputClass}
                  />
                </Field>
                <Field label="Father's Name">
                  <input
                    type="text"
                    value={form["Father's Name"]}
                    onChange={(e) =>
                      setForm({ ...form, "Father's Name": e.target.value })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Mother's Name">
                  <input
                    type="text"
                    value={form["Mother's Name"]}
                    onChange={(e) =>
                      setForm({ ...form, "Mother's Name": e.target.value })
                    }
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Mobile Number" required>
                  <input
                    type="text"
                    value={form['Mobile Number']}
                    onChange={(e) =>
                      setForm({ ...form, 'Mobile Number': e.target.value })
                    }
                    placeholder="01XXXXXXXXX"
                    className={`${inputClass} font-mono`}
                    required
                  />
                </Field>
                <Field label="Other Contact">
                  <input
                    type="text"
                    value={form['Other Contact']}
                    onChange={(e) =>
                      setForm({ ...form, 'Other Contact': e.target.value })
                    }
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                <Field label="Email">
                  <input
                    type="email"
                    value={form.Email}
                    onChange={(e) => setForm({ ...form, Email: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <Field label="NID / Birth Reg">
                  <input
                    type="text"
                    value={form.NID}
                    onChange={(e) => setForm({ ...form, NID: e.target.value })}
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                <Field label="Date of Birth">
                  <input
                    type="date"
                    value={form['Date of Birth']}
                    onChange={(e) =>
                      setForm({ ...form, 'Date of Birth': e.target.value })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Marital Status">
                  <select
                    value={form['Marital Status']}
                    onChange={(e) =>
                      setForm({ ...form, 'Marital Status': e.target.value })
                    }
                    className={inputClass}
                  >
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Other">Other</option>
                  </select>
                </Field>
                <Field label="Gender">
                  <select
                    value={form.Gender}
                    onChange={(e) => setForm({ ...form, Gender: e.target.value })}
                    className={inputClass}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Religion">
                  <input
                    type="text"
                    value={form.Religion}
                    onChange={(e) =>
                      setForm({ ...form, Religion: e.target.value })
                    }
                    className={inputClass}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Address">
                    <input
                      type="text"
                      value={form.Address}
                      onChange={(e) =>
                        setForm({ ...form, Address: e.target.value })
                      }
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Course Starting Date">
                  <input
                    type="date"
                    value={form['Course Starting Date']}
                    onChange={(e) =>
                      setForm({ ...form, 'Course Starting Date': e.target.value })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Course Ending Date">
                  <input
                    type="date"
                    value={form['Course Ending Date']}
                    onChange={(e) =>
                      setForm({ ...form, 'Course Ending Date': e.target.value })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Student Status">
                  <select
                    value={form['Student Status']}
                    onChange={(e) =>
                      setForm({ ...form, 'Student Status': e.target.value })
                    }
                    className={inputClass}
                  >
                    <option value="Running">Running</option>
                    <option value="Completed">Completed</option>
                    <option value="Pending">Pending</option>
                    <option value="Dropped">Dropped</option>
                  </select>
                </Field>
              </div>

              {/* Custom Course Batch Time & Interactive Google Calendar Preview */}
              <div className="space-y-3 p-4 rounded-xl bg-blue-50/40 dark:bg-slate-950/60 border border-blue-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#1A73E8]" />
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Custom Course Batch Time (Synced with Course Calendar)
                    </h4>
                  </div>
                  {(form['Batch Start Time'] || form['Batch End Time'] || form['Batch Days']) && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          'Batch Start Time': '',
                          'Batch End Time': '',
                          'Batch Days': '',
                        }))
                      }
                      className="text-[11px] font-medium text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                    >
                      Clear Batch Time
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Batch Start Time">
                    <input
                      type="time"
                      value={form['Batch Start Time']}
                      onChange={(e) => {
                        const start = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          'Batch Start Time': start,
                          'Batch End Time':
                            start && (!prev['Batch End Time'] || prev['Batch End Time'] <= start)
                              ? addMinutesToHHMM(start, 90)
                              : prev['Batch End Time'],
                        }));
                      }}
                      className={`${inputClass} font-mono`}
                    />
                  </Field>
                  <Field label="Batch End Time">
                    <input
                      type="time"
                      value={form['Batch End Time']}
                      onChange={(e) =>
                        setForm({ ...form, 'Batch End Time': e.target.value })
                      }
                      className={`${inputClass} font-mono`}
                    />
                  </Field>
                </div>

                {/* Quick Batch Time Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 mr-1">Presets:</span>
                  {BATCH_PRESETS.map((preset) => {
                    const active =
                      form['Batch Start Time'] === preset.start &&
                      form['Batch End Time'] === preset.end;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            'Batch Start Time': preset.start,
                            'Batch End Time': preset.end,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                          active
                            ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#1A73E8]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Batch Days Toggle Chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 mr-1">Batch Days:</span>
                  {(() => {
                    const selectedDays = parseBatchDaysList(form['Batch Days']);
                    const isDaily = selectedDays.length === 0;
                    const toggleDay = (day: string) => {
                      const next = selectedDays.includes(day)
                        ? selectedDays.filter((d) => d !== day)
                        : [...selectedDays, day];
                      const ordered = BATCH_DAYS.filter((d) => next.includes(d));
                      setForm((prev) => ({
                        ...prev,
                        'Batch Days': ordered.length > 0 ? ordered.join(', ') : 'Every Day',
                      }));
                    };
                    return (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, 'Batch Days': 'Every Day' }))
                          }
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                            isDaily
                              ? 'bg-[#0B57D0] border-[#0B57D0] text-white'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0B57D0]'
                          }`}
                        >
                          Every Day
                        </button>
                        {BATCH_DAYS.map((day) => {
                          const on = selectedDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => toggleDay(day)}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                                on
                                  ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#1A73E8]'
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </>
                    );
                  })()}
                </div>

                {/* Live Google Calendar–style Batch Slot Preview */}
                <BatchTimeCalendarPreview
                  students={students}
                  courses={courses}
                  sheetCourseColors={sheetCourseColors}
                  editingRowIndex={editingRow?.rowIndex}
                  previewDateISO={form['Course Starting Date'] || form.Date}
                  draftStudentName={form['Student Name']}
                  draftCourseName={form['Course Category']}
                  draftStartTime={form['Batch Start Time']}
                  draftEndTime={form['Batch End Time']}
                  draftBatchDays={form['Batch Days']}
                  onSelectTimeSlot={(startHHMM, endHHMM) =>
                    setForm((prev) => ({
                      ...prev,
                      'Batch Start Time': startHHMM,
                      'Batch End Time': endHHMM,
                    }))
                  }
                  onOpenFullCalendar={
                    onOpenCalendar
                      ? (isoDate) => {
                          setModalOpen(false);
                          onOpenCalendar(isoDate);
                        }
                      : undefined
                  }
                />
              </div>

              {/* Last Education Section */}
              <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/50 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-300">
                  Last Education
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <Field label="Examination Name">
                    <input
                      list="ctl-edu-exams"
                      value={form['Examination Name']}
                      onChange={(e) =>
                        setForm({ ...form, 'Examination Name': e.target.value })
                      }
                      placeholder="e.g. SSC / HSC"
                      className={inputClass}
                    />
                    <datalist id="ctl-edu-exams">
                      <option value="JSC / JDC" />
                      <option value="SSC" />
                      <option value="Dakhil" />
                      <option value="SSC (Vocational)" />
                      <option value="HSC" />
                      <option value="Alim" />
                      <option value="Diploma" />
                      <option value="Honors" />
                      <option value="Degree" />
                      <option value="Masters" />
                    </datalist>
                  </Field>
                  <Field label="Subject/Department">
                    <input
                      list="ctl-edu-subjects"
                      value={form['Subject/Department']}
                      onChange={(e) =>
                        setForm({ ...form, 'Subject/Department': e.target.value })
                      }
                      placeholder="e.g. Science"
                      className={inputClass}
                    />
                    <datalist id="ctl-edu-subjects">
                      <option value="Science" />
                      <option value="Humanities" />
                      <option value="Business Studies" />
                      <option value="General" />
                      <option value="Computer Technology" />
                      <option value="Electrical Technology" />
                    </datalist>
                  </Field>
                  <Field label="Board">
                    <input
                      list="ctl-edu-boards"
                      value={form.Board}
                      onChange={(e) =>
                        setForm({ ...form, Board: e.target.value })
                      }
                      placeholder="e.g. Dinajpur"
                      className={inputClass}
                    />
                    <datalist id="ctl-edu-boards">
                      <option value="Dinajpur" />
                      <option value="Dhaka" />
                      <option value="Rajshahi" />
                      <option value="Chattogram" />
                      <option value="Cumilla" />
                      <option value="Jashore" />
                      <option value="Sylhet" />
                      <option value="Barishal" />
                      <option value="Mymensingh" />
                      <option value="Madrasah" />
                      <option value="Technical" />
                    </datalist>
                  </Field>
                  <Field label="Passing Year">
                    <input
                      value={form['Passing Year']}
                      onChange={(e) =>
                        setForm({ ...form, 'Passing Year': e.target.value })
                      }
                      placeholder="e.g. 2022"
                      className={`${inputClass} font-mono`}
                    />
                  </Field>
                  <Field label="Result">
                    <input
                      value={form.Result}
                      onChange={(e) =>
                        setForm({ ...form, Result: e.target.value })
                      }
                      placeholder="e.g. GPA 5.00"
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>

              {/* Certificate Taken Register Fields */}
              <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 space-y-3">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Certificate Taken Register (Handover Tracking)
                  </h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <Field label="Certificate Taken?">
                    <select
                      value={form['Certificate Taken'] || 'No'}
                      onChange={(e) =>
                        setForm({ ...form, 'Certificate Taken': e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="No">No (Pending)</option>
                      <option value="Yes">Yes (Taken)</option>
                    </select>
                  </Field>
                  <Field label="Taken Date">
                    <input
                      type="date"
                      value={form['Certificate Taken Date']}
                      onChange={(e) =>
                        setForm({ ...form, 'Certificate Taken Date': e.target.value })
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Receiver Name">
                    <input
                      type="text"
                      value={form['Certificate Receiver']}
                      onChange={(e) =>
                        setForm({ ...form, 'Certificate Receiver': e.target.value })
                      }
                      placeholder="Student or guardian"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Handover Note">
                    <input
                      type="text"
                      value={form['Certificate Handover Note']}
                      onChange={(e) =>
                        setForm({ ...form, 'Certificate Handover Note': e.target.value })
                      }
                      placeholder="e.g. Verified ID"
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>

              <Field label="Note">
                <textarea
                  rows={2}
                  value={form.Note}
                  onChange={(e) => setForm({ ...form, Note: e.target.value })}
                  className={inputClass}
                />
              </Field>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingRow ? 'Update Student' : 'Save Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expanded Student Portal Security Modal */}
      {securityStudent && (() => {
        const s = securityStudent;
        const pLocked = isFlagYes(s['Portal Locked']);
        const cLocked = !isFlagNo(s['Certificate Locked']);
        const rLocked = isFlagYes(s['Receipt Locked']);
        const dlDisabled = isFlagYes(s['Download Disabled']);
        const gLocked = isFlagYes(s['Govt Info Locked']);
        const isGovt = normalizeStudentType(s.Type) === 'GOVT';
        const busy = busyControlRow === s.rowIndex;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
              <div className="sticky top-0 z-10 flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Student Portal Security Controls
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {s['Student Name']} · ID:{' '}
                      <span className="font-mono font-semibold">
                        {s['Student ID'] || `ROW-${s.rowIndex}`}
                      </span>{' '}
                      · <span className="font-bold">{isGovt ? 'GOVT' : 'NON-GOVT'}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSecurityStudentRow(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-3">
                {[
                  {
                    title: 'Student Portal Login',
                    desc: pLocked ? 'Blocked from signing into Student Portal.' : 'Allowed to sign in with Name & Mobile.',
                    locked: pLocked,
                    onLabel: 'Locked',
                    offLabel: 'Unlocked',
                    onToggle: () => togglePortalControl(s, { portalLocked: !pLocked }),
                  },
                  {
                    title: 'Certificate Section',
                    desc: cLocked ? 'Hidden & locked in Student Portal.' : 'Visible directly in Student Portal (PDF locked with mobile no).',
                    locked: cLocked,
                    onLabel: 'Locked',
                    offLabel: 'Unlocked',
                    onToggle: () => togglePortalControl(s, { certificateLocked: !cLocked }),
                  },
                  {
                    title: 'Fee Receipt Section',
                    desc: rLocked ? 'Official receipt hidden from Student Portal.' : 'Student can view their itemized receipt.',
                    locked: rLocked,
                    onLabel: 'Locked',
                    offLabel: 'Visible',
                    onToggle: () => togglePortalControl(s, { receiptLocked: !rLocked }),
                  },
                  {
                    title: 'Export / Print / Download',
                    desc: dlDisabled ? 'PDF, JPG & Print buttons disabled in Student Portal.' : 'Student can download JPG/PDF and print.',
                    locked: dlDisabled,
                    onLabel: 'Disabled',
                    offLabel: 'Allowed',
                    onToggle: () => togglePortalControl(s, { downloadDisabled: !dlDisabled }),
                  },
                  {
                    title: isGovt ? 'Govt MS Office & Result Section' : 'Govt MS Office Section (NON-GOVT)',
                    desc: isGovt
                      ? gLocked
                        ? 'Govt MS Office info & result hidden by Admin.'
                        : 'Student can view their Govt MS Office registration & result.'
                      : 'Only shown when student Type is set to GOVT.',
                    locked: gLocked,
                    onLabel: 'Locked',
                    offLabel: 'Visible',
                    onToggle: () => togglePortalControl(s, { govtInfoLocked: !gLocked }),
                  },
                ].map((row) => (
                  <div
                    key={row.title}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {row.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy || !onSetPortalControls}
                      onClick={row.onToggle}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 disabled:opacity-60 ${
                        row.locked
                          ? 'bg-red-600 hover:bg-red-700 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      {row.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      {row.locked ? row.onLabel : row.offLabel}
                    </button>
                  </div>
                ))}

                {/* Portal Access Expiry Date */}
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Portal Access Expiry Date
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Leave empty for unlimited access. After this date, Student Portal login is automatically blocked.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={expiryDraft}
                      onChange={(e) => setExpiryDraft(e.target.value)}
                      className={`${inputClass} py-1.5 text-xs flex-1 min-w-[160px]`}
                    />
                    <button
                      type="button"
                      disabled={busy || !onSetPortalControls}
                      onClick={() => togglePortalControl(s, { accessExpiryDate: expiryDraft })}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60"
                    >
                      Save Date
                    </button>
                    {expiryDraft && (
                      <button
                        type="button"
                        disabled={busy || !onSetPortalControls}
                        onClick={() => {
                          setExpiryDraft('');
                          void togglePortalControl(s, { accessExpiryDate: '' });
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {controlError && (
                  <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                    {controlError}
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setSecurityStudentRow(null)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Quick Certificate Taken Handover Modal */}
      {takenModalStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveTaken}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Certificate Taken Register
                </h3>
                <p className="text-xs text-slate-500">
                  {takenModalStudent['Student Name']} ({takenModalStudent['Student ID'] || `ROW-${takenModalStudent.rowIndex}`})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTakenModalStudent(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <Field label="Handover Status">
                <select
                  value={takenForm.taken ? 'Yes' : 'No'}
                  onChange={(e) => setTakenForm((p) => ({ ...p, taken: e.target.value === 'Yes' }))}
                  className={inputClass}
                >
                  <option value="Yes">Taken / Handed Over</option>
                  <option value="No">Pending (Not Taken Yet)</option>
                </select>
              </Field>
              {takenForm.taken && (
                <>
                  <Field label="Taken Date" required>
                    <input
                      type="date"
                      required
                      value={takenForm.takenDate}
                      onChange={(e) => setTakenForm((p) => ({ ...p, takenDate: e.target.value }))}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Received By (Name)">
                    <input
                      type="text"
                      value={takenForm.receiver}
                      onChange={(e) => setTakenForm((p) => ({ ...p, receiver: e.target.value }))}
                      placeholder="Student or guardian name"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Handover Note">
                    <textarea
                      rows={2}
                      value={takenForm.handoverNote}
                      onChange={(e) => setTakenForm((p) => ({ ...p, handoverNote: e.target.value }))}
                      placeholder="Signature / NID verified / remark…"
                      className={inputClass}
                    />
                  </Field>
                </>
              )}
              {controlError && (
                <p className="text-xs text-red-600 dark:text-red-400">{controlError}</p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTakenModalStudent(null)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingTaken}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
                >
                  {savingTaken && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Register
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
