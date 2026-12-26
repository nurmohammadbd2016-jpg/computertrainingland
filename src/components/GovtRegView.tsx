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
} from 'lucide-react';
import type { CourseItem, GovtRegRecord, SheetTabName } from '../types';
import {
  csvEscape,
  downloadTextFile,
  formatPlainTextPhone,
  formatReadableDate,
  normalizeDateISO,
  todayISO,
  toNumber,
} from '../utils/format';
import { BRAND_LOGO_URL, compressImageToDataUrl } from '../utils/image';
import { exportRowsToXlsx } from '../utils/xlsx';
import { useLanguage } from '../i18n/LanguageContext';
import { ExportPdfButton, ReceiptFooterAddress } from './ReceiptChrome';
import { EmptyState, Field, inputClass } from './ui';

const REPORT_FIELDS: Array<{ key: keyof GovtRegRecord; label: string; defaultOn: boolean }> = [
  { key: 'Roll No', label: 'Roll No', defaultOn: true },
  { key: 'Registration No', label: 'Registration No', defaultOn: true },
  { key: 'Student Photo', label: 'Photo', defaultOn: false },
  { key: 'Student Name', label: 'Student Name', defaultOn: true },
  { key: "Father's Name", label: "Father's Name", defaultOn: true },
  { key: "Mother's Name", label: "Mother's Name", defaultOn: false },
  { key: 'Session', label: 'Session', defaultOn: true },
  { key: 'Batch', label: 'Batch', defaultOn: false },
  { key: 'Date of Birth', label: 'Date of Birth', defaultOn: false },
  { key: 'Gender', label: 'Gender', defaultOn: false },
  { key: 'Mobile Number', label: 'Mobile Number', defaultOn: true },
  { key: 'NID / Birth Reg', label: 'NID / Birth Reg', defaultOn: false },
  { key: 'Address', label: 'Address', defaultOn: false },
  { key: 'Course Name', label: 'Course Name', defaultOn: true },
  { key: 'Written Marks', label: 'Written', defaultOn: false },
  { key: 'Practical Marks', label: 'Practical', defaultOn: false },
  { key: 'Viva Marks', label: 'Viva', defaultOn: false },
  { key: 'Total Marks', label: 'Total Marks', defaultOn: true },
  { key: 'Result / Grade', label: 'Result / Grade', defaultOn: true },
  { key: 'Certificate No', label: 'Certificate No', defaultOn: false },
  { key: 'Status', label: 'Status', defaultOn: true },
  { key: 'Reg Date', label: 'Reg Date', defaultOn: false },
  { key: 'Note', label: 'Note', defaultOn: false },
];

const REPORT_FIELD_MAP = new Map<
  keyof GovtRegRecord,
  { key: keyof GovtRegRecord; label: string; defaultOn: boolean }
>(REPORT_FIELDS.map((f) => [f.key, f]));

function computeGrade(total: number): string {
  if (total <= 0) return '';
  if (total >= 80) return 'A+';
  if (total >= 70) return 'A';
  if (total >= 60) return 'A-';
  if (total >= 50) return 'B';
  if (total >= 40) return 'C';
  if (total >= 33) return 'D';
  return 'F';
}

export function GovtRegView({
  records,
  courses,
  onSaveRecord,
  onDeleteRecord,
  onSyncSheetColumns,
}: {
  records: GovtRegRecord[];
  courses: CourseItem[];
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
  const [tab, setTab] = useState<'list' | 'entry' | 'report'>('list');
  const [search, setSearch] = useState('');
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const [selectedFields, setSelectedFields] = useState<Array<keyof GovtRegRecord>>(() =>
    REPORT_FIELDS.filter((f) => f.defaultOn).map((f) => f.key)
  );

  const [editing, setEditing] = useState<GovtRegRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncingCols, setSyncingCols] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [draggedField, setDraggedField] = useState<keyof GovtRegRecord | null>(null);
  const [dragOverField, setDragOverField] = useState<keyof GovtRegRecord | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const reportSheetRef = useRef<HTMLElement | null>(null);

  const emptyForm = {
    'Reg Date': todayISO(),
    'Roll No': '',
    'Registration No': '',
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
    'Written Marks': '',
    'Practical Marks': '',
    'Viva Marks': '',
    'Total Marks': '',
    'Result / Grade': '',
    'Certificate No': '',
    Status: 'Registered',
    'Student Photo': '',
    Note: '',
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
        String(r['Mobile Number'] || '').toLowerCase().includes(q) ||
        String(r.Session || '').toLowerCase().includes(q) ||
        String(r['Certificate No'] || '').toLowerCase().includes(q)
      );
    });
  }, [records, sessionFilter, q]);

  const passedCount = useMemo(
    () =>
      records.filter((r) => {
        const g = String(r['Result / Grade'] || '').trim().toUpperCase();
        return g && g !== 'F' && g !== 'FAIL';
      }).length,
    [records]
  );

  function updateMarks(field: 'Written Marks' | 'Practical Marks' | 'Viva Marks', value: string) {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      const w = toNumber(next['Written Marks']);
      const p = toNumber(next['Practical Marks']);
      const v = toNumber(next['Viva Marks']);
      const hasAny =
        next['Written Marks'] !== '' ||
        next['Practical Marks'] !== '' ||
        next['Viva Marks'] !== '';
      const total = hasAny ? w + p + v : 0;
      return {
        ...next,
        'Total Marks': hasAny ? String(total) : '',
        'Result / Grade': hasAny ? computeGrade(total) : next['Result / Grade'],
      };
    });
  }

  function startNew() {
    setEditing(null);
    setPhotoError('');
    setSubmitError('');
    setForm(emptyForm);
    setTab('entry');
  }

  function startEdit(r: GovtRegRecord) {
    setEditing(r);
    setPhotoError('');
    setSubmitError('');
    setForm({
      'Reg Date': normalizeDateISO(r['Reg Date']) || todayISO(),
      'Roll No': formatPlainTextPhone(r['Roll No']),
      'Registration No': formatPlainTextPhone(r['Registration No']),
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
      'Written Marks': String(r['Written Marks'] ?? ''),
      'Practical Marks': String(r['Practical Marks'] ?? ''),
      'Viva Marks': String(r['Viva Marks'] ?? ''),
      'Total Marks': String(r['Total Marks'] ?? ''),
      'Result / Grade': String(r['Result / Grade'] || ''),
      'Certificate No': formatPlainTextPhone(r['Certificate No']),
      Status: String(r.Status || 'Registered'),
      'Student Photo': String(r['Student Photo'] || ''),
      Note: String(r.Note || ''),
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
      const payload: Record<string, unknown> = {
        ...form,
        'Reg Date': normalizeDateISO(form['Reg Date']) || todayISO(),
        'Date of Birth': normalizeDateISO(form['Date of Birth']),
        'Roll No': formatPlainTextPhone(form['Roll No']),
        'Registration No': formatPlainTextPhone(form['Registration No']),
        'Mobile Number': formatPlainTextPhone(form['Mobile Number']),
        'NID / Birth Reg': formatPlainTextPhone(form['NID / Birth Reg']),
        'Certificate No': formatPlainTextPhone(form['Certificate No']),
        'Student Name': form['Student Name'].trim(),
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('govt.title')}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Saved directly to the <strong>Govtreg</strong> tab — registration, exam results, grade auto-calculation, and custom-field printable reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onSyncSheetColumns && (
            <button
              type="button"
              disabled={syncingCols}
              onClick={handleSyncColumns}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              title="Create the Govtreg tab and all 24 required columns in Google Sheets"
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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
        <div className="rounded-2xl kpi-card-blue text-white p-5">
          <p className="text-xs text-white/80 font-medium">Total Registered (Govtreg)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{records.length}</p>
        </div>
        <div className="rounded-2xl kpi-card-green text-white p-5">
          <p className="text-xs text-white/80 font-medium">Passed / Graded</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{passedCount}</p>
        </div>
        <div className="rounded-2xl kpi-card-pink text-white p-5">
          <p className="text-xs text-white/80 font-medium">Sessions</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{sessions.length}</p>
        </div>
      </div>

      {/* Sub-tabs & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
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
                  <th className="py-3 px-4 font-medium">Roll / Reg No</th>
                  <th className="py-3 px-4 font-medium">Session / Batch</th>
                  <th className="py-3 px-4 font-medium">Mobile</th>
                  <th className="py-3 px-4 font-medium text-right">Marks</th>
                  <th className="py-3 px-4 font-medium">Result</th>
                  <th className="py-3 px-5 font-medium text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.map((r) => (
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
                      <p>{r.Session || '—'}</p>
                      {r.Batch && <p className="text-[11px] text-slate-400">{r.Batch}</p>}
                    </td>
                    <td className="py-3 px-4 font-mono">{r['Mobile Number'] || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {r['Total Marks'] !== '' && r['Total Marks'] !== undefined ? r['Total Marks'] : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-bold ${
                          String(r['Result / Grade'] || '').toUpperCase() === 'F'
                            ? 'text-red-600 dark:text-red-400'
                            : r['Result / Grade']
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {r['Result / Grade'] || r.Status || 'Registered'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(r)}
                          className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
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
                  setForm(emptyForm);
                }}
                className="text-xs text-blue-600 hover:underline"
              >
                Reset to new entry
              </button>
            )}
          </div>

          {/* Photo upload row */}
          <div className="flex flex-wrap items-center gap-4">
            {form['Student Photo'] ? (
              <img
                src={form['Student Photo']}
                alt="Candidate"
                className="w-16 h-16 rounded-xl object-cover border border-slate-200"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-[11px] text-slate-400">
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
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
              {photoError && <p className="text-xs text-red-600">{photoError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="Reg Date">
              <input type="date" value={form['Reg Date']} onChange={(e) => setForm({ ...form, 'Reg Date': e.target.value })} className={inputClass} />
            </Field>
            <Field label="Roll No">
              <input value={form['Roll No']} onChange={(e) => setForm({ ...form, 'Roll No': e.target.value })} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Registration No">
              <input value={form['Registration No']} onChange={(e) => setForm({ ...form, 'Registration No': e.target.value })} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Session">
              <input value={form.Session} onChange={(e) => setForm({ ...form, Session: e.target.value })} placeholder="e.g. Jan-Jun 2025" className={inputClass} />
            </Field>
            <Field label="Batch">
              <input value={form.Batch} onChange={(e) => setForm({ ...form, Batch: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Student Name" required>
              <input value={form['Student Name']} onChange={(e) => setForm({ ...form, 'Student Name': e.target.value })} required className={inputClass} />
            </Field>
            <Field label="Father's Name">
              <input value={form["Father's Name"]} onChange={(e) => setForm({ ...form, "Father's Name": e.target.value })} className={inputClass} />
            </Field>
            <Field label="Mother's Name">
              <input value={form["Mother's Name"]} onChange={(e) => setForm({ ...form, "Mother's Name": e.target.value })} className={inputClass} />
            </Field>
            <Field label="Date of Birth">
              <input type="date" value={form['Date of Birth']} onChange={(e) => setForm({ ...form, 'Date of Birth': e.target.value })} className={inputClass} />
            </Field>
            <Field label="Gender">
              <select value={form.Gender} onChange={(e) => setForm({ ...form, Gender: e.target.value })} className={inputClass}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </Field>
            <Field label="Mobile Number">
              <input value={form['Mobile Number']} onChange={(e) => setForm({ ...form, 'Mobile Number': e.target.value })} className={`${inputClass} font-mono`} />
            </Field>
            <Field label="NID / Birth Reg">
              <input value={form['NID / Birth Reg']} onChange={(e) => setForm({ ...form, 'NID / Birth Reg': e.target.value })} className={`${inputClass} font-mono`} />
            </Field>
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
            <div className="sm:col-span-2">
              <Field label="Address">
                <input value={form.Address} onChange={(e) => setForm({ ...form, Address: e.target.value })} className={inputClass} />
              </Field>
            </div>
          </div>

          {/* Exam Result & Certificate */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
              Exam Result &amp; Certificate (Auto-calculates Total &amp; Grade)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Field label="Written Marks">
                <input type="number" step="any" value={form['Written Marks']} onChange={(e) => updateMarks('Written Marks', e.target.value)} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Practical Marks">
                <input type="number" step="any" value={form['Practical Marks']} onChange={(e) => updateMarks('Practical Marks', e.target.value)} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Viva Marks">
                <input type="number" step="any" value={form['Viva Marks']} onChange={(e) => updateMarks('Viva Marks', e.target.value)} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Total Marks">
                <input value={form['Total Marks']} onChange={(e) => setForm({ ...form, 'Total Marks': e.target.value })} className={`${inputClass} font-mono font-bold bg-slate-50 dark:bg-slate-800/60`} />
              </Field>
              <Field label="Result / Grade">
                <input value={form['Result / Grade']} onChange={(e) => setForm({ ...form, 'Result / Grade': e.target.value })} placeholder="A+, A, B, Pass, Fail" className={`${inputClass} font-semibold`} />
              </Field>
              <Field label="Certificate No">
                <input value={form['Certificate No']} onChange={(e) => setForm({ ...form, 'Certificate No': e.target.value })} className={`${inputClass} font-mono`} />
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
              <Field label="Note">
                <input value={form.Note} onChange={(e) => setForm({ ...form, Note: e.target.value })} className={inputClass} />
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
                            <td key={c.key} className="py-2 px-4">
                              {val ? (
                                <img
                                  src={String(val)}
                                  alt={r['Student Name']}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded object-cover border border-slate-200"
                                />
                              ) : (
                                '—'
                              )}
                            </td>
                          );
                        }
                        if (c.key === 'Reg Date' || c.key === 'Date of Birth') {
                          return (
                            <td key={c.key} className="py-2.5 px-4 font-mono whitespace-nowrap">
                              {val ? formatReadableDate(String(val)) : '—'}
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
    </div>
  );
}
