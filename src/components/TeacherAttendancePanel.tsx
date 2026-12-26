import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  ImageUp,
  Keyboard,
  Loader2,
  QrCode,
  Save,
  Search,
  User,
} from 'lucide-react';
import type { TeacherAttendanceRecord, TeacherRecord } from '../types';
import {
  csvEscape,
  downloadTextFile,
  formatBatchTimeRange,
  formatReadableDate,
  normalizeDateISO,
  normalizeTimeHHMM,
  todayISO,
} from '../utils/format';
import { EmptyState, inputClass } from './ui';

type AttStatus = 'Present' | 'Absent' | 'Late';
type ScanMode = 'Auto' | 'Present' | 'Late';

interface ScanEntry {
  id: string;
  time: string;
  teacherName: string;
  teacherId: string;
  status: AttStatus;
  kind: 'success' | 'warning' | 'error';
  message: string;
}

function findTeacherFromQrText(
  rawText: string,
  teachers: TeacherRecord[]
): TeacherRecord | null {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return null;

  if (cleaned.startsWith('{')) {
    try {
      const parsed = JSON.parse(cleaned) as {
        role?: string;
        id?: string;
        name?: string;
        row?: number;
      };
      if (parsed.row) {
        const byRow = teachers.find((t) => t.rowIndex === Number(parsed.row));
        if (byRow) return byRow;
      }
      if (parsed.id) {
        const idL = String(parsed.id).trim().toLowerCase();
        const byId = teachers.find(
          (t) => String(t['Teacher ID'] || '').trim().toLowerCase() === idL
        );
        if (byId) return byId;
      }
      if (parsed.name) {
        const nmL = String(parsed.name).trim().toLowerCase();
        const byName = teachers.find(
          (t) => String(t['Teacher Name'] || '').trim().toLowerCase() === nmL
        );
        if (byName) return byName;
      }
    } catch {
      // fall through
    }
  }

  const target = cleaned.toLowerCase();
  const targetDigits = target.replace(/\D/g, '');
  return (
    teachers.find(
      (t) => String(t['Teacher ID'] || '').trim().toLowerCase() === target
    ) ||
    teachers.find(
      (t) =>
        targetDigits.length >= 7 &&
        String(t.Phone || '').replace(/\D/g, '').slice(-11) ===
          targetDigits.slice(-11)
    ) ||
    teachers.find(
      (t) => String(t['Teacher Name'] || '').trim().toLowerCase() === target
    ) ||
    null
  );
}

function resolveTeacherStatus(
  teacher: TeacherRecord,
  mode: ScanMode,
  graceMinutes: number
): { status: AttStatus; timeLabel: string; note: string } {
  const now = new Date();
  const timeLabel = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (mode === 'Present') {
    return { status: 'Present', timeLabel, note: `QR Check-In at ${timeLabel}` };
  }
  if (mode === 'Late') {
    return { status: 'Late', timeLabel, note: `QR Check-In (Late) at ${timeLabel}` };
  }
  const shiftStart = normalizeTimeHHMM(teacher['Batch Start Time']);
  if (shiftStart) {
    const [h, m] = shiftStart.split(':').map(Number);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    if (nowMin > h * 60 + m + graceMinutes) {
      return {
        status: 'Late',
        timeLabel,
        note: `QR Check-In at ${timeLabel} (Shift ${shiftStart})`,
      };
    }
  }
  return { status: 'Present', timeLabel, note: `QR Check-In at ${timeLabel}` };
}

function beep(kind: 'ok' | 'late' | 'err') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = kind === 'ok' ? 880 : kind === 'late' ? 500 : 220;
    gain.gain.value = 0.06;
    osc.start();
    osc.stop(ctx.currentTime + 0.16);
  } catch {
    // ignore
  }
}

export function TeacherAttendancePanel({
  teachers,
  attendance,
  readOnly = false,
  onSaveTeacherAttendance,
}: {
  teachers: TeacherRecord[];
  attendance: TeacherAttendanceRecord[];
  readOnly?: boolean;
  onSaveTeacherAttendance?: (records: Array<Record<string, unknown>>) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<'qr' | 'sheet' | 'history'>('qr');
  const [date, setDate] = useState(todayISO());
  const [scanMode, setScanMode] = useState<ScanMode>('Auto');
  const [graceMin, setGraceMin] = useState(15);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [scanLog, setScanLog] = useState<ScanEntry[]>([]);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [marks, setMarks] = useState<Record<number, { status: AttStatus; note: string }>>({});

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ text: string; time: number }>({ text: '', time: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const readerId = 'ctl-teacher-qr-reader';

  // Seed marks from existing attendance for selected date
  useEffect(() => {
    const next: Record<number, { status: AttStatus; note: string }> = {};
    teachers.forEach((t) => {
      const existing = attendance.find(
        (a) =>
          normalizeDateISO(a.Date) === date &&
          ((t['Teacher ID'] &&
            String(a['Teacher ID'] || '').trim().toLowerCase() ===
              String(t['Teacher ID']).trim().toLowerCase()) ||
            String(a['Teacher Name'] || '').trim().toLowerCase() ===
              String(t['Teacher Name'] || '').trim().toLowerCase())
      );
      if (existing) {
        const st = String(existing.Status || 'Present');
        next[t.rowIndex] = {
          status: (st === 'Absent' || st === 'Late' ? st : 'Present') as AttStatus,
          note: String(existing.Note || ''),
        };
      }
    });
    setMarks(next);
  }, [date, teachers, attendance]);

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const processScan = useCallback(
    async (rawText: string) => {
      const now = Date.now();
      if (
        rawText === lastScanRef.current.text &&
        now - lastScanRef.current.time < 3000
      ) {
        return;
      }
      lastScanRef.current = { text: rawText, time: now };

      const matched = findTeacherFromQrText(rawText, teachers);
      const timeNow = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      if (!matched) {
        beep('err');
        setScanLog((prev) => [
          {
            id: `${now}`,
            time: timeNow,
            teacherName: 'Unknown QR',
            teacherId: rawText.slice(0, 24),
            status: 'Absent',
            kind: 'error',
            message: 'No matching teacher found for this QR code.',
          },
          ...prev.slice(0, 24),
        ]);
        return;
      }

      const { status, note } = resolveTeacherStatus(matched, scanMode, graceMin);
      setMarks((prev) => ({
        ...prev,
        [matched.rowIndex]: { status, note },
      }));

      if (onSaveTeacherAttendance && !readOnly) {
        try {
          await onSaveTeacherAttendance([
            {
              Date: date,
              'Teacher ID': matched['Teacher ID'] || '',
              'Teacher Name': matched['Teacher Name'],
              'Assigned Course': matched['Assigned Course'] || '',
              Status: status,
              Note: note,
            },
          ]);
          beep(status === 'Late' ? 'late' : 'ok');
          setScanLog((prev) => [
            {
              id: `${now}`,
              time: timeNow,
              teacherName: matched['Teacher Name'],
              teacherId: matched['Teacher ID'] || `TCH-${matched.rowIndex}`,
              status,
              kind: status === 'Late' ? 'warning' : 'success',
              message: `Marked ${status} & saved to Google Sheet.`,
            },
            ...prev.slice(0, 24),
          ]);
        } catch (err) {
          beep('err');
          setScanLog((prev) => [
            {
              id: `${now}`,
              time: timeNow,
              teacherName: matched['Teacher Name'],
              teacherId: matched['Teacher ID'] || `TCH-${matched.rowIndex}`,
              status,
              kind: 'error',
              message:
                err instanceof Error ? err.message : 'Failed to save attendance.',
            },
            ...prev.slice(0, 24),
          ]);
        }
      }
    },
    [teachers, scanMode, graceMin, onSaveTeacherAttendance, readOnly, date]
  );

  async function startCamera() {
    setCameraError('');
    await stopCamera();
    try {
      const scanner = new Html5Qrcode(readerId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          void processScan(decodedText);
        },
        () => {}
      );
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? err.message
          : 'Camera permission denied or no camera detected.'
      );
      setCameraActive(false);
    }
  }

  async function handleFileScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    try {
      const tempScanner = new Html5Qrcode(`${readerId}-file`);
      const text = await tempScanner.scanFile(file, true);
      tempScanner.clear();
      await processScan(text);
    } catch {
      setCameraError('Could not detect a valid QR code in that image.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSaveAll() {
    if (!onSaveTeacherAttendance || readOnly) return;
    const records = teachers
      .filter((t) => marks[t.rowIndex])
      .map((t) => ({
        Date: date,
        'Teacher ID': t['Teacher ID'] || '',
        'Teacher Name': t['Teacher Name'],
        'Assigned Course': t['Assigned Course'] || '',
        Status: marks[t.rowIndex].status,
        Note: marks[t.rowIndex].note,
      }));
    if (records.length === 0) return;
    setSaving(true);
    try {
      await onSaveTeacherAttendance(records);
    } finally {
      setSaving(false);
    }
  }

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...attendance]
      .filter((a) => {
        if (!q) return true;
        return (
          String(a['Teacher Name'] || '').toLowerCase().includes(q) ||
          String(a['Teacher ID'] || '').toLowerCase().includes(q) ||
          String(a.Date || '').toLowerCase().includes(q) ||
          String(a.Status || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        `${b.Date || ''} ${b.Timestamp || ''}`.localeCompare(
          `${a.Date || ''} ${a.Timestamp || ''}`
        )
      );
  }, [attendance, search]);

  const counts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    Object.values(marks).forEach((m) => {
      if (m.status === 'Present') present++;
      else if (m.status === 'Late') late++;
      else if (m.status === 'Absent') absent++;
    });
    return { present, late, absent };
  }, [marks]);

  if (teachers.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <EmptyState
          title="No teachers registered"
          description="Register teachers first to track QR check-ins and daily attendance."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {!readOnly && (
            <button
              type="button"
              onClick={() => setSubTab('qr')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                subTab === 'qr'
                  ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              QR Scanner
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void stopCamera();
              setSubTab('sheet');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
              subTab === 'sheet'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Daily Sheet
          </button>
          <button
            type="button"
            onClick={() => {
              void stopCamera();
              setSubTab('history');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
              subTab === 'history'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            History ({attendance.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${inputClass} py-1.5 text-xs w-auto`}
          />
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">
            P: {counts.present}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold">
            L: {counts.late}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-semibold">
            A: {counts.absent}
          </span>
        </div>
      </div>

      {/* QR SCANNER */}
      {subTab === 'qr' && !readOnly && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <QrCode className="w-4 h-4 text-teal-700" />
                Teacher QR Attendance Check-In
              </h3>
              <div className="flex items-center gap-1.5">
                {(['Auto', 'Present', 'Late'] as ScanMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setScanMode(m)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                      scanMode === m
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => (cameraActive ? void stopCamera() : void startCamera())}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white ${
                  cameraActive ? 'bg-red-600 hover:bg-red-700' : 'bg-[#0E7490] hover:bg-teal-800'
                }`}
              >
                {cameraActive ? (
                  <CameraOff className="w-3.5 h-3.5" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                {cameraActive ? 'Stop Camera' : 'Start QR Camera'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileScan}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ImageUp className="w-3.5 h-3.5" />
                Scan QR Image
              </button>
              {scanMode === 'Auto' && (
                <label className="text-[11px] text-slate-500 inline-flex items-center gap-1 ml-auto">
                  Grace:
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={graceMin}
                    onChange={(e) => setGraceMin(Number(e.target.value) || 0)}
                    className="w-12 rounded border border-slate-200 dark:border-slate-700 bg-transparent px-1.5 py-0.5 text-xs font-mono"
                  />
                  min
                </label>
              )}
            </div>

            <div
              id={readerId}
              className="w-full min-h-[220px] rounded-xl bg-slate-950/5 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-700 overflow-hidden flex items-center justify-center"
            />
            <div id={`${readerId}-file`} className="hidden" />

            {cameraError && (
              <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {cameraError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualInput.trim()) return;
                void processScan(manualInput.trim());
                setManualInput('');
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Keyboard className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Enter Teacher ID, phone, or scan barcode…"
                  className={`${inputClass} pl-8 py-2 text-xs`}
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
              >
                Check In
              </button>
            </form>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-bold">Live Teacher Scan Log ({date})</h3>
            {scanLog.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Scan a Teacher ID card QR code or enter a Teacher ID to mark attendance instantly.
              </p>
            ) : (
              <div className="space-y-2 max-h-[360px] overflow-y-auto">
                {scanLog.map((entry) => (
                  <div
                    key={entry.id}
                    className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                      entry.kind === 'success'
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
                        : entry.kind === 'warning'
                        ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900'
                        : 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-900'
                    }`}
                  >
                    {entry.kind === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          entry.kind === 'warning' ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {entry.teacherName}{' '}
                        <span className="font-mono text-[11px] font-normal text-slate-500">
                          ({entry.teacherId})
                        </span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">{entry.message}</p>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0">
                      {entry.time}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MANUAL DAILY SHEET */}
      {subTab === 'sheet' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4 border-b border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Teacher Daily Attendance Sheet · {formatReadableDate(date)}
            </p>
            {!readOnly && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<number, { status: AttStatus; note: string }> = {};
                    teachers.forEach((t) => {
                      next[t.rowIndex] = {
                        status: 'Present',
                        note: marks[t.rowIndex]?.note || '',
                      };
                    });
                    setMarks(next);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  disabled={saving || !onSaveTeacherAttendance}
                  onClick={() => void handleSaveAll()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0E7490] hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Save Attendance
                </button>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 px-4 font-medium">Teacher</th>
                  <th className="py-2.5 px-4 font-medium">Shift / Course</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {teachers.map((t) => {
                  const m = marks[t.rowIndex] || { status: 'Present' as AttStatus, note: '' };
                  const hasMark = !!marks[t.rowIndex];
                  const shift = formatBatchTimeRange(
                    t['Batch Start Time'],
                    t['Batch End Time']
                  );
                  return (
                    <tr key={t.rowIndex}>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          {t['Teacher Photo'] ? (
                            <img
                              src={t['Teacher Photo']}
                              alt={t['Teacher Name']}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center">
                              <User className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {t['Teacher Name']}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {t['Teacher ID'] || `TCH-${t.rowIndex}`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                        <p>{t['Assigned Course'] || '—'}</p>
                        {shift && <p className="text-[10px] font-mono text-slate-400">{shift}</p>}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="inline-flex gap-1">
                          {(['Present', 'Late', 'Absent'] as AttStatus[]).map((st) => {
                            const selected = hasMark && m.status === st;
                            const cls =
                              st === 'Present'
                                ? selected
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600'
                                : st === 'Late'
                                ? selected
                                  ? 'bg-amber-500 text-white border-amber-500'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600'
                                : selected
                                ? 'bg-red-600 text-white border-red-600'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600';
                            return (
                              <button
                                key={st}
                                type="button"
                                disabled={readOnly}
                                onClick={() =>
                                  setMarks((prev) => ({
                                    ...prev,
                                    [t.rowIndex]: { status: st, note: prev[t.rowIndex]?.note || '' },
                                  }))
                                }
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${cls}`}
                              >
                                {st}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <input
                          type="text"
                          disabled={readOnly}
                          value={m.note}
                          onChange={(e) =>
                            setMarks((prev) => ({
                              ...prev,
                              [t.rowIndex]: { status: m.status, note: e.target.value },
                            }))
                          }
                          placeholder="Optional note…"
                          className={`${inputClass} py-1 text-xs min-w-[160px]`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* HISTORY */}
      {subTab === 'history' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4 border-b border-slate-100 dark:border-slate-800">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search teacher or date…"
                className={`${inputClass} pl-8 py-1.5 text-xs`}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const headers = [
                  'Date',
                  'Teacher ID',
                  'Teacher Name',
                  'Assigned Course',
                  'Status',
                  'Note',
                ];
                const rows = filteredHistory.map((r) =>
                  headers.map((h) => (r as unknown as Record<string, unknown>)[h] ?? '')
                );
                const csv = [
                  headers.map(csvEscape).join(','),
                  ...rows.map((row) => row.map(csvEscape).join(',')),
                ].join('\n');
                downloadTextFile(`Teacher-Attendance-${todayISO()}.csv`, csv, 'text/csv');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
          {filteredHistory.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No teacher attendance records yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2.5 px-4 font-medium">Date</th>
                    <th className="py-2.5 px-4 font-medium">Teacher</th>
                    <th className="py-2.5 px-4 font-medium">Course</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredHistory.map((a) => (
                    <tr key={a.rowIndex}>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {formatReadableDate(a.Date)}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {a['Teacher Name']}
                        </span>{' '}
                        <span className="font-mono text-[10px] text-slate-400">
                          {a['Teacher ID']}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                        {a['Assigned Course'] || '—'}
                      </td>
                      <td className="py-2.5 px-4">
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
                      <td className="py-2.5 px-4 text-slate-500">{a.Note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
