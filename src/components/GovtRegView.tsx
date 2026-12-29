import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Printer,
  Download,
  Search,
  Upload,
  X,
  Loader2,
  FileSpreadsheet,
  ClipboardList,
  Award,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  UserCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
} from 'lucide-react';
import type { CourseItem, GovtRegRecord, SheetTabName, StudentRecord } from '../types';
import {
  csvEscape,
  downloadTextFile,
  formatPlainTextPhone,
  formatReadableDate,
  normalizeDateISO,
  todayISO,
} from '../utils/format';
import { BRAND_LOGO_URL, compressImageToDataUrl } from '../utils/image';
import { exportRowsToXlsx } from '../utils/xlsx';
import { useLanguage } from '../i18n/LanguageContext';
import { ExportPdfButton, ReceiptFooterAddress } from './ReceiptChrome';
import { EmptyState, Field, inputClass } from './ui';

const BD_BOARDS = [
  'Dinajpur',
  'Dhaka',
  'Rajshahi',
  'Chattogram',
  'Cumilla',
  'Jashore',
  'Sylhet',
  'Barishal',
  'Mymensingh',
  'Madrasah',
  'Technical',
];

const REPORT_FIELDS: Array<{ key: keyof GovtRegRecord; label: string; defaultOn: boolean }> = [
  { key: 'Student Photo', label: 'Photo', defaultOn: true },
  { key: 'Roll No', label: 'SSC Roll', defaultOn: true },
  { key: 'Registration No', label: 'SSC Registration', defaultOn: true },
  { key: 'SSC Board', label: 'SSC Board', defaultOn: false },
  { key: 'SSC Passing Year', label: 'SSC Passing Year', defaultOn: false },
  { key: 'Session', label: 'Session', defaultOn: true },
  { key: 'Batch', label: 'Batch', defaultOn: false },
  { key: 'Student Name', label: 'Student Name', defaultOn: true },
  { key: "Father's Name", label: "Father's Name", defaultOn: true },
  { key: "Mother's Name", label: "Mother's Name", defaultOn: false },
  { key: 'Date of Birth', label: 'Date of Birth', defaultOn: false },
  { key: 'Gender', label: 'Gender', defaultOn: false },
  { key: 'Mobile Number', label: 'Mobile Number', defaultOn: true },
  { key: 'NID / Birth Reg', label: 'NID/ Birth Registration', defaultOn: false },
  { key: 'Address', label: 'Address', defaultOn: false },
  { key: 'Course Name', label: 'Course Name', defaultOn: true },
  { key: 'Paid Status', label: 'Paid Status', defaultOn: true },
  { key: 'Registration Institute Name', label: 'Registration Institute Name', defaultOn: false },
  { key: 'Course Registration No', label: 'Course Registration No', defaultOn: true },
  { key: 'Result / Grade', label: 'Result', defaultOn: true },
  { key: 'Grade Point', label: 'Grade Point', defaultOn: true },
  { key: 'Certificate No', label: 'Certificate No', defaultOn: true },
  { key: 'Status', label: 'Status', defaultOn: true },
  { key: 'Note', label: 'Note', defaultOn: false },
  { key: 'Certificate Taken', label: 'Certificate Taken', defaultOn: true },
  { key: 'Certificate Taken Date', label: 'Certificate Taken Date', defaultOn: false },
  { key: 'Certificate Receiver', label: 'Certificate Receiver', defaultOn: false },
  { key: 'Certificate Handover Note', label: 'Handover Note', defaultOn: false },
  { key: 'Reg Date', label: 'Reg Date', defaultOn: false },
];

const REPORT_FIELD_MAP = new Map<
  keyof GovtRegRecord,
  { key: keyof GovtRegRecord; label: string; defaultOn: boolean }
>(REPORT_FIELDS.map((f) => [f.key, f]));

function isFlagYes(val: unknown): boolean {
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'yes' || s === 'true' || s === '1' || s === 'taken';
}

function isGovtStudentType(raw: unknown): boolean {
  const v = String(raw ?? '').trim().toUpperCase().replace(/[\s_]+/g, '-');
  return v === 'GOVT' || v === 'GOVERNMENT' || v === 'GOV';
}

export function GovtRegView({
  records,
  courses,
  students = [],
  onSaveRecord,
  onDeleteRecord,
  onSyncSheetColumns,
}: {
  records: GovtRegRecord[];
  courses: CourseItem[];
  students?: StudentRecord[];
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
  onSyncSheetColumns?: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'list' | 'entry' | 'taken' | 'report'>('list');
  const [search, setSearch] = useState('');
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const [takenFilter, setTakenFilter] = useState<'ALL' | 'TAKEN' | 'PENDING'>('ALL');
  const [selectedFields, setSelectedFields] = useState<Array<keyof GovtRegRecord>>(() =>
    REPORT_FIELDS.filter((f) => f.defaultOn).map((f) => f.key)
  );

  const [editing, setEditing] = useState<GovtRegRecord | null>(null);
  const [selectedStudentRow, setSelectedStudentRow] = useState('');
  const [filledStudentMsg, setFilledStudentMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncingCols, setSyncingCols] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [draggedField, setDraggedField] = useState<keyof GovtRegRecord | null>(null);
  const [dragOverField, setDragOverField] = useState<keyof GovtRegRecord | null>(null);

  const [takenModalRecord, setTakenModalRecord] = useState<GovtRegRecord | null>(null);
  const [takenForm, setTakenForm] = useState({
    taken: true,
    takenDate: todayISO(),
    receiver: 'Self',
    handoverNote: '',
  });
  const [savingTaken, setSavingTaken] = useState(false);
  const [takenError, setTakenError] = useState('');

  const fileRef = useRef<HTMLInputElement | null>(null);
  const reportSheetRef = useRef<HTMLElement | null>(null);
  const takenSheetRef = useRef<HTMLElement | null>(null);

  const govtStudents = useMemo(
    () =>
      students
        .filter((s) => isGovtStudentType(s.Type))
        .sort((a, b) =>
          String(a['Student Name'] || '').localeCompare(String(b['Student Name'] || ''))
        ),
    [students]
  );

  const emptyForm = {
    'Reg Date': todayISO(),
    'Roll No': '',
    'Registration No': '',
    'SSC Board': '',
    'SSC Passing Year': '',
    Session: '',
    Batch: '',
    'Student Name': '',
    "Father's Name": '',
    "Mother's Name": '',
    'Date of Birth': '',
    Gender: 'Male',
    'Mobile Number': '',
    'NID / Birth Reg': '',
    Address: '',
    'Course Name': 'Microsoft Office Application',
    'Paid Status': 'Unpaid',
    'Registration Institute Name': '',
    'Course Registration No': '',
    'Result / Grade': '',
    'Grade Point': '',
    'Certificate No': '',
    Status: 'Registered',
    'Student Photo': '',
    Note: '',
    'Certificate Taken': 'No',
    'Certificate Taken Date': '',
    'Certificate Receiver': '',
    'Certificate Handover Note': '',
  };
  const [form, setForm] = useState(emptyForm);

  const sessions = useMemo(() => {
    const s = new Set<string>();
    records.forEach((r) => {
      if (r.Session) s.add(String(r.Session).trim());
    });
    return Array.from(s).sort();
  }, [records]);

  const q = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (sessionFilter !== 'ALL' && String(r.Session || '') !== sessionFilter) return false;
      if (!q) return true;
      return (
        String(r['Student Name'] || '').toLowerCase().includes(q) ||
        String(r['Roll No'] || '').toLowerCase().includes(q) ||
        String(r['Registration No'] || '').toLowerCase().includes(q) ||
        String(r['Course Registration No'] || '').toLowerCase().includes(q) ||
        String(r['Registration Institute Name'] || '').toLowerCase().includes(q) ||
        String(r['Mobile Number'] || '').toLowerCase().includes(q) ||
        String(r.Session || '').toLowerCase().includes(q) ||
        String(r['Certificate No'] || '').toLowerCase().includes(q)
      );
    });
  }, [records, sessionFilter, q]);

  const takenFiltered = useMemo(() => {
    return filtered.filter((r) => {
      const taken = isFlagYes(r['Certificate Taken']);
      if (takenFilter === 'TAKEN') return taken;
      if (takenFilter === 'PENDING') return !taken;
      return true;
    });
  }, [filtered, takenFilter]);

  const certTakenCount = useMemo(
    () => records.filter((r) => isFlagYes(r['Certificate Taken'])).length,
    [records]
  );

  const passedCount = useMemo(
    () =>
      records.filter((r) => {
        const g = String(r['Result / Grade'] || '').trim().toUpperCase();
        return g && g !== 'F' && g !== 'FAIL';
      }).length,
    [records]
  );

  function openTakenModal(r: GovtRegRecord) {
    setTakenModalRecord(r);
    setTakenError('');
    setTakenForm({
      taken: true,
      takenDate: normalizeDateISO(r['Certificate Taken Date']) || todayISO(),
      receiver: String(r['Certificate Receiver'] || 'Self'),
      handoverNote: String(r['Certificate Handover Note'] || ''),
    });
  }

  async function handleSaveTaken(e: React.FormEvent) {
    e.preventDefault();
    if (!takenModalRecord) return;
    setTakenError('');
    setSavingTaken(true);
    try {
      const payload: Record<string, unknown> = {
        ...takenModalRecord,
        'Certificate Taken': takenForm.taken ? 'Yes' : 'No',
        'Certificate Taken Date': takenForm.taken ? takenForm.takenDate || todayISO() : '',
        'Certificate Receiver': takenForm.taken ? takenForm.receiver.trim() || 'Self' : '',
        'Certificate Handover Note': takenForm.taken ? takenForm.handoverNote.trim() : '',
      };
      delete payload.rowIndex;
      delete payload.Timestamp;
      await onSaveRecord('Govtreg', payload, takenModalRecord.rowIndex);
      setTakenModalRecord(null);
    } catch (err) {
      setTakenError(
        err instanceof Error ? err.message : 'Failed to update Certificate Taken Register.'
      );
    } finally {
      setSavingTaken(false);
    }
  }

  function handlePickGovtStudent(rowIdxStr: string) {
    setSelectedStudentRow(rowIdxStr);
    if (!rowIdxStr) {
      setFilledStudentMsg('');
      return;
    }
    const stu = govtStudents.find((s) => String(s.rowIndex) === rowIdxStr);
    if (!stu) return;
    setForm((prev) => ({
      ...prev,
      'Student Photo': String(stu['Student Photo'] || prev['Student Photo'] || ''),
      'Student Name': String(stu['Student Name'] || ''),
      "Father's Name": String(stu["Father's Name"] || ''),
      "Mother's Name": String(stu["Mother's Name"] || ''),
      'Date of Birth': normalizeDateISO(stu['Date of Birth']) || prev['Date of Birth'],
      Gender: String(stu.Gender || prev.Gender || 'Male'),
      'Mobile Number': formatPlainTextPhone(stu['Mobile Number'] || ''),
      'NID / Birth Reg': formatPlainTextPhone(stu.NID || ''),
      Address: String(stu.Address || ''),
      'Course Name': String(stu['Course Category'] || prev['Course Name'] || 'Microsoft Office Application'),
      'Certificate No': formatPlainTextPhone(stu['Certificate No'] || prev['Certificate No'] || ''),
      'SSC Board': prev['SSC Board'] || String(stu.Board || ''),
      'SSC Passing Year': prev['SSC Passing Year'] || formatPlainTextPhone(stu['Passing Year'] || ''),
    }));
    setFilledStudentMsg(
      `Auto-filled from Govt student: ${stu['Student Name']}${
        stu['Student ID'] ? ` (${stu['Student ID']})` : ''
      }`
    );
  }

  function startNew() {
    setEditing(null);
    setSelectedStudentRow('');
    setFilledStudentMsg('');
    setPhotoError('');
    setSubmitError('');
    setForm(emptyForm);
    setTab('entry');
  }

  function startEdit(r: GovtRegRecord) {
    setEditing(r);
    setSelectedStudentRow('');
    setFilledStudentMsg('');
    setPhotoError('');
    setSubmitError('');
    setForm({
      'Reg Date': normalizeDateISO(r['Reg Date']) || todayISO(),
      'Roll No': formatPlainTextPhone(r['Roll No']),
      'Registration No': formatPlainTextPhone(r['Registration No']),
      'SSC Board': String(r['SSC Board'] || ''),
      'SSC Passing Year': formatPlainTextPhone(r['SSC Passing Year'] || ''),
      Session: String(r.Session || ''),
      Batch: String(r.Batch || ''),
      'Student Name': String(r['Student Name'] || ''),
      "Father's Name": String(r["Father's Name"] || ''),
      "Mother's Name": String(r["Mother's Name"] || ''),
      'Date of Birth': normalizeDateISO(r['Date of Birth']),
      Gender: String(r.Gender || 'Male'),
      'Mobile Number': formatPlainTextPhone(r['Mobile Number']),
      'NID / Birth Reg': formatPlainTextPhone(r['NID / Birth Reg']),
      Address: String(r.Address || ''),
      'Course Name': String(r['Course Name'] || 'Microsoft Office Application'),
      'Paid Status': String(r['Paid Status'] || 'Unpaid'),
      'Registration Institute Name': String(r['Registration Institute Name'] || ''),
      'Course Registration No': formatPlainTextPhone(r['Course Registration No'] || ''),
      'Result / Grade': String(r['Result / Grade'] || ''),
      'Grade Point': formatPlainTextPhone(r['Grade Point'] || ''),
      'Certificate No': formatPlainTextPhone(r['Certificate No']),
      Status: String(r.Status || 'Registered'),
      'Student Photo': String(r['Student Photo'] || ''),
      Note: String(r.Note || ''),
      'Certificate Taken': isFlagYes(r['Certificate Taken']) ? 'Yes' : 'No',
      'Certificate Taken Date': normalizeDateISO(r['Certificate Taken Date']),
      'Certificate Receiver': String(r['Certificate Receiver'] || ''),
      'Certificate Handover Note': String(r['Certificate Handover Note'] || ''),
    });
    setTab('entry');
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 160, 0.72);
      setForm((prev) => ({ ...prev, 'Student Photo': dataUrl }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form['Student Name'].trim()) {
      setSubmitError('Student Name is required.');
      return;
    }
    setSubmitError('');
    setSaving(true);
    try {
      const certTaken = form['Certificate Taken'] === 'Yes';
      const payload: Record<string, unknown> = {
        ...form,
        'Reg Date': normalizeDateISO(form['Reg Date']) || todayISO(),
        'Date of Birth': normalizeDateISO(form['Date of Birth']),
        'Roll No': formatPlainTextPhone(form['Roll No']),
        'Registration No': formatPlainTextPhone(form['Registration No']),
        'SSC Board': form['SSC Board'].trim(),
        'SSC Passing Year': formatPlainTextPhone(form['SSC Passing Year']),
        'Paid Status': form['Paid Status'] || 'Unpaid',
        'Registration Institute Name': form['Registration Institute Name'].trim(),
        'Course Registration No': formatPlainTextPhone(form['Course Registration No']),
        'Grade Point': formatPlainTextPhone(form['Grade Point']),
        'Mobile Number': formatPlainTextPhone(form['Mobile Number']),
        'NID / Birth Reg': formatPlainTextPhone(form['NID / Birth Reg']),
        'Certificate No': formatPlainTextPhone(form['Certificate No']),
        'Student Name': form['Student Name'].trim(),
        'Certificate Taken': certTaken ? 'Yes' : 'No',
        'Certificate Taken Date': certTaken ? normalizeDateISO(form['Certificate Taken Date']) || todayISO() : '',
        'Certificate Receiver': certTaken ? form['Certificate Receiver'].trim() || 'Self' : '',
        'Certificate Handover Note': certTaken ? form['Certificate Handover Note'].trim() : '',
      };
      await onSaveRecord('Govtreg', payload, editing?.rowIndex);
      setEditing(null);
      setForm(emptyForm);
      setTab('list');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Failed to save entry to the Govtreg tab.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncColumns() {
    if (!onSyncSheetColumns) return;
    setSyncingCols(true);
    try {
      await onSyncSheetColumns();
    } finally {
      setSyncingCols(false);
    }
  }

  function toggleField(key: keyof GovtRegRecord) {
    setSelectedFields((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function moveField(key: keyof GovtRegRecord, dir: -1 | 1) {
    setSelectedFields((prev) => {
      const idx = prev.indexOf(key);
      const nextIdx = idx + dir;
      if (idx === -1 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  }

  function reorderField(
    fromKey: keyof GovtRegRecord,
    toKey: keyof GovtRegRecord
  ) {
    if (fromKey === toKey) return;
    setSelectedFields((prev) => {
      const fromIdx = prev.indexOf(fromKey);
      const toIdx = prev.indexOf(toKey);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  }

  // Strictly preserves the user's selected & reordered field sequence
  const activeReportCols = useMemo(
    () =>
      selectedFields
        .map((k) => REPORT_FIELD_MAP.get(k))
        .filter((f): f is { key: keyof GovtRegRecord; label: string; defaultOn: boolean } =>
          Boolean(f)
        ),
    [selectedFields]
  );

  function exportSelectedCsv() {
    const cols = activeReportCols.filter((c) => c.key !== 'Student Photo');
    const headers = cols.map((c) => c.label);
    const rows = filtered.map((r) =>
      cols.map((c) => (r as unknown as Record<string, unknown>)[c.key] ?? '')
    );
    const csv = [
      headers.map(csvEscape).join(','),
      ...rows.map((row) => row.map(csvEscape).join(',')),
    ].join('\n');
    downloadTextFile('ctl-govtreg-report.csv', csv, 'text/csv;charset=utf-8');
  }

  function exportSelectedXlsx() {
    const cols = activeReportCols.filter((c) => c.key !== 'Student Photo');
    const rows = filtered.map((r, idx) => {
      const obj: Record<string, unknown> = { '#': idx + 1 };
      cols.forEach((c) => {
        const val = (r as unknown as Record<string, unknown>)[c.key];
        obj[c.label] = val !== undefined && val !== null ? val : '';
      });
      return obj;
    });
    exportRowsToXlsx('CTL-Govt-MS-Office-Report.xlsx', 'Govt MS Office', rows);
  }

  function exportAllListXlsx() {
    const cols = REPORT_FIELDS.filter((c) => c.key !== 'Student Photo');
    const rows = filtered.map((r, idx) => {
      const obj: Record<string, unknown> = { '#': idx + 1 };
      cols.forEach((c) => {
        const val = (r as unknown as Record<string, unknown>)[c.key];
        obj[c.label] = val !== undefined && val !== null ? val : '';
      });
      return obj;
    });
    exportRowsToXlsx('CTL-Govt-MS-Office-Records.xlsx', 'Govtreg', rows);
  }

  function exportTakenRegisterXlsx() {
    const rows = takenFiltered.map((r, idx) => ({
      '#': idx + 1,
      'Student Name': r['Student Name'] || '',
      "Father's Name": r["Father's Name"] || '',
      'Course Reg No': r['Course Registration No'] || '',
      'SSC Roll': r['Roll No'] || '',
      'Institute': r['Registration Institute Name'] || '',
      Session: r.Session || '',
      Batch: r.Batch || '',
      Result: r['Result / Grade'] || '',
      'Grade Point': r['Grade Point'] || '',
      'Certificate No': r['Certificate No'] || '',
      'Certificate Status': isFlagYes(r['Certificate Taken']) ? 'Taken' : 'Pending',
      'Taken Date': normalizeDateISO(r['Certificate Taken Date']) || '',
      'Received By': r['Certificate Receiver'] || '',
      'Handover Note': r['Certificate Handover Note'] || '',
    }));
    exportRowsToXlsx('CTL-Govt-Certificate-Taken-Register.xlsx', 'Govt Cert Taken', rows);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('govt.title')}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Saved directly to the <strong>Govtreg</strong> tab — registration, exam results, certificate taken register, and custom-field printable reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onSyncSheetColumns && (
            <button
              type="button"
              disabled={syncingCols}
              onClick={handleSyncColumns}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              title="Create/verify the Govtreg tab and all required columns in Google Sheets"
            >
              {syncingCols ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              Create / Verify Columns
            </button>
          )}
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={exportAllListXlsx}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 whitespace-nowrap shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export XLSX
          </button>
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            New Registration
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="rounded-2xl kpi-card-blue text-white p-5">
          <p className="text-xs text-white/80 font-medium">Total Registered (Govtreg)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{records.length}</p>
        </div>
        <div className="rounded-2xl kpi-card-green text-white p-5">
          <p className="text-xs text-white/80 font-medium">Passed / Graded</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{passedCount}</p>
        </div>
        <div className="rounded-2xl kpi-card-pink text-white p-5">
          <p className="text-xs text-white/80 font-medium">Certificates Taken</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {certTakenCount} <span className="text-sm font-normal text-white/80">/ {records.length}</span>
          </p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-600 text-white p-5 shadow-sm">
          <p className="text-xs text-white/80 font-medium">Sessions</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{sessions.length}</p>
        </div>
      </div>

      {/* Sub-tabs & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'list'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            All Records ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('entry')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'entry'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            {editing ? 'Edit Record' : 'Registration & Result'}
          </button>
          <button
            type="button"
            onClick={() => setTab('taken')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'taken'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            Certificate Taken ({certTakenCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('report')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'report'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Custom Report &amp; Print
          </button>
        </div>

        {tab !== 'entry' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search roll, reg no, name…"
                className={`${inputClass} pl-8 py-1.5 text-xs`}
              />
            </div>
            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
            >
              <option value="ALL">All Sessions</option>
              {sessions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* ALL RECORDS */}
      {tab === 'list' && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-print">
          {filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No Govtreg records yet"
                description="Register candidates for the Govt Microsoft Office Application course and record their exam results."
                actionLabel="New Registration"
                onAction={startNew}
              />
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">Candidate</th>
                  <th className="py-3 px-4 font-medium">SSC Roll / Reg</th>
                  <th className="py-3 px-4 font-medium">Course Reg / Inst.</th>
                  <th className="py-3 px-4 font-medium">Session / Batch</th>
                  <th className="py-3 px-4 font-medium">Paid</th>
                  <th className="py-3 px-4 font-medium">Result / GPA</th>
                  <th className="py-3 px-4 font-medium">Cert Taken</th>
                  <th className="py-3 px-5 font-medium text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.map((r) => {
                  const certTaken = isFlagYes(r['Certificate Taken']);
                  return (
                    <tr key={r.rowIndex} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-2.5">
                          {r['Student Photo'] ? (
                            <img
                              src={r['Student Photo']}
                              alt={r['Student Name']}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center shrink-0">
                              {String(r['Student Name'] || '?').slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {r['Student Name']}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {r["Father's Name"] || r['Course Name'] || '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <p>{r['Roll No'] || '—'}</p>
                        <p className="text-[11px] text-slate-400">{r['Registration No'] || '—'}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-mono text-slate-800 dark:text-slate-200">
                          {r['Course Registration No'] || '—'}
                        </p>
                        {r['Registration Institute Name'] && (
                          <p className="text-[11px] text-slate-400 truncate max-w-[160px]" title={r['Registration Institute Name']}>
                            {r['Registration Institute Name']}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p>{r.Session || '—'}</p>
                        {r.Batch && <p className="text-[11px] text-slate-400">{r.Batch}</p>}
                      </td>
                      <td className="py-3 px-4">
                        {r['Paid Status'] ? (
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              String(r['Paid Status']).toLowerCase() === 'paid'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : String(r['Paid Status']).toLowerCase() === 'partial'
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                : 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                            }`}
                          >
                            {r['Paid Status']}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-bold ${
                            String(r['Result / Grade'] || '').toUpperCase() === 'F' ||
                            String(r['Result / Grade'] || '').toUpperCase() === 'FAIL'
                              ? 'text-red-600 dark:text-red-400'
                              : r['Result / Grade']
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {r['Result / Grade'] || r.Status || 'Registered'}
                        </span>
                        {r['Grade Point'] && (
                          <p className="text-[11px] font-mono text-slate-500">
                            GP: {r['Grade Point']}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => openTakenModal(r)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${
                            certTaken
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 hover:bg-amber-100'
                          }`}
                          title={
                            certTaken
                              ? `Taken${r['Certificate Taken Date'] ? ` · ${formatReadableDate(r['Certificate Taken Date'])}` : ''}`
                              : 'Click to mark certificate taken'
                          }
                        >
                          {certTaken ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          {certTaken ? 'Taken' : 'Pending'}
                        </button>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openTakenModal(r)}
                            className="p-1.5 rounded text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                            title="Certificate Taken Register"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(r)}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Edit Record"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onDeleteRecord(
                                'Govtreg',
                                r.rowIndex,
                                `Govtreg entry "${r['Student Name']}"`
                              )
                            }
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                            title="Delete Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* REGISTRATION & RESULT FORM */}
      {tab === 'entry' && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6 no-print"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <h3 className="text-base font-semibold">
              {editing ? `Edit Candidate: ${editing['Student Name']}` : 'New Govt MS Office Registration & Result'}
            </h3>
            {editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setSelectedStudentRow('');
                  setFilledStudentMsg('');
                  setForm(emptyForm);
                }}
                className="text-xs text-blue-600 hover:underline"
              >
                Reset to new entry
              </button>
            )}
          </div>

          {/* Auto-fill from existing Govt student */}
          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/50 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 dark:text-blue-200">
                <UserCheck className="w-4 h-4 shrink-0" />
                Fill Form From Existing Govt Student
              </label>
              <span className="text-[11px] text-blue-700/80 dark:text-blue-300/80">
                {govtStudents.length} Govt student(s) found
              </span>
            </div>
            <select
              value={selectedStudentRow}
              onChange={(e) => handlePickGovtStudent(e.target.value)}
              className={`${inputClass} bg-white dark:bg-slate-900`}
            >
              <option value="">
                {govtStudents.length > 0
                  ? '— Select an existing Govt student to auto-fill —'
                  : '— No Govt-type students found in Student Info yet —'}
              </option>
              {govtStudents.map((s) => (
                <option key={s.rowIndex} value={String(s.rowIndex)}>
                  {s['Student Name']}
                  {s['Student ID'] ? ` · ID: ${s['Student ID']}` : ''}
                  {s['Mobile Number'] ? ` · ${s['Mobile Number']}` : ''}
                  {s['Course Category'] ? ` · ${s['Course Category']}` : ''}
                </option>
              ))}
            </select>
            {filledStudentMsg && (
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                {filledStudentMsg}
              </p>
            )}
          </div>

          {/* Top Row: Upload Photo on left, Session field on right side */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/70 dark:border-slate-800">
            <div className="md:col-span-7 flex flex-wrap items-center gap-4">
              {form['Student Photo'] ? (
                <img
                  src={form['Student Photo']}
                  alt="Candidate"
                  className="w-16 h-20 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
                />
              ) : (
                <div className="w-16 h-20 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-[11px] text-slate-400 shrink-0">
                  No photo
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingPhoto ? 'Processing…' : t('stu.uploadPhoto')}
                </button>
                {form['Student Photo'] && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, 'Student Photo': '' }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <X className="w-3.5 h-3.5" />
                    {t('stu.removePhoto')}
                  </button>
                )}
                {photoError && <p className="text-xs text-red-600 w-full">{photoError}</p>}
              </div>
            </div>

            <div className="md:col-span-5">
              <Field label="Session">
                <input
                  value={form.Session}
                  onChange={(e) => setForm({ ...form, Session: e.target.value })}
                  placeholder="e.g. Jan-Jun 2025"
                  className={`${inputClass} bg-white dark:bg-slate-900`}
                />
              </Field>
            </div>
          </div>

          {/* 1st Section: SSC Information */}
          <div className="pt-2 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
              1. SSC Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800">
              <Field label="SSC Roll">
                <input
                  value={form['Roll No']}
                  onChange={(e) => setForm({ ...form, 'Roll No': e.target.value })}
                  placeholder="e.g. 123456"
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="SSC Registration">
                <input
                  value={form['Registration No']}
                  onChange={(e) => setForm({ ...form, 'Registration No': e.target.value })}
                  placeholder="e.g. 1912345678"
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="SSC Board">
                <input
                  list="ctl-bd-boards"
                  value={form['SSC Board']}
                  onChange={(e) => setForm({ ...form, 'SSC Board': e.target.value })}
                  placeholder="e.g. Dinajpur"
                  className={inputClass}
                />
                <datalist id="ctl-bd-boards">
                  {BD_BOARDS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </Field>
              <Field label="SSC Passing Year">
                <input
                  value={form['SSC Passing Year']}
                  onChange={(e) => setForm({ ...form, 'SSC Passing Year': e.target.value })}
                  placeholder="e.g. 2022"
                  className={`${inputClass} font-mono`}
                />
              </Field>
            </div>
          </div>

          {/* 2nd Section: Student Information */}
          <div className="pt-2 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
              2. Student Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800">
              <Field label="Batch">
                <input
                  value={form.Batch}
                  onChange={(e) => setForm({ ...form, Batch: e.target.value })}
                  placeholder="e.g. Batch 01"
                  className={inputClass}
                />
              </Field>
              <Field label="Student Name" required>
                <input
                  value={form['Student Name']}
                  onChange={(e) => setForm({ ...form, 'Student Name': e.target.value })}
                  required
                  className={inputClass}
                />
              </Field>
              <Field label="Father's Name">
                <input
                  value={form["Father's Name"]}
                  onChange={(e) => setForm({ ...form, "Father's Name": e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Mother's Name">
                <input
                  value={form["Mother's Name"]}
                  onChange={(e) => setForm({ ...form, "Mother's Name": e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Date of Birth">
                <input
                  type="date"
                  value={form['Date of Birth']}
                  onChange={(e) => setForm({ ...form, 'Date of Birth': e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="NID/ Birth Registration">
                <input
                  value={form['NID / Birth Reg']}
                  onChange={(e) => setForm({ ...form, 'NID / Birth Reg': e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <div className="sm:col-span-2 lg:col-span-3">
                <Field label="Address">
                  <input
                    value={form.Address}
                    onChange={(e) => setForm({ ...form, Address: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Course Name">
                  <input
                    list="ctl-govt-courses"
                    value={form['Course Name']}
                    onChange={(e) => setForm({ ...form, 'Course Name': e.target.value })}
                    className={inputClass}
                  />
                  <datalist id="ctl-govt-courses">
                    <option value="Microsoft Office Application" />
                    {courses.map((c) => (
                      <option key={c.rowIndex} value={c.name} />
                    ))}
                  </datalist>
                </Field>
              </div>
              <Field label="Paid Status">
                <select
                  value={form['Paid Status']}
                  onChange={(e) => setForm({ ...form, 'Paid Status': e.target.value })}
                  className={inputClass}
                >
                  <option value="Paid">Paid</option>
                  <option value="Partial">Partial</option>
                  <option value="Due">Due</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </Field>
              <Field label="Mobile Number">
                <input
                  value={form['Mobile Number']}
                  onChange={(e) => setForm({ ...form, 'Mobile Number': e.target.value })}
                  className={`${inputClass} font-mono`}
                />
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
              <Field label="Reg Date">
                <input
                  type="date"
                  value={form['Reg Date']}
                  onChange={(e) => setForm({ ...form, 'Reg Date': e.target.value })}
                  className={inputClass}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Registration Institute Name">
                  <input
                    value={form['Registration Institute Name']}
                    onChange={(e) => setForm({ ...form, 'Registration Institute Name': e.target.value })}
                    placeholder="e.g. Dinajpur Polytechnic / CTL"
                    className={inputClass}
                  />
                </Field>
              </div>
              <Field label="Course Registration No">
                <input
                  value={form['Course Registration No']}
                  onChange={(e) => setForm({ ...form, 'Course Registration No': e.target.value })}
                  placeholder="e.g. 2026001234"
                  className={`${inputClass} font-mono`}
                />
              </Field>
            </div>
          </div>

          {/* 3rd Section: Exam Result & Certificate */}
          <div className="pt-2 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
              3. Exam Result &amp; Certificate
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800">
              <Field label="Result">
                <input
                  value={form['Result / Grade']}
                  onChange={(e) => setForm({ ...form, 'Result / Grade': e.target.value })}
                  placeholder="e.g. A+, A, A-, B, Pass, Fail"
                  className={`${inputClass} font-semibold`}
                />
              </Field>
              <Field label="Grade Point">
                <input
                  value={form['Grade Point']}
                  onChange={(e) => setForm({ ...form, 'Grade Point': e.target.value })}
                  placeholder="e.g. 5.00, 4.50, 4.00"
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Certificate No">
                <input
                  value={form['Certificate No']}
                  onChange={(e) => setForm({ ...form, 'Certificate No': e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Status">
                <select value={form.Status} onChange={(e) => setForm({ ...form, Status: e.target.value })} className={inputClass}>
                  <option value="Registered">Registered</option>
                  <option value="Exam Scheduled">Exam Scheduled</option>
                  <option value="Passed">Passed</option>
                  <option value="Failed">Failed</option>
                  <option value="Certificate Issued">Certificate Issued</option>
                </select>
              </Field>
              <div className="sm:col-span-2">
                <Field label="Note">
                  <input
                    value={form.Note}
                    onChange={(e) => setForm({ ...form, Note: e.target.value })}
                    placeholder="Optional exam or result note…"
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
          </div>

          {/* Certificate Taken Register (Handover Tracking) */}
          <div className="pt-2 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Certificate Taken Register (Handover Tracking)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl border border-emerald-200/70 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/15">
              <Field label="Certificate Taken?">
                <select
                  value={form['Certificate Taken'] || 'No'}
                  onChange={(e) => setForm({ ...form, 'Certificate Taken': e.target.value })}
                  className={inputClass}
                >
                  <option value="No">Pending (Not Taken Yet)</option>
                  <option value="Yes">Taken / Handed Over</option>
                </select>
              </Field>
              <Field label="Taken Date">
                <input
                  type="date"
                  value={form['Certificate Taken Date']}
                  onChange={(e) => setForm({ ...form, 'Certificate Taken Date': e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Received By">
                <input
                  value={form['Certificate Receiver']}
                  onChange={(e) => setForm({ ...form, 'Certificate Receiver': e.target.value })}
                  placeholder="Self or guardian name"
                  className={inputClass}
                />
              </Field>
              <Field label="Handover Note">
                <input
                  value={form['Certificate Handover Note']}
                  onChange={(e) => setForm({ ...form, 'Certificate Handover Note': e.target.value })}
                  placeholder="Signature / remark…"
                  className={inputClass}
                />
              </Field>
            </div>
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {submitError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTab('list')}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editing ? 'Update Govtreg Record' : 'Save to Govtreg'}
            </button>
          </div>
        </form>
      )}

      {/* CERTIFICATE TAKEN REGISTER */}
      {tab === 'taken' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 no-print">
            <div className="flex flex-wrap items-center gap-2">
              {([
                { id: 'ALL', label: `All (${filtered.length})` },
                { id: 'TAKEN', label: `Taken (${filtered.filter((r) => isFlagYes(r['Certificate Taken'])).length})` },
                { id: 'PENDING', label: `Pending (${filtered.filter((r) => !isFlagYes(r['Certificate Taken'])).length})` },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTakenFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    takenFilter === opt.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={takenFiltered.length === 0}
                onClick={exportTakenRegisterXlsx}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export XLSX
              </button>
              <ExportPdfButton
                targetRef={takenSheetRef}
                filename="CTL-Govt-Certificate-Taken-Register.pdf"
                label="Export PDF"
                orientation="landscape"
                fitSinglePage={false}
                disabled={takenFiltered.length === 0}
              />
              <button
                type="button"
                disabled={takenFiltered.length === 0}
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Register
              </button>
            </div>
          </div>

          <section
            ref={takenSheetRef}
            className="rounded-2xl bg-white text-slate-900 border border-slate-200 overflow-x-auto print-sheet p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
              <img src={BRAND_LOGO_URL} alt="Computer Training Land" className="w-11 h-11 object-contain rounded shrink-0" />
              <div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                  {t('brandName')} — Govt MS Office Certificate Taken Register
                </h1>
                <p className="text-xs text-slate-600">
                  Session: {sessionFilter === 'ALL' ? 'All Sessions' : sessionFilter} · Showing: {takenFiltered.length} · Taken: {takenFiltered.filter((r) => isFlagYes(r['Certificate Taken'])).length} · Pending: {takenFiltered.filter((r) => !isFlagYes(r['Certificate Taken'])).length}
                </p>
              </div>
            </div>

            {takenFiltered.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="No matching records"
                  description="Add candidates or adjust the filter to manage Govt MS Office certificate handovers."
                />
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                    <th className="py-3 px-3 font-semibold">#</th>
                    <th className="py-3 px-3 font-semibold">Photo</th>
                    <th className="py-3 px-3 font-semibold">Candidate</th>
                    <th className="py-3 px-3 font-semibold">Course Reg / SSC Roll</th>
                    <th className="py-3 px-3 font-semibold">Result / GP</th>
                    <th className="py-3 px-3 font-semibold">Certificate No</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-3 font-semibold">Taken Date</th>
                    <th className="py-3 px-3 font-semibold">Received By</th>
                    <th className="py-3 px-3 font-semibold">Handover Note</th>
                    <th className="py-3 px-3 font-semibold text-right no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {takenFiltered.map((r, idx) => {
                    const taken = isFlagYes(r['Certificate Taken']);
                    return (
                      <tr key={r.rowIndex}>
                        <td className="py-2.5 px-3 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2 px-3">
                          {r['Student Photo'] ? (
                            <img
                              src={r['Student Photo']}
                              alt={r['Student Name']}
                              referrerPolicy="no-referrer"
                              className="w-9 h-10 rounded object-cover border border-slate-300 bg-white"
                            />
                          ) : (
                            <div className="w-9 h-10 rounded border border-dashed border-slate-300 flex items-center justify-center text-[9px] text-slate-400">
                              —
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-semibold">{r['Student Name']}</p>
                          <p className="text-[11px] text-slate-500">{r["Father's Name"] || r['Mobile Number'] || '—'}</p>
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                          <p>{r['Course Registration No'] || '—'}</p>
                          <p className="text-[11px] text-slate-500">{r['Roll No'] || '—'}</p>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="font-bold">{r['Result / Grade'] || '—'}</span>
                          {r['Grade Point'] && <span className="text-[11px] text-slate-500 ml-1">({r['Grade Point']})</span>}
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">{r['Certificate No'] || '—'}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              taken
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {taken ? 'Taken' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                          {r['Certificate Taken Date'] ? formatReadableDate(r['Certificate Taken Date']) : '—'}
                        </td>
                        <td className="py-2.5 px-3">{r['Certificate Receiver'] || '—'}</td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-600">{r['Certificate Handover Note'] || '—'}</td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap no-print">
                          <button
                            type="button"
                            onClick={() => openTakenModal(r)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                              taken
                                ? 'border border-slate-300 text-slate-700 hover:bg-slate-100'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            {taken ? 'Edit' : 'Mark Taken'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <ReceiptFooterAddress showCopyright={false} />
          </section>
        </div>
      )}

      {/* CUSTOM FIELD REPORT & PRINT */}
      {tab === 'report' && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 no-print">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">Select Fields to Show &amp; Print (In Exact Order)</h3>
                <p className="text-xs text-slate-500">
                  Columns appear in the exact order you tick them. Drag chips or use arrows below to reorder before printing or exporting CSV/PDF.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedFields((prev) => [
                      ...prev,
                      ...REPORT_FIELDS.map((f) => f.key).filter((k) => !prev.includes(k)),
                    ])
                  }
                  className="text-xs text-blue-600 hover:underline px-2"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFields([])}
                  className="text-xs text-red-600 hover:underline px-2"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedFields(REPORT_FIELDS.filter((f) => f.defaultOn).map((f) => f.key))
                  }
                  className="text-xs text-slate-500 hover:underline px-2"
                >
                  Reset Default
                </button>
                <button
                  type="button"
                  disabled={activeReportCols.length === 0}
                  onClick={exportSelectedCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  disabled={activeReportCols.length === 0 || filtered.length === 0}
                  onClick={exportSelectedXlsx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Export XLSX
                </button>
                <ExportPdfButton
                  targetRef={reportSheetRef}
                  filename="CTL-Govt-MS-Office-Report.pdf"
                  label="Export PDF"
                  orientation="landscape"
                  fitSinglePage={false}
                  disabled={activeReportCols.length === 0 || filtered.length === 0}
                />
                <button
                  type="button"
                  disabled={activeReportCols.length === 0}
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Selected
                </button>
              </div>
            </div>

            {/* Checkbox picker with numbered position badge */}
            <div className="flex flex-wrap gap-2">
              {REPORT_FIELDS.map((f) => {
                const orderIdx = selectedFields.indexOf(f.key);
                const checked = orderIdx !== -1;
                return (
                  <label
                    key={f.key}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleField(f.key)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>{f.label}</span>
                    {checked && (
                      <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold tabular-nums">
                        {orderIdx + 1}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            {/* Selected Column Order Strip (drag-and-drop or arrow reorder) */}
            {activeReportCols.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Selected Column Order ({activeReportCols.length}) — Drag or use arrows to reorder:
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeReportCols.map((col, idx) => (
                    <div
                      key={col.key}
                      draggable
                      onDragStart={() => setDraggedField(col.key)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverField(col.key);
                      }}
                      onDragLeave={() => setDragOverField(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedField) reorderField(draggedField, col.key);
                        setDraggedField(null);
                        setDragOverField(null);
                      }}
                      onDragEnd={() => {
                        setDraggedField(null);
                        setDragOverField(null);
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs select-none cursor-grab active:cursor-grabbing transition-colors ${
                        dragOverField === col.key && draggedField !== col.key
                          ? 'border-blue-500 bg-blue-100 dark:bg-blue-900/50'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <GripVertical className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-medium px-0.5">{col.label}</span>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveField(col.key, -1)}
                        className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        title="Move left"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activeReportCols.length - 1}
                        onClick={() => moveField(col.key, 1)}
                        className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        title="Move right"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleField(col.key)}
                        className="p-0.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        title="Remove column"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section
            ref={reportSheetRef}
            className="rounded-2xl bg-white text-slate-900 border border-slate-200 overflow-x-auto print-sheet p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
              <img src={BRAND_LOGO_URL} alt="Computer Training Land" className="w-11 h-11 object-contain rounded shrink-0" />
              <div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                  {t('brandName')} — Govt Microsoft Office Application Report
                </h1>
                <p className="text-xs text-slate-600">
                  Session: {sessionFilter === 'ALL' ? 'All Sessions' : sessionFilter} · Total Candidates: {filtered.length} · Columns: {activeReportCols.length}
                </p>
              </div>
            </div>

            {activeReportCols.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Select at least one column above to preview and print.
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="No matching records"
                  description="Add candidates or adjust your search/session filter."
                />
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                    <th className="py-3 px-4 font-semibold">#</th>
                    {activeReportCols.map((c) => (
                      <th key={c.key} className="py-3 px-4 font-semibold whitespace-nowrap">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {filtered.map((r, idx) => (
                    <tr key={r.rowIndex}>
                      <td className="py-2.5 px-4 font-mono text-slate-400">{idx + 1}</td>
                      {activeReportCols.map((c) => {
                        const val = (r as unknown as Record<string, unknown>)[c.key];
                        if (c.key === 'Student Photo') {
                          return (
                            <td key={c.key} className="py-2 px-3">
                              {val ? (
                                <img
                                  src={String(val)}
                                  alt={r['Student Name']}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-11 rounded object-cover border border-slate-300 bg-white"
                                />
                              ) : (
                                <div className="w-10 h-11 rounded border border-dashed border-slate-300 flex items-center justify-center text-[9px] text-slate-400">
                                  No photo
                                </div>
                              )}
                            </td>
                          );
                        }
                        if (c.key === 'Reg Date' || c.key === 'Date of Birth' || c.key === 'Certificate Taken Date') {
                          return (
                            <td key={c.key} className="py-2.5 px-4 font-mono whitespace-nowrap">
                              {val ? formatReadableDate(String(val)) : '—'}
                            </td>
                          );
                        }
                        if (c.key === 'Certificate Taken') {
                          const taken = isFlagYes(val);
                          return (
                            <td key={c.key} className="py-2.5 px-4 whitespace-nowrap font-semibold">
                              <span className={taken ? 'text-emerald-700' : 'text-amber-700'}>
                                {taken ? 'Taken' : 'Pending'}
                              </span>
                            </td>
                          );
                        }
                        return (
                          <td key={c.key} className="py-2.5 px-4 whitespace-nowrap">
                            {val !== undefined && val !== '' ? String(val) : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <ReceiptFooterAddress showCopyright={false} />
          </section>
        </div>
      )}

      {/* Quick Certificate Taken Handover Modal */}
      {takenModalRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 no-print"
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
                  {takenModalRecord['Student Name']}
                  {takenModalRecord['Certificate No'] ? ` · Cert: ${takenModalRecord['Certificate No']}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTakenModalRecord(null)}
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
              {takenError && (
                <p className="text-xs text-red-600 dark:text-red-400">{takenError}</p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTakenModalRecord(null)}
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
