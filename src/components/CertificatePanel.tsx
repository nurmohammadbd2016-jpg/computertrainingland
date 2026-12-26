import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, Loader2, Printer, Save, Search, User } from 'lucide-react';
import type { StudentRecord } from '../types';
import {
  formatPlainTextPhone,
  formatReadableDate,
  normalizeDateISO,
  todayISO,
} from '../utils/format';
import { BRAND_LOGO_URL } from '../utils/image';
import {
  AuthorizedSignatureBlock,
  ExportPdfButton,
  ReceiptFooterAddress,
  ReceiptWatermark,
} from './ReceiptChrome';
import { EmptyState, Field, inputClass } from './ui';

function makeDefaultCertNo(student: StudentRecord, index: number): string {
  const existing = String(student['Certificate No'] || '').trim();
  if (existing) return existing;
  const year = (normalizeDateISO(student['Course Ending Date']) || todayISO()).slice(0, 4);
  const idPart = String(student['Student ID'] || '')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(-4);
  const seq = idPart || String(index + 1).padStart(3, '0');
  return `CTL-${year}-${seq}`;
}

export function CertificatePanel({
  students,
  initialStudentRow,
  readOnly = false,
  onSaveStudent,
}: {
  students: StudentRecord[];
  initialStudentRow?: number | null;
  readOnly?: boolean;
  onSaveStudent: (
    record: Record<string, unknown>,
    rowIndex?: number
  ) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [selectedRow, setSelectedRow] = useState<string>('');
  const [certNo, setCertNo] = useState('');
  const [issueDate, setIssueDate] = useState(todayISO());
  const [courseTitle, setCourseTitle] = useState('');
  const [grade, setGrade] = useState('A+');
  const [showPhoto, setShowPhoto] = useState(true);
  const [showParents, setShowParents] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const certRef = useRef<HTMLElement>(null);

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

  useEffect(() => {
    if (!activeStudent) return;
    setCertNo(makeDefaultCertNo(activeStudent, activeIndex));
    setIssueDate(
      normalizeDateISO(activeStudent['Certificate Issue Date']) ||
        normalizeDateISO(activeStudent['Course Ending Date']) ||
        todayISO()
    );
    setCourseTitle(String(activeStudent['Course Category'] || ''));
    setGrade(String(activeStudent['Certificate Grade'] || 'A+'));
    setSavedNotice('');
    setSaveError('');
  }, [activeStudent, activeIndex]);

  async function handleSaveCertMetadata() {
    if (!activeStudent) return;
    setSaving(true);
    setSaveError('');
    setSavedNotice('');
    try {
      const merged: Record<string, unknown> = {
        ...activeStudent,
        'Certificate No': formatPlainTextPhone(certNo),
        'Certificate Issue Date': issueDate,
        'Certificate Grade': grade.trim(),
      };
      delete merged.rowIndex;
      await onSaveStudent(merged, activeStudent.rowIndex);
      setSavedNotice('Certificate info saved to Student Info sheet.');
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Failed to save certificate details.'
      );
    } finally {
      setSaving(false);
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

  const startDate = activeStudent?.['Course Starting Date']
    ? formatReadableDate(activeStudent['Course Starting Date'])
    : '';
  const endDate = activeStudent?.['Course Ending Date']
    ? formatReadableDate(activeStudent['Course Ending Date'])
    : '';
  const fatherName = String(activeStudent?.["Father's Name"] || '').trim();
  const motherName = String(activeStudent?.["Mother's Name"] || '').trim();
  const childLabel =
    String(activeStudent?.Gender || '').toLowerCase() === 'female'
      ? 'daughter of'
      : 'son of';

  return (
    <div className="space-y-5">
      {/* Controls */}
      <section className="no-print rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Student Certificate Generator
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Auto-fills from Student Info · Save Certificate No, Issue Date &amp; Grade directly to Google Sheets.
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
                Save to Sheet
              </button>
            )}
            <ExportPdfButton
              targetRef={certRef}
              filename={`Certificate-${activeStudent?.['Student ID'] || activeStudent?.['Student Name'] || 'student'}.pdf`}
              label="Export PDF (Landscape)"
              orientation="landscape"
              fitSinglePage={true}
              disabled={!activeStudent}
            />
            <button
              type="button"
              disabled={!activeStudent}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Certificate
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
          <Field label="Certificate No">
            <input
              value={certNo}
              onChange={(e) => setCertNo(e.target.value)}
              placeholder="CTL-2026-001"
              className={`${inputClass} py-1.5 text-xs font-mono`}
            />
          </Field>
          <Field label="Issue Date">
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className={`${inputClass} py-1.5 text-xs`}
            />
          </Field>
          <Field label="Grade / Result">
            <input
              list="ctl-cert-grades"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder="A+"
              className={`${inputClass} py-1.5 text-xs`}
            />
            <datalist id="ctl-cert-grades">
              <option value="A+" />
              <option value="A" />
              <option value="A-" />
              <option value="B+" />
              <option value="Passed with Distinction" />
              <option value="Successfully Completed" />
            </datalist>
          </Field>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="w-64">
              <input
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="Course title on certificate"
                aria-label="Course title on certificate"
                className={`${inputClass} py-1.5 text-xs`}
              />
            </div>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showPhoto}
                onChange={(e) => setShowPhoto(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Show Student Photo
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showParents}
                onChange={(e) => setShowParents(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Show Guardian Names
            </label>
          </div>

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
        </div>

      </section>

      {/* Printable Landscape A4 Certificate Canvas */}
      {activeStudent && (
        <div className="overflow-x-auto pb-2">
          <article
            ref={certRef}
            className="print-sheet relative mx-auto w-[960px] max-w-full bg-white text-slate-900 p-5 shadow-md rounded-xl overflow-hidden"
          >
            {/* Outer ornamental border */}
            <div className="relative border-[6px] border-[#1D4ED8] p-2 rounded-sm">
              <div className="relative border-2 border-[#D97706] px-10 py-8 overflow-hidden flex flex-col justify-between min-h-[600px]">
                {/* Corner accents */}
                <span className="pointer-events-none absolute top-1.5 left-1.5 w-6 h-6 border-t-4 border-l-4 border-emerald-600" />
                <span className="pointer-events-none absolute top-1.5 right-1.5 w-6 h-6 border-t-4 border-r-4 border-emerald-600" />
                <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-6 h-6 border-b-4 border-l-4 border-emerald-600" />
                <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-6 h-6 border-b-4 border-r-4 border-emerald-600" />

                {/* Centered Logo Watermark */}
                <ReceiptWatermark
                  sizeClass="w-[360px] h-[360px]"
                  opacityClass="opacity-[0.07]"
                />

                {/* Top Header Row */}
                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div className="text-xs font-mono text-slate-600 pt-1 min-w-[160px]">
                    <p>
                      <span className="font-semibold text-slate-800">Cert No:</span>{' '}
                      {certNo || '—'}
                    </p>
                    {activeStudent['Student ID'] && (
                      <p className="mt-0.5">
                        <span className="font-semibold text-slate-800">ID:</span>{' '}
                        {activeStudent['Student ID']}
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
                    {showPhoto && activeStudent['Student Photo'] ? (
                      <img
                        src={String(activeStudent['Student Photo'])}
                        alt={activeStudent['Student Name']}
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
                    {activeStudent['Student Name']}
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
                            <strong className="text-slate-900">
                              {motherName}
                            </strong>
                          </>
                        ) : null}
                        ,{' '}
                      </>
                    ) : null}
                    has successfully completed the training course in{' '}
                    <strong className="text-slate-900">
                      {courseTitle || activeStudent['Course Category'] || 'Computer Application'}
                    </strong>
                    {startDate ? (
                      <>
                        {' '}
                        held from{' '}
                        <strong className="text-slate-900">{startDate}</strong>
                        {endDate ? (
                          <>
                            {' '}
                            to{' '}
                            <strong className="text-slate-900">{endDate}</strong>
                          </>
                        ) : null}
                      </>
                    ) : null}{' '}
                    at Computer Training Land and achieved{' '}
                    <strong className="text-emerald-700">
                      {grade ? `Grade "${grade}"` : 'Satisfactory Performance'}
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
        </div>
      )}
    </div>
  );
}
