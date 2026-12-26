import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Copy,
  FileDown,
  Layers,
  Loader2,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import type {
  CertificateCourseEntry,
  CourseItem,
  InvoiceRecord,
  StudentRecord,
} from '../types';
import {
  buildDefaultCertNoForCourse,
  findStudentInvoicedCourses,
  getEffectiveCertificateCourses,
  serializeCertificateCoursesJson,
} from '../utils/certificates';
import {
  formatPlainTextPhone,
  formatReadableDate,
  normalizeDateISO,
  todayISO,
} from '../utils/format';
import { BRAND_LOGO_URL } from '../utils/image';
import { exportElementsToPdf } from '../utils/pdf';
import {
  AuthorizedSignatureBlock,
  ExportPdfButton,
  ReceiptFooterAddress,
  ReceiptWatermark,
} from './ReceiptChrome';
import { EmptyState, Field, inputClass } from './ui';

type CertViewMode = 'individual' | 'all';

function normalizeCourseKey(name: string): string {
  return name.replace(/\s+/g, ' ').trim().toLowerCase();
}

export const SingleCourseCertificateCard = React.forwardRef<
  HTMLElement,
  {
    student: StudentRecord;
    entry: CertificateCourseEntry;
    showPhoto?: boolean;
    showParents?: boolean;
    extraClassName?: string;
  }
>(function SingleCourseCertificateCard(
  { student, entry, showPhoto = true, showParents = true, extraClassName = '' },
  ref
) {
  const startDate = entry.startDate
    ? formatReadableDate(entry.startDate)
    : student['Course Starting Date']
    ? formatReadableDate(student['Course Starting Date'])
    : '';
  const endDate = entry.endDate
    ? formatReadableDate(entry.endDate)
    : student['Course Ending Date']
    ? formatReadableDate(student['Course Ending Date'])
    : '';
  const fatherName = String(student["Father's Name"] || '').trim();
  const motherName = String(student["Mother's Name"] || '').trim();
  const childLabel =
    String(student.Gender || '').toLowerCase() === 'female'
      ? 'daughter of'
      : 'son of';
  const issueDate = entry.issueDate || todayISO();

  return (
    <article
      ref={ref}
      className={`print-sheet relative mx-auto w-[960px] max-w-full bg-white text-slate-900 p-5 shadow-md rounded-xl overflow-hidden ${extraClassName}`}
    >
      <div className="relative border-[6px] border-[#1D4ED8] p-2 rounded-sm">
        <div className="relative border-2 border-[#D97706] px-10 py-8 overflow-hidden flex flex-col justify-between min-h-[600px]">
          {/* Corner accents */}
          <span className="pointer-events-none absolute top-1.5 left-1.5 w-6 h-6 border-t-4 border-l-4 border-emerald-600" />
          <span className="pointer-events-none absolute top-1.5 right-1.5 w-6 h-6 border-t-4 border-r-4 border-emerald-600" />
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-6 h-6 border-b-4 border-l-4 border-emerald-600" />
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-6 h-6 border-b-4 border-r-4 border-emerald-600" />

          <ReceiptWatermark
            sizeClass="w-[360px] h-[360px]"
            opacityClass="opacity-[0.07]"
          />

          {/* Top Header Row */}
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="text-xs font-mono text-slate-600 pt-1 min-w-[160px]">
              <p>
                <span className="font-semibold text-slate-800">Cert No:</span>{' '}
                {entry.certNo || '—'}
              </p>
              {student['Student ID'] && (
                <p className="mt-0.5">
                  <span className="font-semibold text-slate-800">ID:</span>{' '}
                  {student['Student ID']}
                </p>
              )}
            </div>

            <div className="flex flex-col items-center text-center">
              <img
                src={BRAND_LOGO_URL}
                alt="Computer Training Land"
                className="w-20 h-20 object-contain mb-2 bg-white rounded-lg"
              />
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[#1D4ED8] uppercase">
                Computer Training Land
              </h2>
              <p className="text-xs font-medium text-emerald-700 tracking-wider uppercase mt-0.5">
                Skill Development &amp; IT Training Institute · Dinajpur
              </p>
            </div>

            <div className="min-w-[160px] flex justify-end">
              {showPhoto && student['Student Photo'] ? (
                <img
                  src={String(student['Student Photo'])}
                  alt={student['Student Name']}
                  referrerPolicy="no-referrer"
                  className="w-20 h-24 object-cover rounded border-2 border-[#1D4ED8]/40 bg-white shadow-sm"
                />
              ) : showPhoto ? (
                <div className="w-20 h-24 rounded border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-400 text-[9px]">
                  <User className="w-6 h-6 mb-0.5" />
                  <span>Photo</span>
                </div>
              ) : (
                <div className="text-right text-xs font-mono text-slate-600 pt-1">
                  <p>
                    <span className="font-semibold text-slate-800">Date:</span>{' '}
                    {formatReadableDate(issueDate)}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Main Title & Recipient Body */}
          <div className="relative z-10 text-center my-4 space-y-4">
            <div className="inline-block border-y-2 border-[#D97706] px-8 py-1.5">
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Certificate of Completion
              </p>
            </div>

            <p className="text-sm text-slate-600 italic">
              This is to proudly certify that
            </p>

            <p className="font-display text-3xl sm:text-4xl font-bold text-[#1D4ED8] border-b border-dashed border-slate-400 inline-block px-8 pb-1">
              {student['Student Name']}
            </p>

            <p className="max-w-2xl mx-auto text-sm sm:text-[15px] leading-relaxed text-slate-700">
              {showParents && (fatherName || motherName) ? (
                <>
                  {childLabel}{' '}
                  <strong className="text-slate-900">
                    {fatherName || '—'}
                  </strong>
                  {motherName ? (
                    <>
                      {' '}
                      and{' '}
                      <strong className="text-slate-900">{motherName}</strong>
                    </>
                  ) : null}
                  ,{' '}
                </>
              ) : null}
              has successfully completed the training course in{' '}
              <strong className="text-slate-900">
                {entry.course || student['Course Category'] || 'Computer Application'}
              </strong>
              {startDate ? (
                <>
                  {' '}
                  held from{' '}
                  <strong className="text-slate-900">{startDate}</strong>
                  {endDate ? (
                    <>
                      {' '}
                      to <strong className="text-slate-900">{endDate}</strong>
                    </>
                  ) : null}
                </>
              ) : null}{' '}
              at Computer Training Land and achieved{' '}
              <strong className="text-emerald-700">
                {entry.grade
                  ? `Grade "${entry.grade}"`
                  : 'Satisfactory Performance'}
              </strong>
              .
            </p>
          </div>

          {/* Signatures Row */}
          <div className="relative z-10 grid grid-cols-3 gap-8 items-end pt-4">
            <div className="flex flex-col items-center justify-end text-center">
              <div className="h-16" />
              <div className="w-full border-t border-slate-400 pt-1.5 text-xs text-slate-600">
                Course Instructor / Coordinator
              </div>
            </div>

            <div className="flex flex-col items-center justify-center text-center pb-1">
              <div className="w-16 h-16 rounded-full border-2 border-[#D97706] bg-amber-50/70 flex flex-col items-center justify-center text-[#B45309] shadow-inner">
                <Award className="w-6 h-6" />
                <span className="text-[8px] font-bold uppercase tracking-wider">
                  Official
                </span>
              </div>
              <p className="mt-1.5 text-[11px] font-mono text-slate-600">
                Issued: {formatReadableDate(issueDate)}
              </p>
            </div>

            <AuthorizedSignatureBlock label="Authorized Signature · Computer Training Land" />
          </div>

          <ReceiptFooterAddress showCopyright={false} />
        </div>
      </div>
    </article>
  );
});

export function CertificatePanel({
  students,
  courses = [],
  invoices = [],
  initialStudentRow,
  readOnly = false,
  onSaveStudent,
}: {
  students: StudentRecord[];
  courses?: CourseItem[];
  invoices?: InvoiceRecord[];
  initialStudentRow?: number | null;
  readOnly?: boolean;
  onSaveStudent: (
    record: Record<string, unknown>,
    rowIndex?: number
  ) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [selectedRow, setSelectedRow] = useState<string>('');
  const [selectedEntries, setSelectedEntries] = useState<CertificateCourseEntry[]>([]);
  const [activeCourseIndex, setActiveCourseIndex] = useState(0);
  const [viewMode, setViewMode] = useState<CertViewMode>('individual');
  const [customCourseInput, setCustomCourseInput] = useState('');
  const [showPhoto, setShowPhoto] = useState(true);
  const [showParents, setShowParents] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exportingAll, setExportingAll] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [saveError, setSaveError] = useState('');

  const singleCertRef = useRef<HTMLElement>(null);
  const multiPageRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    if (initialStudentRow) {
      setSelectedRow(String(initialStudentRow));
    }
  }, [initialStudentRow]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        String(s['Student Name'] || '').toLowerCase().includes(q) ||
        String(s['Student ID'] || '').toLowerCase().includes(q) ||
        String(s['Course Category'] || '').toLowerCase().includes(q) ||
        String(s['Mobile Number'] || '').toLowerCase().includes(q)
    );
  }, [students, search]);

  const activeStudent = useMemo(() => {
    if (students.length === 0) return null;
    if (selectedRow) {
      const exact = students.find((s) => String(s.rowIndex) === selectedRow);
      if (exact) return exact;
    }
    return filteredStudents[0] || students[0];
  }, [students, filteredStudents, selectedRow]);

  const activeIndex = useMemo(() => {
    if (!activeStudent) return 0;
    const idx = students.findIndex((s) => s.rowIndex === activeStudent.rowIndex);
    return idx >= 0 ? idx : 0;
  }, [students, activeStudent]);

  // Reset selected courses when student changes
  useEffect(() => {
    if (!activeStudent) return;
    const initial = getEffectiveCertificateCourses(activeStudent, activeIndex);
    setSelectedEntries(initial);
    setActiveCourseIndex(0);
    setViewMode(initial.length > 1 ? 'all' : 'individual');
    setCustomCourseInput('');
    setSavedNotice('');
    setSaveError('');
  }, [activeStudent, activeIndex]);

  // Keep activeCourseIndex in bounds when courses are added/removed
  useEffect(() => {
    if (activeCourseIndex >= selectedEntries.length) {
      setActiveCourseIndex(Math.max(0, selectedEntries.length - 1));
    }
  }, [selectedEntries.length, activeCourseIndex]);

  const studentInvoicedCourses = useMemo(() => {
    if (!activeStudent) return [];
    return findStudentInvoicedCourses(activeStudent, invoices);
  }, [activeStudent, invoices]);

  // Build deduplicated selectable course pool for Admin
  const availableCourses = useMemo(() => {
    if (!activeStudent) return [];
    const map = new Map<
      string,
      { name: string; tag: 'primary' | 'invoiced' | 'catalog' }
    >();
    const add = (rawName: string, tag: 'primary' | 'invoiced' | 'catalog') => {
      const name = rawName.trim();
      const key = normalizeCourseKey(name);
      if (!name || !key) return;
      if (!map.has(key)) {
        map.set(key, { name, tag });
      }
    };
    if (activeStudent['Course Category']) {
      add(String(activeStudent['Course Category']), 'primary');
    }
    studentInvoicedCourses.forEach((c) => add(c, 'invoiced'));
    courses.forEach((c) => add(c.name, 'catalog'));
    return Array.from(map.values());
  }, [activeStudent, studentInvoicedCourses, courses]);

  const selectedCourseKeys = useMemo(
    () => new Set(selectedEntries.map((e) => normalizeCourseKey(e.course))),
    [selectedEntries]
  );

  function addCourseEntry(courseName: string) {
    if (!activeStudent) return;
    const clean = courseName.trim();
    if (!clean) return;
    const key = normalizeCourseKey(clean);
    if (selectedCourseKeys.has(key)) return;

    const first = selectedEntries[0];
    const baseCertNo =
      first?.certNo ||
      String(activeStudent['Certificate No'] || '').trim() ||
      buildDefaultCertNoForCourse(activeStudent, activeIndex, 0);
    const nextIdx = selectedEntries.length;
    const suggestedCertNo = buildDefaultCertNoForCourse(
      activeStudent,
      activeIndex,
      nextIdx,
      baseCertNo
    );

    const newEntry: CertificateCourseEntry = {
      course: clean,
      certNo: suggestedCertNo,
      issueDate:
        first?.issueDate ||
        normalizeDateISO(activeStudent['Certificate Issue Date']) ||
        normalizeDateISO(activeStudent['Course Ending Date']) ||
        todayISO(),
      grade: first?.grade || String(activeStudent['Certificate Grade'] || 'A+'),
      startDate: normalizeDateISO(activeStudent['Course Starting Date']),
      endDate: normalizeDateISO(activeStudent['Course Ending Date']),
    };

    setSelectedEntries((prev) => [...prev, newEntry]);
    setActiveCourseIndex(nextIdx);
    setSavedNotice('');
  }

  function toggleCourse(courseName: string) {
    const key = normalizeCourseKey(courseName);
    if (selectedCourseKeys.has(key)) {
      if (selectedEntries.length <= 1) {
        setSaveError('At least one course must remain selected for a certificate.');
        return;
      }
      setSelectedEntries((prev) =>
        prev.filter((e) => normalizeCourseKey(e.course) !== key)
      );
      setSaveError('');
      setSavedNotice('');
    } else {
      addCourseEntry(courseName);
      setSaveError('');
    }
  }

  function handleAddCustomCourse() {
    const clean = customCourseInput.trim();
    if (!clean) return;
    addCourseEntry(clean);
    setCustomCourseInput('');
  }

  function updateEntry(
    idx: number,
    patch: Partial<CertificateCourseEntry>
  ) {
    setSelectedEntries((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
    setSavedNotice('');
  }

  function removeEntry(idx: number) {
    if (selectedEntries.length <= 1) {
      setSaveError('At least one course must remain selected.');
      return;
    }
    setSelectedEntries((prev) => prev.filter((_, i) => i !== idx));
    setSaveError('');
    setSavedNotice('');
  }

  function applyFirstMetaToAll() {
    if (selectedEntries.length <= 1) return;
    const first = selectedEntries[0];
    setSelectedEntries((prev) =>
      prev.map((item, idx) =>
        idx === 0
          ? item
          : {
              ...item,
              issueDate: first.issueDate,
              grade: first.grade,
            }
      )
    );
    setSavedNotice('Copied Issue Date & Grade from first course to all selected courses.');
  }

  async function handleSaveCertMetadata() {
    if (!activeStudent) return;
    const cleaned = selectedEntries.filter((e) => e.course.trim().length > 0);
    if (cleaned.length === 0) {
      setSaveError('Please select at least one course before saving.');
      return;
    }
    setSaving(true);
    setSaveError('');
    setSavedNotice('');
    try {
      const primary = cleaned[0];
      const merged: Record<string, unknown> = {
        ...activeStudent,
        'Certificate No': formatPlainTextPhone(primary.certNo),
        'Certificate Issue Date': primary.issueDate,
        'Certificate Grade': primary.grade.trim(),
        'Certificate Courses JSON': serializeCertificateCoursesJson(cleaned),
      };
      delete merged.rowIndex;
      await onSaveStudent(merged, activeStudent.rowIndex);
      setSavedNotice(
        cleaned.length > 1
          ? `Saved ${cleaned.length} course certificates to Student Info sheet.`
          : 'Certificate info saved to Student Info sheet.'
      );
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Failed to save certificate details.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleExportAllPdf() {
    if (!activeStudent) return;
    const nodes = multiPageRefs.current
      .slice(0, selectedEntries.length)
      .filter((el): el is HTMLElement => Boolean(el));
    if (nodes.length === 0) return;
    setExportingAll(true);
    setSaveError('');
    try {
      const slug =
        activeStudent['Student ID'] || activeStudent['Student Name'] || 'student';
      await exportElementsToPdf(
        nodes,
        `Certificates-${slug}-${nodes.length}-courses.pdf`,
        { orientation: 'landscape' }
      );
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Failed to export multi-page PDF. Try Print instead.'
      );
    } finally {
      setExportingAll(false);
    }
  }

  if (students.length === 0) {
    return (
      <EmptyState
        title="No students available"
        description="Register a student first to generate, save, print, or export certificates as PDF."
      />
    );
  }

  const activeEntry = selectedEntries[activeCourseIndex] || selectedEntries[0];
  const fileSlug =
    activeStudent?.['Student ID'] || activeStudent?.['Student Name'] || 'student';

  return (
    <div className="space-y-5">
      {/* Controls */}
      <section className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Multi-Course Certificate Generator
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select one or multiple courses for a student to issue a separate individual certificate per course — save to Google Sheets, preview, print, or export all as a multi-page PDF.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!readOnly && (
              <button
                type="button"
                disabled={saving || !activeStudent}
                onClick={handleSaveCertMetadata}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-[#1A73E8] dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-50 whitespace-nowrap"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save to Sheet ({selectedEntries.length})
              </button>
            )}

            {viewMode === 'all' && selectedEntries.length > 1 ? (
              <button
                type="button"
                disabled={exportingAll || !activeStudent}
                onClick={handleExportAllPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap shadow-sm"
              >
                {exportingAll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                {exportingAll
                  ? 'Exporting PDF…'
                  : `Export All PDF (${selectedEntries.length})`}
              </button>
            ) : (
              <ExportPdfButton
                targetRef={singleCertRef}
                filename={`Certificate-${fileSlug}-${(activeEntry?.course || 'course').replace(/\s+/g, '_')}.pdf`}
                label="Export PDF (Landscape)"
                orientation="landscape"
                fitSinglePage={true}
                disabled={!activeStudent}
              />
            )}

            <button
              type="button"
              disabled={!activeStudent}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              {viewMode === 'all' && selectedEntries.length > 1
                ? `Print All (${selectedEntries.length})`
                : 'Print Certificate'}
            </button>
          </div>
        </div>

        {/* Student Search & Picker */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Field label="Search Student">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, ID, mobile…"
                className={`${inputClass} pl-8 py-1.5 text-xs`}
              />
            </div>
          </Field>
          <Field label="Select Student">
            <select
              value={activeStudent ? String(activeStudent.rowIndex) : ''}
              onChange={(e) => setSelectedRow(e.target.value)}
              className={`${inputClass} py-1.5 text-xs`}
            >
              {filteredStudents.map((s) => (
                <option key={s.rowIndex} value={String(s.rowIndex)}>
                  {s['Student Name']}
                  {s['Student ID'] ? ` (${s['Student ID']})` : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Display Mode">
            <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-0.5">
              {(
                [
                  { id: 'all', label: 'All Individual' },
                  { id: 'individual', label: 'One by One' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`flex-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    viewMode === m.id
                      ? 'bg-white dark:bg-slate-900 text-[#1A73E8] dark:text-blue-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </Field>
          <div className="flex items-end gap-4 pb-1.5 text-xs text-slate-600 dark:text-slate-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showPhoto}
                onChange={(e) => setShowPhoto(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Photo
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showParents}
                onChange={(e) => setShowParents(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Guardians
            </label>
          </div>
        </div>

        {/* Multi-Course Selector */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#1A73E8]" />
              Select Courses for Certificate ({selectedEntries.length} selected)
            </p>
            <div className="flex items-center gap-1.5">
              <input
                value={customCourseInput}
                onChange={(e) => setCustomCourseInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomCourse();
                  }
                }}
                placeholder="Add custom course…"
                className={`${inputClass} py-1 text-xs w-44 sm:w-52`}
              />
              <button
                type="button"
                onClick={handleAddCustomCourse}
                disabled={!customCourseInput.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {availableCourses.map((item) => {
              const checked = selectedCourseKeys.has(normalizeCourseKey(item.name));
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => toggleCourse(item.name)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                    checked
                      ? 'border-[#1A73E8] bg-blue-50 dark:bg-blue-950/70 text-[#1A73E8] dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[10px] ${
                      checked
                        ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {checked ? '✓' : ''}
                  </span>
                  <span>{item.name}</span>
                  {item.tag === 'primary' && (
                    <span className="text-[10px] px-1 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                      Primary
                    </span>
                  )}
                  {item.tag === 'invoiced' && (
                    <span className="text-[10px] px-1 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                      Invoiced
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Per-Course Editable Metadata List */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Selected Course Details
            </p>
            {selectedEntries.length > 1 && (
              <button
                type="button"
                onClick={applyFirstMetaToAll}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1A73E8] dark:text-blue-400 hover:underline"
              >
                <Copy className="w-3 h-3" />
                Copy 1st course Date &amp; Grade to all
              </button>
            )}
          </div>

          <datalist id="ctl-cert-grades">
            <option value="A+" />
            <option value="A" />
            <option value="A-" />
            <option value="B+" />
            <option value="Passed with Distinction" />
            <option value="Successfully Completed" />
          </datalist>

          <div className="space-y-2">
            {selectedEntries.map((entry, idx) => (
              <div
                key={`cert-row-${idx}`}
                className={`rounded-xl border p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end transition-colors ${
                  viewMode === 'individual' && idx === activeCourseIndex
                    ? 'border-[#1A73E8] bg-blue-50/30 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60'
                }`}
              >
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Course #{idx + 1} Title
                  </label>
                  <input
                    value={entry.course}
                    onChange={(e) => updateEntry(idx, { course: e.target.value })}
                    placeholder="Course title"
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Certificate No
                  </label>
                  <input
                    value={entry.certNo}
                    onChange={(e) => updateEntry(idx, { certNo: e.target.value })}
                    placeholder="CTL-2026-001"
                    className={`${inputClass} py-1.5 text-xs font-mono`}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Grade / Result
                  </label>
                  <input
                    list="ctl-cert-grades"
                    value={entry.grade}
                    onChange={(e) => updateEntry(idx, { grade: e.target.value })}
                    placeholder="A+"
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={entry.issueDate}
                    onChange={(e) => updateEntry(idx, { issueDate: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </div>
                <div className="md:col-span-1">
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Start
                  </label>
                  <input
                    type="date"
                    value={entry.startDate || ''}
                    onChange={(e) => updateEntry(idx, { startDate: e.target.value })}
                    title="Course start date"
                    className={`${inputClass} py-1.5 px-1.5 text-[11px]`}
                  />
                </div>
                <div className="md:col-span-1">
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    End
                  </label>
                  <input
                    type="date"
                    value={entry.endDate || ''}
                    onChange={(e) => updateEntry(idx, { endDate: e.target.value })}
                    title="Course end date"
                    className={`${inputClass} py-1.5 px-1.5 text-[11px]`}
                  />
                </div>
                <div className="md:col-span-1 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCourseIndex(idx);
                      setViewMode('individual');
                    }}
                    title="Preview this course certificate"
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => removeEntry(idx)}
                    disabled={selectedEntries.length <= 1}
                    title="Remove course"
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Status Feedback */}
        {(savedNotice || saveError) && (
          <div className="text-xs">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {savedNotice}
              </span>
            )}
            {saveError && (
              <span className="text-red-600 dark:text-red-400 font-medium">
                {saveError}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Course Preview Switcher Bar in Individual Mode */}
      {viewMode === 'individual' && selectedEntries.length > 1 && (
        <div className="no-print flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Previewing:
          </span>
          {selectedEntries.map((entry, idx) => (
            <button
              key={`preview-tab-${idx}`}
              type="button"
              onClick={() => setActiveCourseIndex(idx)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                idx === activeCourseIndex
                  ? 'border-[#1A73E8] bg-[#1A73E8] text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-blue-300'
              }`}
            >
              {idx + 1}. {entry.course}
            </button>
          ))}
        </div>
      )}

      {/* Printable Certificate Preview */}
      {activeStudent && selectedEntries.length > 0 && (
        <div className="overflow-x-auto pb-2">
          {viewMode === 'all' ? (
            <div className="space-y-6 print:space-y-0">
              {selectedEntries.map((entry, idx) => (
                <div
                  key={`multi-cert-${idx}`}
                  className={idx < selectedEntries.length - 1 ? 'print:break-after-page' : ''}
                >
                  {selectedEntries.length > 1 && (
                    <div className="no-print mx-auto w-[960px] max-w-full mb-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Certificate {idx + 1} of {selectedEntries.length}: {entry.course}
                      </span>
                      <span className="font-mono text-[11px]">{entry.certNo || '—'}</span>
                    </div>
                  )}
                  <SingleCourseCertificateCard
                    ref={(el) => {
                      multiPageRefs.current[idx] = el;
                    }}
                    student={activeStudent}
                    entry={entry}
                    showPhoto={showPhoto}
                    showParents={showParents}
                  />
                </div>
              ))}
            </div>
          ) : (
            activeEntry && (
              <SingleCourseCertificateCard
                ref={singleCertRef}
                student={activeStudent}
                entry={activeEntry}
                showPhoto={showPhoto}
                showParents={showParents}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}
