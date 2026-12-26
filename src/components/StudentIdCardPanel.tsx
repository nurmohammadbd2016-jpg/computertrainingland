import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  CreditCard,
  ImageDown,
  LayoutGrid,
  Loader2,
  Printer,
  QrCode,
  Search,
  User,
} from 'lucide-react';
import type { StudentRecord } from '../types';
import {
  formatBatchTimeRange,
  formatReadableDate,
  todayISO,
} from '../utils/format';
import {
  AUTHORIZED_SIGNATURE_URL,
  BRAND_LOGO_URL,
  RECEIPT_ADDRESS_BN,
  RECEIPT_CONTACT_BN,
  RECEIPT_WATERMARK_LOGO_URL,
} from '../utils/image';
import { exportElementToJpg } from '../utils/pdf';
import { encodeStudentQrPayload } from './AttendanceQrPanels';
import { ExportJpgButton, ExportPdfButton, ReceiptFooterAddress } from './ReceiptChrome';
import { EmptyState, inputClass } from './ui';

function safeFilePart(s: string): string {
  return String(s || 'student')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'student';
}

export function StudentIdFrontCard({
  student,
  qrUrl,
  showMiniQr = false,
  validUntil,
}: {
  student: StudentRecord;
  qrUrl?: string;
  showMiniQr?: boolean;
  validUntil: string;
}) {
  const batchRange = formatBatchTimeRange(
    student['Batch Start Time'],
    student['Batch End Time']
  );
  const studentId = student['Student ID'] || `ROW-${student.rowIndex}`;
  const issueDate = student['Course Starting Date'] || student.Date || todayISO();
  const endDate = validUntil || student['Course Ending Date'] || '';

  return (
    <article className="relative w-[330px] h-[490px] shrink-0 rounded-2xl border-2 border-blue-600/80 bg-white text-slate-900 overflow-hidden shadow-sm flex flex-col justify-between break-inside-avoid">
      {/* Subtle watermark logo in center */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
      >
        <img
          src={RECEIPT_WATERMARK_LOGO_URL}
          alt=""
          className="w-44 h-44 object-contain opacity-[0.06] mix-blend-multiply"
        />
      </div>

      {/* Header */}
      <div className="relative z-10 bg-[#2186F5] text-white px-4 pt-3.5 pb-6 text-center">
        <div className="flex items-center justify-center gap-2">
          <img
            src={BRAND_LOGO_URL}
            alt="Computer Training Land"
            className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain shrink-0 shadow-sm"
          />
          <div className="text-left min-w-0">
            <h3 className="font-display text-sm font-extrabold leading-tight tracking-tight uppercase truncate">
              Computer Training Land
            </h3>
            <p className="text-[10px] font-medium text-white/90 tracking-[0.14em] uppercase">
              Student ID Card
            </p>
          </div>
        </div>
      </div>

      {/* Curved accent */}
      <div className="relative z-10 -mt-4 mx-auto flex flex-col items-center">
        <div className="w-24 h-28 rounded-xl border-4 border-white shadow-md overflow-hidden bg-slate-100 flex items-center justify-center">
          {student['Student Photo'] ? (
            <img
              src={String(student['Student Photo'])}
              alt={student['Student Name']}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="w-10 h-10 text-slate-400" />
          )}
        </div>
      </div>

      {/* Student Details */}
      <div className="relative z-10 px-4 pt-2 pb-2 flex-1 min-h-0 flex flex-col items-center text-center">
        <h4 className="text-[15px] font-extrabold text-slate-900 leading-tight line-clamp-2 max-w-full">
          {student['Student Name'] || 'Student Name'}
        </h4>
        <span className="mt-1 inline-block px-2.5 py-0.5 rounded bg-blue-50 border border-blue-200 font-mono text-[11px] font-bold text-blue-700">
          ID: {studentId}
        </span>

        {student['Course Category'] && (
          <p className="mt-1 text-xs font-semibold text-emerald-700 leading-tight line-clamp-1 max-w-full">
            {student['Course Category']}
          </p>
        )}

        <div className="mt-2 w-full rounded-xl bg-slate-50/90 border border-slate-200/80 px-3 py-2 text-[11px] text-left space-y-1">
          {student['Mobile Number'] && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-medium">Mobile:</span>
              <span className="font-mono font-semibold text-slate-800">
                {student['Mobile Number']}
              </span>
            </div>
          )}
          {(batchRange || student['Batch Days']) && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-medium shrink-0">Batch:</span>
              <span className="font-medium text-slate-800 text-right truncate">
                {batchRange || '—'}
                {student['Batch Days'] ? ` (${student['Batch Days']})` : ''}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-slate-500 font-medium">Issued:</span>
            <span className="font-mono text-slate-700">
              {formatReadableDate(issueDate)}
            </span>
          </div>
          {endDate && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-medium">Valid Till:</span>
              <span className="font-mono text-slate-700">
                {formatReadableDate(endDate)}
              </span>
            </div>
          )}
        </div>

        {/* Bottom signature + optional mini QR */}
        <div className="mt-auto pt-3 w-full flex items-end justify-between gap-3">
          {showMiniQr ? (
            <div className="flex flex-col items-center shrink-0">
              {qrUrl ? (
                <img
                  src={qrUrl}
                  alt={`QR for ${student['Student Name']}`}
                  className="w-16 h-16 rounded-md border border-slate-200 p-0.5 bg-white"
                />
              ) : (
                <div className="w-16 h-16 rounded-md border border-dashed border-slate-300 flex items-center justify-center">
                  <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                </div>
              )}
              <span className="mt-0.5 text-[9px] font-semibold text-slate-500 uppercase tracking-wide">
                Scan QR
              </span>
            </div>
          ) : (
            <div className="text-left text-[9px] text-slate-500 leading-tight">
              <p className="font-semibold text-slate-700">Authorized Card</p>
              <p>Keep with you daily</p>
            </div>
          )}

          <div className="flex flex-col items-center text-center min-w-[120px] ml-auto">
            <img
              src={AUTHORIZED_SIGNATURE_URL}
              alt="Authorized Signature"
              className="h-10 w-auto max-w-[120px] object-contain mix-blend-multiply select-none pointer-events-none"
            />
            <div className="w-full border-t border-slate-400 pt-0.5 text-[9px] font-semibold text-slate-600 uppercase tracking-wide">
              Authorized Signature
            </div>
          </div>
        </div>
      </div>

      {/* Bottom brand bar */}
      <div className="relative z-10 bg-slate-900 text-white text-center py-1.5 px-3 text-[9px] tracking-wide">
        Computer Training Land · Dinajpur
      </div>
    </article>
  );
}

export function StudentIdBackCard({
  student,
  qrUrl,
}: {
  student: StudentRecord;
  qrUrl?: string;
}) {
  const studentId = student['Student ID'] || `ROW-${student.rowIndex}`;

  return (
    <article className="relative w-[330px] h-[490px] shrink-0 rounded-2xl border-2 border-slate-700 bg-white text-slate-900 overflow-hidden shadow-sm flex flex-col justify-between break-inside-avoid">
      {/* Subtle watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
      >
        <img
          src={RECEIPT_WATERMARK_LOGO_URL}
          alt=""
          className="w-44 h-44 object-contain opacity-[0.05] mix-blend-multiply"
        />
      </div>

      {/* Top accent strip */}
      <div className="relative z-10 bg-slate-900 text-white px-4 py-3 text-center">
        <p className="font-display text-xs font-bold uppercase tracking-[0.12em]">
          Daily Attendance QR
        </p>
        <p className="text-[10px] text-white/75 mt-0.5">
          Scan at entrance to mark attendance
        </p>
      </div>

      {/* QR centerpiece */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-5 py-3 text-center">
        <div className="p-2.5 rounded-2xl border-2 border-blue-200 bg-white shadow-sm">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt={`Daily Attendance QR for ${student['Student Name']}`}
              className="w-44 h-44 object-contain"
            />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            </div>
          )}
        </div>

        <p className="mt-3 text-sm font-bold text-slate-900">
          {student['Student Name'] || 'Student Name'}
        </p>
        <p className="font-mono text-xs font-semibold text-blue-700">
          {studentId}
        </p>
        {student['Course Category'] && (
          <p className="mt-0.5 text-[11px] text-slate-600">
            {student['Course Category']}
          </p>
        )}

        <div className="mt-4 w-full border-t border-slate-200 pt-3 space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            If found, please return to:
          </p>
          <p className="text-[11px] font-semibold text-slate-800 leading-relaxed">
            {RECEIPT_ADDRESS_BN}
          </p>
          <p className="text-[11px] font-semibold text-blue-700 leading-relaxed">
            {RECEIPT_CONTACT_BN}
          </p>
        </div>
      </div>

      {/* Bottom blue strip */}
      <div className="relative z-10 bg-[#2186F5] text-white text-center py-2 px-3 text-[9px] font-medium">
        All Rights Reserved By Nur Mohammad · Computer Training Land
      </div>
    </article>
  );
}

export function StudentIdCardPanel({
  students,
  initialStudentRow,
}: {
  students: StudentRecord[];
  initialStudentRow?: number | null;
}) {
  const [mode, setMode] = useState<'single' | 'grid'>('single');
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [selectedRow, setSelectedRow] = useState<number>(
    () => initialStudentRow || students[0]?.rowIndex || 0
  );
  const [validUntil, setValidUntil] = useState('');
  const [qrMap, setQrMap] = useState<Record<number, string>>({});
  const [generating, setGenerating] = useState(false);
  const [exportingRow, setExportingRow] = useState<number | null>(null);

  const pairSheetRef = useRef<HTMLDivElement>(null);
  const frontCardRef = useRef<HTMLDivElement>(null);
  const backCardRef = useRef<HTMLDivElement>(null);
  const gridSheetRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    if (initialStudentRow) {
      setSelectedRow(initialStudentRow);
      setMode('single');
    } else if (!students.some((s) => s.rowIndex === selectedRow) && students[0]) {
      setSelectedRow(students[0].rowIndex);
    }
  }, [initialStudentRow, students, selectedRow]);

  const courseOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s['Course Category']) set.add(String(s['Course Category']));
    });
    return Array.from(set).sort();
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (courseFilter !== 'ALL' && s['Course Category'] !== courseFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(s['Student Name'] || '').toLowerCase().includes(q) ||
        String(s['Student ID'] || '').toLowerCase().includes(q) ||
        String(s['Mobile Number'] || '').toLowerCase().includes(q) ||
        String(s['Course Category'] || '').toLowerCase().includes(q)
      );
    });
  }, [students, courseFilter, search]);

  const activeStudent = useMemo(
    () =>
      students.find((s) => s.rowIndex === selectedRow) ||
      filtered[0] ||
      students[0] ||
      null,
    [students, filtered, selectedRow]
  );

  // Sync validity default when active student changes
  useEffect(() => {
    if (activeStudent) {
      setValidUntil(String(activeStudent['Course Ending Date'] || ''));
    }
  }, [activeStudent?.rowIndex]);

  // Generate QR codes for active student (single mode) or all filtered (grid mode)
  const targetList = useMemo(() => {
    if (mode === 'single') {
      return activeStudent ? [activeStudent] : [];
    }
    return filtered;
  }, [mode, activeStudent, filtered]);

  useEffect(() => {
    let cancelled = false;
    async function buildQrs() {
      if (targetList.length === 0) return;
      setGenerating(true);
      const next: Record<number, string> = {};
      await Promise.all(
        targetList.map(async (st) => {
          try {
            next[st.rowIndex] = await QRCode.toDataURL(
              encodeStudentQrPayload(st),
              {
                width: 320,
                margin: 1,
                errorCorrectionLevel: 'M',
                color: { dark: '#0f172a', light: '#ffffff' },
              }
            );
          } catch {
            // ignore
          }
        })
      );
      if (!cancelled) {
        setQrMap((prev) => ({ ...prev, ...next }));
        setGenerating(false);
      }
    }
    void buildQrs();
    return () => {
      cancelled = true;
    };
  }, [targetList]);

  async function handleExportSingleGridCard(st: StudentRecord) {
    const el = cardRefs.current[st.rowIndex];
    if (!el) return;
    setExportingRow(st.rowIndex);
    try {
      const name = `${st['Student ID'] || 'STU'}-${st['Student Name'] || 'student'}`;
      await exportElementToJpg(el, `ID-Card-${safeFilePart(name)}.jpg`, {
        pixelRatio: 3,
        quality: 0.95,
      });
    } finally {
      setExportingRow(null);
    }
  }

  if (students.length === 0) {
    return (
      <EmptyState
        title="No students available for ID cards"
        description="Register students in Student Management first to generate Student ID Cards with Daily Attendance QR."
      />
    );
  }

  const activeNameSlug = activeStudent
    ? safeFilePart(
        `${activeStudent['Student ID'] || 'STU'}-${activeStudent['Student Name'] || 'student'}`
      )
    : 'student';

  return (
    <div className="space-y-4">
      {/* Controls */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'single'
                  ? 'bg-white dark:bg-slate-900 text-[#2186F5] dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              Single Card (Front &amp; Back)
            </button>
            <button
              type="button"
              onClick={() => setMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'grid'
                  ? 'bg-white dark:bg-slate-900 text-[#2186F5] dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              All Cards Grid ({filtered.length})
            </button>
          </div>

          {mode === 'single' && activeStudent ? (
            <div className="flex flex-wrap items-center gap-2">
              <ExportJpgButton
                targetRef={pairSheetRef}
                filename={`CTL-ID-Card-${activeNameSlug}.jpg`}
                label="Export Card as JPG"
                disabled={generating}
              />
              <ExportPdfButton
                targetRef={pairSheetRef}
                filename={`CTL-ID-Card-${activeNameSlug}.pdf`}
                label="Export as PDF"
                orientation="landscape"
                fitSinglePage
                disabled={generating}
              />
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Card
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <ExportJpgButton
                targetRef={gridSheetRef}
                filename="CTL-All-Student-ID-Cards.jpg"
                label="Export All JPG"
                pixelRatio={2}
                disabled={filtered.length === 0 || generating}
              />
              <ExportPdfButton
                targetRef={gridSheetRef}
                filename="CTL-All-Student-ID-Cards.pdf"
                label="Export All PDF"
                orientation="portrait"
                disabled={filtered.length === 0 || generating}
              />
              <button
                type="button"
                disabled={filtered.length === 0}
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Print All ({filtered.length})
              </button>
            </div>
          )}
        </div>

        {/* Selector / Filter row */}
        {mode === 'single' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Select Student
              </label>
              <select
                value={activeStudent?.rowIndex || ''}
                onChange={(e) => setSelectedRow(Number(e.target.value))}
                className={`${inputClass} py-2 text-xs`}
              >
                {students.map((st) => (
                  <option key={st.rowIndex} value={st.rowIndex}>
                    {st['Student ID'] ? `[${st['Student ID']}] ` : ''}
                    {st['Student Name']}
                    {st['Course Category'] ? ` — ${st['Course Category']}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Valid Till Date (Optional)
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className={`${inputClass} py-2 text-xs`}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student name, ID, mobile…"
                className={`${inputClass} pl-8 py-1.5 text-xs`}
              />
            </div>
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
            >
              <option value="ALL">All Courses</option>
              {courseOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}

        {mode === 'single' && activeStudent && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-[#2186F5]" />
              QR code is directly synced with <strong>Daily Attendance → QR Check-In Scanner</strong>.
            </span>
            <div className="flex items-center gap-2">
              <ExportJpgButton
                targetRef={frontCardRef}
                filename={`CTL-ID-Front-${activeNameSlug}.jpg`}
                label="Front JPG"
                disabled={generating}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              />
              <ExportJpgButton
                targetRef={backCardRef}
                filename={`CTL-ID-Back-QR-${activeNameSlug}.jpg`}
                label="Back QR JPG"
                disabled={generating}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              />
            </div>
          </div>
        )}
      </section>

      {/* Single Card Studio */}
      {mode === 'single' && activeStudent && (
        <div
          ref={pairSheetRef}
          className="print-sheet rounded-2xl bg-white text-slate-900 border border-slate-200 p-6 sm:p-8 flex flex-col items-center"
        >
          <div className="flex flex-wrap items-stretch justify-center gap-6 w-full">
            <div ref={frontCardRef} className="flex justify-center">
              <StudentIdFrontCard
                student={activeStudent}
                qrUrl={qrMap[activeStudent.rowIndex]}
                validUntil={validUntil}
              />
            </div>
            <div ref={backCardRef} className="flex justify-center">
              <StudentIdBackCard
                student={activeStudent}
                qrUrl={qrMap[activeStudent.rowIndex]}
              />
            </div>
          </div>
          <p className="mt-5 text-[10px] text-slate-400 text-center no-pdf">
            Cut along the card borders and fold or laminate front &amp; back together.
          </p>
        </div>
      )}

      {/* All Cards Grid */}
      {mode === 'grid' && (
        filtered.length === 0 ? (
          <EmptyState
            title="No matching students"
            description="Try changing your search text or course filter."
          />
        ) : (
          <div
            ref={gridSheetRef}
            className="print-sheet rounded-2xl bg-white text-slate-900 border border-slate-200 p-5 space-y-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 justify-items-center">
              {filtered.map((st) => (
                <div
                  key={st.rowIndex}
                  className="flex flex-col items-center gap-2 break-inside-avoid w-full"
                >
                  <div
                    ref={(el) => {
                      cardRefs.current[st.rowIndex] = el;
                    }}
                    className="w-full flex justify-center p-1 bg-white rounded-2xl"
                  >
                    <StudentIdFrontCard
                      student={st}
                      qrUrl={qrMap[st.rowIndex]}
                      showMiniQr
                      validUntil={String(st['Course Ending Date'] || '')}
                    />
                  </div>
                  <div className="no-print no-pdf flex items-center gap-2">
                    <button
                      type="button"
                      disabled={exportingRow === st.rowIndex || !qrMap[st.rowIndex]}
                      onClick={() => void handleExportSingleGridCard(st)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 text-[11px] font-semibold disabled:opacity-50"
                    >
                      {exportingRow === st.rowIndex ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <ImageDown className="w-3 h-3" />
                      )}
                      Export Card JPG
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRow(st.rowIndex);
                        setMode('single');
                      }}
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Front &amp; Back
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <ReceiptFooterAddress showCopyright={false} />
          </div>
        )
      )}
    </div>
  );
}
