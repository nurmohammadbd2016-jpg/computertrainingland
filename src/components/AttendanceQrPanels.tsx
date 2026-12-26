import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import QRCode from 'qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Download,
  ImageDown,
  ImageUp,
  Keyboard,
  Loader2,
  Printer,
  QrCode,
  Search,
  User,
  Volume2,
  VolumeX,
  AlertCircle,
} from 'lucide-react';
import type { StudentRecord } from '../types';
import { formatBatchTimeRange, normalizeTimeHHMM } from '../utils/format';
import { BRAND_LOGO_URL } from '../utils/image';
import { exportElementToJpg } from '../utils/pdf';
import { ExportJpgButton, ExportPdfButton, ReceiptFooterAddress } from './ReceiptChrome';
import { EmptyState, inputClass } from './ui';

export type AttStatus = 'Present' | 'Absent' | 'Late';
export type ScanMode = 'Auto' | 'Present' | 'Late';

export interface QrScanLogEntry {
  id: string;
  time: string;
  studentName: string;
  studentId: string;
  course: string;
  photo: string;
  status: AttStatus;
  saved: boolean;
  message: string;
  kind: 'success' | 'warning' | 'error';
}

export function encodeStudentQrPayload(student: StudentRecord): string {
  return JSON.stringify({
    app: 'CTL',
    id: String(student['Student ID'] || '').trim(),
    name: String(student['Student Name'] || '').trim(),
    row: student.rowIndex,
  });
}

export function findStudentFromQrText(
  rawText: string,
  students: StudentRecord[]
): StudentRecord | null {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return null;

  // Try structured JSON payload first
  if (cleaned.startsWith('{')) {
    try {
      const parsed = JSON.parse(cleaned) as {
        app?: string;
        id?: string;
        name?: string;
        row?: number;
      };
      if (parsed.row) {
        const byRow = students.find((s) => s.rowIndex === Number(parsed.row));
        if (byRow) return byRow;
      }
      if (parsed.id) {
        const idLower = String(parsed.id).trim().toLowerCase();
        const byId = students.find(
          (s) => String(s['Student ID'] || '').trim().toLowerCase() === idLower
        );
        if (byId) return byId;
      }
      if (parsed.name) {
        const nmLower = String(parsed.name).trim().toLowerCase();
        const byName = students.find(
          (s) => String(s['Student Name'] || '').trim().toLowerCase() === nmLower
        );
        if (byName) return byName;
      }
    } catch {
      // fall through to plain text lookup
    }
  }

  // Match raw text against Student ID, Mobile Number, or exact Student Name
  const target = cleaned.toLowerCase();
  return (
    students.find(
      (s) => String(s['Student ID'] || '').trim().toLowerCase() === target
    ) ||
    students.find(
      (s) =>
        String(s['Mobile Number'] || '')
          .replace(/\D/g, '')
          .slice(-11) === target.replace(/\D/g, '').slice(-11) &&
        target.replace(/\D/g, '').length >= 7
    ) ||
    students.find(
      (s) => String(s['Student Name'] || '').trim().toLowerCase() === target
    ) ||
    null
  );
}

function playFeedbackTone(kind: 'ok' | 'late' | 'err') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = kind === 'err' ? 'sawtooth' : 'sine';
    const now = ctx.currentTime;
    if (kind === 'ok') {
      osc.frequency.setValueAtTime(780, now);
      osc.frequency.exponentialRampToValueAtTime(1040, now + 0.1);
    } else if (kind === 'late') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(420, now + 0.08);
    } else {
      osc.frequency.setValueAtTime(220, now);
    }
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // ignore audio block
  }
}

function resolveCheckInStatus(
  student: StudentRecord,
  mode: ScanMode,
  graceMinutes: number
): { status: AttStatus; timeLabel: string; note: string } {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const timeLabel = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (mode === 'Present') {
    return {
      status: 'Present',
      timeLabel,
      note: `QR Check-In at ${timeLabel}`,
    };
  }
  if (mode === 'Late') {
    return {
      status: 'Late',
      timeLabel,
      note: `QR Check-In (Late) at ${timeLabel}`,
    };
  }

  // Auto mode compares current clock against student's Batch Start Time
  const batchStart = normalizeTimeHHMM(student['Batch Start Time']);
  if (batchStart) {
    const [bH, bM] = batchStart.split(':').map(Number);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const startMinutes = bH * 60 + bM;
    if (nowMinutes > startMinutes + graceMinutes) {
      return {
        status: 'Late',
        timeLabel,
        note: `QR Check-In at ${timeLabel} (Batch ${batchStart})`,
      };
    }
  }
  return {
    status: 'Present',
    timeLabel,
    note: `QR Check-In at ${timeLabel} (${hh}:${mm})`,
  };
}

export function AttendanceQrScannerPanel({
  students,
  date,
  selectedCourse,
  marks,
  onMarkCheckIn,
}: {
  students: StudentRecord[];
  date: string;
  selectedCourse: string;
  marks: Record<string, AttStatus>;
  onMarkCheckIn: (
    student: StudentRecord,
    status: AttStatus,
    note: string,
    autoSave: boolean
  ) => Promise<void>;
}) {
  const [scanMode, setScanMode] = useState<ScanMode>('Auto');
  const [graceMinutes, setGraceMinutes] = useState(15);
  const [autoSave, setAutoSave] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [scannerActive, setScannerActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [processingImage, setProcessingImage] = useState(false);
  const [logs, setLogs] = useState<QrScanLogEntry[]>([]);
  const [lastScanned, setLastScanned] = useState<QrScanLogEntry | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastCodeTimeRef = useRef<Map<string, number>>(new Map());
  const imageInputRef = useRef<HTMLInputElement>(null);
  const manualInputRef = useRef<HTMLInputElement>(null);
  const readerId = 'ctl-attendance-qr-reader';

  const processScanText = useCallback(
    async (rawText: string, source: 'camera' | 'manual' | 'image') => {
      const key = rawText.trim();
      if (!key) return;

      // Cooldown prevents duplicate rapid camera triggers
      if (source === 'camera') {
        const lastTs = lastCodeTimeRef.current.get(key) || 0;
        if (Date.now() - lastTs < 5000) return;
        lastCodeTimeRef.current.set(key, Date.now());
      }

      const student = findStudentFromQrText(key, students);
      const timeNow = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      if (!student) {
        if (soundOn) playFeedbackTone('err');
        const entry: QrScanLogEntry = {
          id: `${Date.now()}-${Math.random()}`,
          time: timeNow,
          studentName: 'Unknown QR / ID',
          studentId: key.slice(0, 28),
          course: '—',
          photo: '',
          status: 'Absent',
          saved: false,
          message: 'No matching student found in Student Info.',
          kind: 'error',
        };
        setLastScanned(entry);
        setLogs((prev) => [entry, ...prev].slice(0, 30));
        return;
      }

      const { status, note } = resolveCheckInStatus(
        student,
        scanMode,
        graceMinutes
      );
      const studentKey = String(student['Student ID'] || student['Student Name']);
      const alreadyMarked = marks[studentKey];

      try {
        await onMarkCheckIn(student, status, note, autoSave);
        if (soundOn) playFeedbackTone(status === 'Late' ? 'late' : 'ok');
        const entry: QrScanLogEntry = {
          id: `${Date.now()}-${Math.random()}`,
          time: timeNow,
          studentName: String(student['Student Name'] || ''),
          studentId: String(student['Student ID'] || `ROW-${student.rowIndex}`),
          course: String(
            selectedCourse !== 'ALL'
              ? selectedCourse
              : student['Course Category'] || '—'
          ),
          photo: String(student['Student Photo'] || ''),
          status,
          saved: autoSave,
          message: alreadyMarked
            ? `Updated to ${status}${autoSave ? ' & saved to Sheet' : ''}`
            : `Checked in as ${status}${autoSave ? ' & saved to Sheet' : ''}`,
          kind: status === 'Late' ? 'warning' : 'success',
        };
        setLastScanned(entry);
        setLogs((prev) => [entry, ...prev].slice(0, 30));
      } catch (err) {
        if (soundOn) playFeedbackTone('err');
        const entry: QrScanLogEntry = {
          id: `${Date.now()}-${Math.random()}`,
          time: timeNow,
          studentName: String(student['Student Name'] || ''),
          studentId: String(student['Student ID'] || ''),
          course: String(student['Course Category'] || '—'),
          photo: String(student['Student Photo'] || ''),
          status,
          saved: false,
          message:
            err instanceof Error
              ? `Sheet save failed: ${err.message}`
              : 'Could not save attendance to Sheet.',
          kind: 'error',
        };
        setLastScanned(entry);
        setLogs((prev) => [entry, ...prev].slice(0, 30));
      }
    },
    [students, scanMode, graceMinutes, marks, onMarkCheckIn, autoSave, selectedCourse, soundOn]
  );

  // Stop camera cleanly on unmount
  const stopCamera = useCallback(async () => {
    const inst = scannerRef.current;
    if (!inst) {
      setScannerActive(false);
      return;
    }
    try {
      if (inst.isScanning) {
        await inst.stop();
      }
    } catch {
      // ignore
    }
    try {
      inst.clear();
    } catch {
      // ignore
    }
    scannerRef.current = null;
    setScannerActive(false);
  }, []);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  async function startCamera() {
    setCameraError('');
    setStartingCamera(true);
    try {
      await stopCamera();
      const html5Qr = new Html5Qrcode(readerId);
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 }, aspectRatio: 1 },
        (decodedText) => {
          void processScanText(decodedText, 'camera');
        },
        () => {
          // ignore per-frame scan misses
        }
      );
      setScannerActive(true);
    } catch (err) {
      scannerRef.current = null;
      setScannerActive(false);
      setCameraError(
        err instanceof Error
          ? err.message
          : 'Camera access blocked or unavailable. Use the USB Scanner input or Upload QR Image instead.'
      );
    } finally {
      setStartingCamera(false);
    }
  }

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingImage(true);
    setCameraError('');
    try {
      const tempId = 'ctl-temp-file-qr-scanner';
      let hidden = document.getElementById(tempId);
      if (!hidden) {
        hidden = document.createElement('div');
        hidden.id = tempId;
        hidden.style.display = 'none';
        document.body.appendChild(hidden);
      }
      const reader = new Html5Qrcode(tempId);
      const decoded = await reader.scanFile(file, false);
      reader.clear();
      await processScanText(decoded, 'image');
    } catch {
      setCameraError('Could not detect a valid QR code in that image.');
    } finally {
      setProcessingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const val = manualInput.trim();
    if (!val) return;
    setManualInput('');
    await processScanText(val, 'manual');
    manualInputRef.current?.focus();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Camera + USB Scanner Controls */}
      <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              QR Check-In Scanner · {date}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Scan a Student QR ID Card with webcam, phone camera, USB scanner, or QR image.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300"
            title="Toggle confirmation beep"
          >
            {soundOn ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
            {soundOn ? 'Sound On' : 'Muted'}
          </button>
        </div>

        {/* Mode & Auto-Save options */}
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            <span className="font-medium text-slate-700 dark:text-slate-300">Mode:</span>
            <select
              value={scanMode}
              onChange={(e) => setScanMode(e.target.value as ScanMode)}
              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
            >
              <option value="Auto">Auto (Present / Late by Batch Time)</option>
              <option value="Present">Always Present</option>
              <option value="Late">Always Late</option>
            </select>
          </div>
          {scanMode === 'Auto' && (
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              Grace:
              <input
                type="number"
                min={0}
                max={120}
                value={graceMinutes}
                onChange={(e) =>
                  setGraceMinutes(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-14 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-xs font-mono text-center"
              />
              min
            </label>
          )}
          <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300 ml-auto">
            <input
              type="checkbox"
              checked={autoSave}
              onChange={(e) => setAutoSave(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            Auto-save to Sheet
          </label>
        </div>

        {/* Camera Viewport */}
        <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 min-h-[260px] flex flex-col items-center justify-center">
          <div id={readerId} className="w-full" />
          {!scannerActive && !startingCamera && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-slate-300 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center text-blue-400">
                <QrCode className="w-7 h-7" />
              </div>
              <p className="text-xs text-slate-400 max-w-xs">
                Click <strong>Start Camera</strong> to scan student QR codes continuously, or upload a QR image below.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!scannerActive ? (
            <button
              type="button"
              disabled={startingCamera}
              onClick={startCamera}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-60"
            >
              {startingCamera ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              Start Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void stopCamera()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              <CameraOff className="w-3.5 h-3.5" />
              Stop Camera
            </button>
          )}

          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={handleImagePick}
            className="hidden"
          />
          <button
            type="button"
            disabled={processingImage}
            onClick={() => imageInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            {processingImage ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImageUp className="w-3.5 h-3.5" />
            )}
            Scan QR Image
          </button>
        </div>

        {cameraError && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{cameraError}</span>
          </div>
        )}

        {/* USB / Manual Quick Scanner Input */}
        <form onSubmit={handleManualSubmit} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5 text-slate-400" />
            USB Barcode / QR Scanner or Manual Student ID
          </label>
          <div className="flex gap-2">
            <input
              ref={manualInputRef}
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Scan with USB reader or type Student ID / Mobile and press Enter…"
              className={`${inputClass} py-2 text-xs font-mono`}
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              Check In
            </button>
          </div>
        </form>
      </section>

      {/* Right: Last Scanned Card & Session Log */}
      <section className="lg:col-span-6 space-y-4">
        {lastScanned && (
          <div
            className={`rounded-2xl border p-5 flex items-center gap-4 ${
              lastScanned.kind === 'error'
                ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900'
                : lastScanned.kind === 'warning'
                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900'
                : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
            }`}
          >
            {lastScanned.photo ? (
              <img
                src={lastScanned.photo}
                alt={lastScanned.studentName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-xl object-cover border border-white shadow-sm shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-white/80 dark:bg-slate-900 flex items-center justify-center text-slate-400 shrink-0">
                <User className="w-7 h-7" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {lastScanned.studentName}
                </p>
                {lastScanned.kind !== 'error' && (
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      lastScanned.status === 'Late'
                        ? 'bg-amber-600 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {lastScanned.status}
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-0.5">
                {lastScanned.studentId} · {lastScanned.course}
              </p>
              <p className="text-xs font-medium mt-1 text-slate-700 dark:text-slate-200 flex items-center gap-1">
                {lastScanned.kind === 'error' ? (
                  <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                )}
                {lastScanned.message}
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-500 shrink-0">
              {lastScanned.time}
            </span>
          </div>
        )}

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Live Scan Log ({logs.length})
            </h4>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLogs([]);
                  setLastScanned(null);
                }}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Clear Log
              </button>
            )}
          </div>
          {logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Scanned students will appear here instantly with check-in time and save status.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
              {logs.map((entry) => (
                <li
                  key={entry.id}
                  className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {entry.studentName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {entry.studentId} · {entry.message}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-[11px] font-bold ${
                        entry.kind === 'error'
                          ? 'text-red-600'
                          : entry.status === 'Late'
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {entry.kind === 'error' ? 'Error' : entry.status}
                    </span>
                    <p className="text-[10px] font-mono text-slate-400">
                      {entry.time}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export function AttendanceQrCardsPanel({
  students,
  selectedCourse,
}: {
  students: StudentRecord[];
  selectedCourse: string;
}) {
  const [search, setSearch] = useState('');
  const [qrMap, setQrMap] = useState<Record<number, string>>({});
  const [generating, setGenerating] = useState(false);
  const [exportingRow, setExportingRow] = useState<number | null>(null);
  const cardsSheetRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<number, HTMLElement | null>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((st) => {
      if (selectedCourse !== 'ALL' && st['Course Category'] !== selectedCourse) {
        return false;
      }
      if (!q) return true;
      return (
        String(st['Student Name'] || '').toLowerCase().includes(q) ||
        String(st['Student ID'] || '').toLowerCase().includes(q) ||
        String(st['Mobile Number'] || '').toLowerCase().includes(q) ||
        String(st['Course Category'] || '').toLowerCase().includes(q)
      );
    });
  }, [students, selectedCourse, search]);

  useEffect(() => {
    let cancelled = false;
    async function buildAll() {
      setGenerating(true);
      const next: Record<number, string> = {};
      await Promise.all(
        filtered.map(async (st) => {
          try {
            const payload = encodeStudentQrPayload(st);
            next[st.rowIndex] = await QRCode.toDataURL(payload, {
              width: 240,
              margin: 1,
              errorCorrectionLevel: 'M',
              color: { dark: '#0f172a', light: '#ffffff' },
            });
          } catch {
            // skip
          }
        })
      );
      if (!cancelled) {
        setQrMap(next);
        setGenerating(false);
      }
    }
    void buildAll();
    return () => {
      cancelled = true;
    };
  }, [filtered]);

  function downloadSingleQr(st: StudentRecord) {
    const url = qrMap[st.rowIndex];
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    const safe = `${st['Student ID'] || 'STU'}-${st['Student Name'] || 'student'}`
      .replace(/[^a-zA-Z0-9_-]+/g, '_');
    a.download = `QR-${safe}.png`;
    a.click();
  }

  async function downloadSingleCardJpg(st: StudentRecord) {
    const el = cardRefs.current[st.rowIndex];
    if (!el) return;
    setExportingRow(st.rowIndex);
    try {
      const safe = `${st['Student ID'] || 'STU'}-${st['Student Name'] || 'student'}`
        .replace(/[^a-zA-Z0-9_-]+/g, '_');
      await exportElementToJpg(el, `QR-ID-Card-${safe}.jpg`, {
        pixelRatio: 3,
        quality: 0.95,
      });
    } finally {
      setExportingRow(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student for QR ID card…"
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportJpgButton
            targetRef={cardsSheetRef}
            filename="CTL-Student-QR-ID-Cards.jpg"
            label="Export Cards JPG"
            pixelRatio={2}
            disabled={filtered.length === 0 || generating}
          />
          <ExportPdfButton
            targetRef={cardsSheetRef}
            filename={`CTL-Student-QR-ID-Cards.pdf`}
            label="Export Cards PDF"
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
            Print All Cards ({filtered.length})
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No student QR cards to show"
          description="Register students in Student Management to generate scannable QR attendance ID cards."
        />
      ) : (
        <div
          ref={cardsSheetRef}
          className="print-sheet rounded-2xl bg-white text-slate-900 border border-slate-200 p-5 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((st) => {
              const qrUrl = qrMap[st.rowIndex];
              const batchText = formatBatchTimeRange(
                st['Batch Start Time'],
                st['Batch End Time']
              );
              return (
                <article
                  key={st.rowIndex}
                  ref={(el) => {
                    cardRefs.current[st.rowIndex] = el;
                  }}
                  className="rounded-xl border-2 border-blue-200 bg-white overflow-hidden break-inside-avoid flex flex-col justify-between"
                >
                  {/* Card Top Brand Bar */}
                  <div className="bg-[#2186F5] text-white px-3.5 py-2 flex items-center gap-2">
                    <img
                      src={BRAND_LOGO_URL}
                      alt="Computer Training Land"
                      className="w-7 h-7 rounded bg-white p-0.5 object-contain shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold leading-tight truncate">
                        Computer Training Land
                      </p>
                      <p className="text-[9px] text-white/85 uppercase tracking-wider">
                        Student Attendance QR ID Card
                      </p>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {st['Student Photo'] ? (
                        <img
                          src={String(st['Student Photo'])}
                          alt={st['Student Name']}
                          referrerPolicy="no-referrer"
                          className="w-12 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-14 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                          <User className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 text-[11px] space-y-0.5">
                        <p className="font-bold text-slate-900 leading-snug break-words">
                          {st['Student Name']}
                        </p>
                        <p className="font-mono text-[#1D4ED8] font-semibold">
                          ID: {st['Student ID'] || `ROW-${st.rowIndex}`}
                        </p>
                        {st['Course Category'] && (
                          <p className="text-slate-600 leading-tight truncate">
                            {st['Course Category']}
                          </p>
                        )}
                        {st['Mobile Number'] && (
                          <p className="font-mono text-[10px] text-slate-500">
                            {st['Mobile Number']}
                          </p>
                        )}
                        {batchText && (
                          <p className="text-[10px] text-emerald-700 font-medium">
                            {batchText}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex flex-col items-center">
                      {qrUrl ? (
                        <img
                          src={qrUrl}
                          alt={`QR for ${st['Student Name']}`}
                          className="w-20 h-20 border border-slate-200 rounded-md p-0.5 bg-white"
                        />
                      ) : (
                        <div className="w-20 h-20 border border-dashed border-slate-300 rounded-md flex items-center justify-center">
                          <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="px-3.5 py-1.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                    <span>Scan at entrance for daily attendance</span>
                    <div className="no-print no-pdf inline-flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void downloadSingleCardJpg(st)}
                        disabled={!qrUrl || exportingRow === st.rowIndex}
                        className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline disabled:opacity-40"
                        title="Export this card as JPG"
                      >
                        {exportingRow === st.rowIndex ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ImageDown className="w-3 h-3" />
                        )}
                        JPG
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadSingleQr(st)}
                        disabled={!qrUrl}
                        className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline disabled:opacity-40"
                        title="Download QR image as PNG"
                      >
                        <Download className="w-3 h-3" />
                        PNG
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <ReceiptFooterAddress showCopyright={false} />
        </div>
      )}
    </div>
  );
}
