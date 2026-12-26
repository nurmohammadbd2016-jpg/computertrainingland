import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  CreditCard,
  ImageDown,
  LayoutGrid,
  Loader2,
  Printer,
  Search,
  User,
} from 'lucide-react';
import type { TeacherRecord } from '../types';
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
import { ExportJpgButton, ExportPdfButton } from './ReceiptChrome';
import { EmptyState, inputClass } from './ui';

export function encodeTeacherQrPayload(teacher: TeacherRecord): string {
  return JSON.stringify({
    app: 'CTL',
    role: 'Teacher',
    id: String(teacher['Teacher ID'] || '').trim(),
    name: String(teacher['Teacher Name'] || '').trim(),
    row: teacher.rowIndex,
  });
}

function safeFilePart(s: string): string {
  return (
    String(s || 'teacher')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'teacher'
  );
}

export function TeacherIdFrontCard({
  teacher,
  qrUrl,
  showMiniQr = false,
  validUntil,
}: {
  teacher: TeacherRecord;
  qrUrl?: string;
  showMiniQr?: boolean;
  validUntil?: string;
}) {
  const batchRange = formatBatchTimeRange(
    teacher['Batch Start Time'],
    teacher['Batch End Time']
  );
  const teacherId = teacher['Teacher ID'] || `TCH-${teacher.rowIndex}`;
  const issueDate = teacher['Joining Date'] || teacher['Starting Date'] || todayISO();
  const endDate = validUntil || teacher['Ending Date'] || '';

  return (
    <article className="relative w-[330px] h-[490px] shrink-0 rounded-2xl border-2 border-teal-700/85 bg-white text-slate-900 overflow-hidden shadow-sm flex flex-col justify-between break-inside-avoid">
      {/* Subtle watermark */}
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
      <div className="relative z-10 bg-gradient-to-r from-[#0E7490] to-[#0F766E] text-white px-4 pt-3.5 pb-6 text-center">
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
            <p className="text-[10px] font-semibold text-teal-100 tracking-[0.16em] uppercase">
              Teacher / Faculty ID
            </p>
          </div>
        </div>
      </div>

      {/* Teacher photo */}
      <div className="relative z-10 -mt-4 mx-auto flex flex-col items-center">
        <div className="w-24 h-28 rounded-xl border-4 border-white shadow-md overflow-hidden bg-slate-100 flex items-center justify-center">
          {teacher['Teacher Photo'] ? (
            <img
              src={String(teacher['Teacher Photo'])}
              alt={teacher['Teacher Name']}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="w-10 h-10 text-slate-400" />
          )}
        </div>
      </div>

      {/* Details */}
      <div className="relative z-10 px-4 pt-2 pb-2 flex-1 min-h-0 flex flex-col items-center text-center">
        <h4 className="text-[15px] font-extrabold text-slate-900 leading-tight line-clamp-2 max-w-full">
          {teacher['Teacher Name'] || 'Teacher Name'}
        </h4>
        <span className="mt-1 inline-block px-2.5 py-0.5 rounded bg-teal-50 border border-teal-200 font-mono text-[11px] font-bold text-teal-800">
          ID: {teacherId}
        </span>
        <p className="mt-1 text-xs font-semibold text-blue-700 leading-tight line-clamp-1 max-w-full">
          {teacher['Assigned Course'] || 'Faculty Instructor'}
        </p>

        <div className="mt-2 w-full rounded-xl bg-slate-50/90 border border-slate-200/80 px-3 py-2 text-[11px] text-left space-y-1">
          {teacher.Phone && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-medium">Mobile:</span>
              <span className="font-mono font-semibold text-slate-800">
                {teacher.Phone}
              </span>
            </div>
          )}
          {(batchRange || teacher['Room / Lab']) && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-medium shrink-0">Shift:</span>
              <span className="font-medium text-slate-800 text-right truncate">
                {batchRange || '—'}
                {teacher['Room / Lab'] ? ` (${teacher['Room / Lab']})` : ''}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-slate-500 font-medium">Joined:</span>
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

        <div className="mt-auto pt-3 w-full flex items-end justify-between gap-3">
          {showMiniQr ? (
            <div className="flex flex-col items-center shrink-0">
              {qrUrl ? (
                <img
                  src={qrUrl}
                  alt={`QR for ${teacher['Teacher Name']}`}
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
              <p className="font-semibold text-slate-700">Official Faculty</p>
              <p>Keep visible daily</p>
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

      <div className="relative z-10 bg-slate-900 text-white text-center py-1.5 px-3 text-[9px] tracking-wide">
        Computer Training Land · Dinajpur
      </div>
    </article>
  );
}

export function TeacherIdBackCard({
  teacher,
  qrUrl,
}: {
  teacher: TeacherRecord;
  qrUrl?: string;
}) {
  const teacherId = teacher['Teacher ID'] || `TCH-${teacher.rowIndex}`;

  return (
    <article className="relative w-[330px] h-[490px] shrink-0 rounded-2xl border-2 border-slate-700 bg-white text-slate-900 overflow-hidden shadow-sm flex flex-col justify-between break-inside-avoid">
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

      <div className="relative z-10 bg-slate-900 text-white px-4 py-3 text-center">
        <p className="font-display text-xs font-bold uppercase tracking-[0.12em]">
          Teacher Attendance QR
        </p>
        <p className="text-[10px] text-white/75 mt-0.5">
          Scan at office desk to log daily check-in
        </p>
      </div>

      <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-5 py-3 text-center">
        <div className="p-2.5 rounded-2xl border-2 border-teal-200 bg-white shadow-sm">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt={`Daily Attendance QR for ${teacher['Teacher Name']}`}
              className="w-44 h-44 object-contain"
            />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            </div>
          )}
        </div>

        <p className="mt-3 text-sm font-bold text-slate-900">
          {teacher['Teacher Name'] || 'Teacher Name'}
        </p>
        <p className="font-mono text-xs font-semibold text-teal-700">
          {teacherId}
        </p>
        {teacher['Assigned Course'] && (
          <p className="mt-0.5 text-[11px] text-slate-600">
            {teacher['Assigned Course']}
          </p>
        )}

        <div className="mt-4 w-full border-t border-slate-200 pt-3 space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            If found, please return to:
          </p>
          <p className="text-[11px] font-semibold text-slate-800 leading-relaxed">
            {RECEIPT_ADDRESS_BN}
          </p>
          <p className="text-[11px] font-semibold text-teal-700 leading-relaxed">
            {RECEIPT_CONTACT_BN}
          </p>
        </div>
      </div>

      <div className="relative z-10 bg-[#0E7490] text-white text-center py-2 px-3 text-[9px] font-medium">
        All Rights Reserved By Nur Mohammad · Computer Training Land
      </div>
    </article>
  );
}

export function TeacherIdCardPanel({
  teachers,
  initialTeacherRow,
}: {
  teachers: TeacherRecord[];
  initialTeacherRow?: number | null;
}) {
  const [mode, setMode] = useState<'single' | 'grid'>('single');
  const [search, setSearch] = useState('');
  const [selectedRow, setSelectedRow] = useState<number>(
    () => initialTeacherRow || teachers[0]?.rowIndex || 0
  );
  const [validUntil, setValidUntil] = useState('');
  const [qrMap, setQrMap] = useState<Record<number, string>>({});
  const [generating, setGenerating] = useState(false);
  const [exportingRow, setExportingRow] = useState<number | null>(null);

  const pairRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    if (initialTeacherRow) {
      setSelectedRow(initialTeacherRow);
      setMode('single');
    } else if (!teachers.some((t) => t.rowIndex === selectedRow) && teachers[0]) {
      setSelectedRow(teachers[0].rowIndex);
    }
  }, [initialTeacherRow, teachers, selectedRow]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (!q) return true;
      return (
        String(t['Teacher Name'] || '').toLowerCase().includes(q) ||
        String(t['Teacher ID'] || '').toLowerCase().includes(q) ||
        String(t.Phone || '').toLowerCase().includes(q) ||
        String(t['Assigned Course'] || '').toLowerCase().includes(q)
      );
    });
  }, [teachers, search]);

  const selectedTeacher =
    teachers.find((t) => t.rowIndex === selectedRow) || filtered[0] || teachers[0] || null;

  useEffect(() => {
    let active = true;
    const targets = mode === 'single' && selectedTeacher ? [selectedTeacher] : filtered;
    const missing = targets.filter((t) => !qrMap[t.rowIndex]);
    if (missing.length === 0) return;

    setGenerating(true);
    Promise.all(
      missing.map(async (t) => {
        const dataUrl = await QRCode.toDataURL(encodeTeacherQrPayload(t), {
          width: 320,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#0f172a', light: '#ffffff' },
        });
        return [t.rowIndex, dataUrl] as const;
      })
    )
      .then((entries) => {
        if (!active) return;
        setQrMap((prev) => {
          const next = { ...prev };
          entries.forEach(([row, url]) => {
            next[row] = url;
          });
          return next;
        });
      })
      .finally(() => {
        if (active) setGenerating(false);
      });

    return () => {
      active = false;
    };
  }, [mode, selectedTeacher, filtered, qrMap]);

  if (teachers.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <EmptyState
          title="No teachers registered yet"
          description="Add teachers in the Teachers tab to generate official dual-sided Faculty ID cards with attendance QR codes."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 no-print">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
              mode === 'single'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Single Card
          </button>
          <button
            type="button"
            onClick={() => setMode('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
              mode === 'grid'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            All Teachers Grid ({filtered.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'single' ? (
            <>
              <select
                value={selectedTeacher?.rowIndex || ''}
                onChange={(e) => setSelectedRow(Number(e.target.value))}
                className={`${inputClass} py-1.5 text-xs min-w-[200px]`}
              >
                {teachers.map((t) => (
                  <option key={t.rowIndex} value={t.rowIndex}>
                    {t['Teacher Name']} ({t['Teacher ID'] || `TCH-${t.rowIndex}`})
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                title="Valid Till Date (optional)"
                className={`${inputClass} py-1.5 text-xs w-auto`}
              />
            </>
          ) : (
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search teacher…"
                className={`${inputClass} pl-8 py-1.5 text-xs`}
              />
            </div>
          )}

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

      {mode === 'single' && selectedTeacher && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2 no-print">
            <ExportJpgButton
              targetRef={frontRef}
              filename={`Teacher-ID-Front-${safeFilePart(selectedTeacher['Teacher Name'])}.jpg`}
              label="Export Front JPG"
            />
            <ExportJpgButton
              targetRef={backRef}
              filename={`Teacher-ID-Back-${safeFilePart(selectedTeacher['Teacher Name'])}.jpg`}
              label="Export Back JPG"
            />
            <ExportJpgButton
              targetRef={pairRef}
              filename={`Teacher-ID-Both-${safeFilePart(selectedTeacher['Teacher Name'])}.jpg`}
              label="Export Both JPG"
            />
            <ExportPdfButton
              targetRef={pairRef}
              filename={`Teacher-ID-${safeFilePart(selectedTeacher['Teacher Name'])}.pdf`}
              label="Export PDF"
              orientation="landscape"
              fitSinglePage
            />
          </div>

          <div className="overflow-x-auto pb-2">
            <div
              ref={pairRef}
              className="print-sheet mx-auto w-fit flex flex-col sm:flex-row items-center justify-center gap-6 bg-slate-50 dark:bg-slate-900/40 p-6 rounded-2xl border border-slate-200 dark:border-slate-800"
            >
              <div ref={frontRef} className="shrink-0">
                <TeacherIdFrontCard
                  teacher={selectedTeacher}
                  qrUrl={qrMap[selectedTeacher.rowIndex]}
                  validUntil={validUntil}
                />
              </div>
              <div ref={backRef} className="shrink-0">
                <TeacherIdBackCard
                  teacher={selectedTeacher}
                  qrUrl={qrMap[selectedTeacher.rowIndex]}
                />
              </div>
            </div>
          </div>
          {generating && (
            <p className="text-center text-xs text-slate-500">
              Generating attendance QR code…
            </p>
          )}
        </div>
      )}

      {mode === 'grid' && (
        <div className="space-y-3">
          <div className="flex justify-end no-print">
            <ExportPdfButton
              targetRef={gridRef}
              filename="All-Teacher-ID-Cards.pdf"
              label="Export Grid PDF"
              orientation="landscape"
            />
          </div>
          <div
            ref={gridRef}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 justify-items-center bg-slate-50 dark:bg-slate-900/40 p-6 rounded-2xl border border-slate-200 dark:border-slate-800"
          >
            {filtered.map((t) => (
              <div key={t.rowIndex} className="flex flex-col items-center gap-2">
                <div
                  ref={(el) => {
                    cardRefs.current[t.rowIndex] = el;
                  }}
                >
                  <TeacherIdFrontCard
                    teacher={t}
                    qrUrl={qrMap[t.rowIndex]}
                    showMiniQr
                    validUntil={validUntil}
                  />
                </div>
                <button
                  type="button"
                  disabled={exportingRow === t.rowIndex}
                  onClick={async () => {
                    const el = cardRefs.current[t.rowIndex];
                    if (!el) return;
                    setExportingRow(t.rowIndex);
                    try {
                      await exportElementToJpg(
                        el,
                        `Teacher-ID-${safeFilePart(t['Teacher Name'])}.jpg`
                      );
                    } finally {
                      setExportingRow(null);
                    }
                  }}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  {exportingRow === t.rowIndex ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <ImageDown className="w-3 h-3" />
                  )}
                  Export JPG
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
