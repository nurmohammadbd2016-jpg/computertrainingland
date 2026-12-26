import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Calendar } from 'lucide-react';
import type { CalendarCourseEvent, CourseItem, StudentRecord } from '../types';
import {
  addMinutesToHHMM,
  buildCalendarCourseEvents,
  eventRunsOnDate,
  formatBatchTimeRange,
  formatTime12h,
  normalizeDateISO,
  normalizeTimeHHMM,
  timeHHMMToMinutes,
  todayISO,
} from '../utils/format';
import { loadLocalCourseColors, resolveCourseColor } from '../utils/image';

const START_HOUR = 6;
const HOURS = Array.from({ length: 18 }, (_, i) => i + START_HOUR); // 6 AM to 11 PM
const WEEKDAYS_UPPER = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const WEEKDAYS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const HOUR_HEIGHT = 40;

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function fromISO(iso: string): Date {
  const norm = normalizeDateISO(iso) || todayISO();
  const [y, m, d] = norm.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatHourShort(hr: number): string {
  if (hr === 12) return '12 PM';
  return hr < 12 ? `${hr} AM` : `${hr - 12} PM`;
}

/**
 * Interactive Google Calendar–style Day view embedded inside Student Registration.
 * Shows already-booked batches on the selected date in their course colors and lets
 * the user click any hourly slot to assign a custom batch time directly.
 */
export function BatchTimeCalendarPreview({
  students,
  courses,
  sheetCourseColors,
  editingRowIndex,
  previewDateISO,
  draftStudentName,
  draftCourseName,
  draftStartTime,
  draftEndTime,
  draftBatchDays,
  onSelectTimeSlot,
  onOpenFullCalendar,
}: {
  students: StudentRecord[];
  courses: CourseItem[];
  sheetCourseColors?: Record<string, string>;
  editingRowIndex?: number;
  previewDateISO: string;
  draftStudentName: string;
  draftCourseName: string;
  draftStartTime: string;
  draftEndTime: string;
  draftBatchDays: string;
  onSelectTimeSlot: (startHHMM: string, endHHMM: string) => void;
  onOpenFullCalendar?: (isoDate: string) => void;
}) {
  const today = todayISO();
  const [selectedISO, setSelectedISO] = useState<string>(
    normalizeDateISO(previewDateISO) || today
  );
  const [miniYear, setMiniYear] = useState(() => fromISO(selectedISO).getFullYear());
  const [miniMonth0, setMiniMonth0] = useState(() => fromISO(selectedISO).getMonth());

  // Automatically jump the preview calendar whenever Course Starting Date changes
  useEffect(() => {
    const norm = normalizeDateISO(previewDateISO);
    if (!norm) return;
    setSelectedISO(norm);
    const dt = fromISO(norm);
    setMiniYear(dt.getFullYear());
    setMiniMonth0(dt.getMonth());
  }, [previewDateISO]);

  const localColors = useMemo(() => loadLocalCourseColors(), []);
  const selectedDate = useMemo(() => fromISO(selectedISO), [selectedISO]);

  const allEvents = useMemo(
    () => buildCalendarCourseEvents(students, courses),
    [students, courses]
  );

  // Exclude the student currently being edited so we don't duplicate their draft block
  const existingDayTimedEvents = useMemo(() => {
    return allEvents.filter((ev) => {
      if (editingRowIndex && ev.studentRowIndex === editingRowIndex) return false;
      if (!eventRunsOnDate(ev, selectedISO)) return false;
      return Boolean(normalizeTimeHHMM(ev.batchStartTime));
    });
  }, [allEvents, editingRowIndex, selectedISO]);

  // Mini month calendar cells
  const miniCells = useMemo(() => {
    const first = new Date(miniYear, miniMonth0, 1);
    const startOffset = first.getDay();
    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(miniYear, miniMonth0, 1 - startOffset + i);
      cells.push({
        iso: toISO(d),
        day: d.getDate(),
        inMonth: d.getMonth() === miniMonth0,
      });
    }
    return cells;
  }, [miniYear, miniMonth0]);

  const miniMonthLabel = new Date(miniYear, miniMonth0, 1).toLocaleDateString(
    'en-US',
    { month: 'short', year: 'numeric' }
  );

  function getHex(courseName: string, fallbackIdx: number): string {
    return resolveCourseColor(courseName, sheetCourseColors, localColors, fallbackIdx);
  }

  function stepDay(delta: number) {
    const next = new Date(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      selectedDate.getDate() + delta
    );
    const iso = toISO(next);
    setSelectedISO(iso);
    setMiniYear(next.getFullYear());
    setMiniMonth0(next.getMonth());
  }

  function stepMini(delta: number) {
    const next = new Date(miniYear, miniMonth0 + delta, 1);
    setMiniYear(next.getFullYear());
    setMiniMonth0(next.getMonth());
  }

  // Current red line
  const now = new Date();
  const nowMinsFromStart = (now.getHours() - START_HOUR) * 60 + now.getMinutes();
  const showRedLine =
    selectedISO === today && nowMinsFromStart >= 0 && nowMinsFromStart <= HOURS.length * 60;
  const redTop = (nowMinsFromStart / 60) * HOUR_HEIGHT;

  // Draft block geometry
  const draftStartMins = timeHHMMToMinutes(draftStartTime);
  const draftEndMinsRaw = timeHHMMToMinutes(draftEndTime);
  const draftEndMins =
    draftStartMins !== null
      ? Math.max(
          draftStartMins + 30,
          draftEndMinsRaw !== null && draftEndMinsRaw > draftStartMins
            ? draftEndMinsRaw
            : draftStartMins + 60
        )
      : null;

  const draftTop =
    draftStartMins !== null
      ? Math.max(0, ((draftStartMins - START_HOUR * 60) / 60) * HOUR_HEIGHT)
      : null;
  const draftHeight =
    draftStartMins !== null && draftEndMins !== null
      ? Math.max(24, ((draftEndMins - draftStartMins) / 60) * HOUR_HEIGHT)
      : null;
  const draftHex = getHex(draftCourseName || 'Course', 0);

  // Simple overlap column assignment for existing blocks
  const positionedExisting = useMemo(() => {
    const sorted = [...existingDayTimedEvents].sort((a, b) => {
      return (timeHHMMToMinutes(a.batchStartTime || '') || 0) -
        (timeHHMMToMinutes(b.batchStartTime || '') || 0);
    });
    const lanes: number[] = [];
    const placed: Array<{
      ev: CalendarCourseEvent;
      lane: number;
      startMin: number;
      endMin: number;
    }> = [];
    sorted.forEach((ev) => {
      const s = timeHHMMToMinutes(ev.batchStartTime || '') ?? 9 * 60;
      const e = Math.max(
        s + 30,
        timeHHMMToMinutes(ev.batchEndTime || '') ?? s + 60
      );
      let lane = lanes.findIndex((end) => end <= s);
      if (lane === -1) {
        lane = lanes.length;
        lanes.push(e);
      } else {
        lanes[lane] = e;
      }
      placed.push({ ev, lane, startMin: s, endMin: e });
    });
    const totalLanes = Math.max(1, lanes.length);
    return placed.map((p) => ({ ...p, totalLanes }));
  }, [existingDayTimedEvents]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFD] dark:bg-slate-950 overflow-hidden">
      {/* Compact Google Calendar Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F8FAFD] dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-[#1A73E8] text-white flex flex-col items-center justify-center leading-none shadow-sm shrink-0">
            <span className="text-[7px] uppercase font-semibold">
              {selectedDate.toLocaleDateString('en-US', { month: 'short' })}
            </span>
            <span className="text-[11px] font-bold tabular-nums">
              {selectedDate.getDate()}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const t = fromISO(today);
              setSelectedISO(today);
              setMiniYear(t.getFullYear());
              setMiniMonth0(t.getMonth());
            }}
            className="px-2.5 py-1 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Today
          </button>
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => stepDay(-1)}
              aria-label="Previous day"
              className="p-1 rounded-full text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => stepDay(1)}
              aria-label="Next day"
              className="p-1 rounded-full text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="text-xs font-medium text-slate-800 dark:text-slate-100">
            {selectedDate.toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
            Click any hour slot to set batch time
          </span>
          {onOpenFullCalendar && (
            <button
              type="button"
              onClick={() => onOpenFullCalendar(selectedISO)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1A73E8] dark:text-blue-300 text-[11px] font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/50"
            >
              <Calendar className="w-3 h-3" />
              Open Full Calendar
            </button>
          )}
        </div>
      </div>

      {/* Split Mini-Calendar + Day Hourly Grid */}
      <div className="flex flex-col sm:flex-row">
        {/* Mini Month Calendar */}
        <div className="sm:w-48 shrink-0 p-3 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 bg-[#F8FAFD] dark:bg-slate-900/60">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {miniMonthLabel}
            </span>
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => stepMini(-1)}
                className="p-0.5 rounded-full text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => stepMini(1)}
                className="p-0.5 rounded-full text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center mb-0.5">
            {WEEKDAYS_SHORT.map((d, i) => (
              <span key={i} className="text-[9px] font-medium text-slate-400">
                {d}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-0.5 text-center">
            {miniCells.map((cell) => {
              const isSel = cell.iso === selectedISO;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    setSelectedISO(cell.iso);
                    const dt = fromISO(cell.iso);
                    setMiniYear(dt.getFullYear());
                    setMiniMonth0(dt.getMonth());
                  }}
                  className={`mx-auto w-5 h-5 rounded-full text-[10px] flex items-center justify-center transition-colors ${
                    isSel
                      ? 'bg-[#0B57D0] text-white font-semibold'
                      : isToday
                      ? 'bg-[#D3E3FD] dark:bg-blue-900/60 text-[#041E49] dark:text-blue-200 font-semibold'
                      : cell.inMonth
                      ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      : 'text-slate-400 dark:text-slate-600'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-1 text-[10px] text-slate-500 dark:text-slate-400">
            <p className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
              <Clock className="w-3 h-3 text-[#1A73E8]" />
              {draftStartTime
                ? formatBatchTimeRange(draftStartTime, draftEndTime)
                : 'No time selected'}
            </p>
            <p>
              Days: {draftBatchDays || 'Every day'}
            </p>
            <p className="text-[10px] text-slate-400">
              {existingDayTimedEvents.length} booked slot
              {existingDayTimedEvents.length === 1 ? '' : 's'} on this day
            </p>
          </div>
        </div>

        {/* Hourly Day Grid */}
        <div className="flex-1 bg-white dark:bg-slate-900 overflow-y-auto max-h-[300px]">
          <div className="flex items-center border-b border-slate-200 dark:border-slate-800 px-2 py-1.5 sticky top-0 z-20 bg-white dark:bg-slate-900">
            <div className="w-12 shrink-0 text-right pr-2 text-[9px] font-medium text-slate-400">
              GMT+6
            </div>
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold tabular-nums ${
                  selectedISO === today
                    ? 'bg-[#0B57D0] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                }`}
              >
                {selectedDate.getDate()}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                {WEEKDAYS_UPPER[selectedDate.getDay()]}
              </span>
            </div>
          </div>

          <div
            className="flex relative"
            style={{ height: HOURS.length * HOUR_HEIGHT }}
          >
            {/* Hour Gutter */}
            <div className="w-12 shrink-0 relative">
              {HOURS.map((hr, idx) => (
                <div
                  key={hr}
                  className="absolute right-2 text-[9px] text-slate-500 -translate-y-1.5 tabular-nums"
                  style={{ top: idx * HOUR_HEIGHT }}
                >
                  {idx === 0 ? '' : formatHourShort(hr)}
                </div>
              ))}
            </div>

            {/* Clickable Hour Slots + Booked Batches + Live Draft Block */}
            <div className="flex-1 border-l border-slate-200 dark:border-slate-800 relative">
              {HOURS.map((hr, idx) => {
                const slotStart = `${pad2(hr)}:00`;
                const slotEnd = addMinutesToHHMM(slotStart, 90);
                return (
                  <button
                    key={hr}
                    type="button"
                    onClick={() => onSelectTimeSlot(slotStart, slotEnd)}
                    title={`Set batch time to ${formatTime12h(slotStart)} – ${formatTime12h(slotEnd)}`}
                    className="absolute left-0 right-0 border-t border-slate-200/80 dark:border-slate-800 hover:bg-blue-50/70 dark:hover:bg-blue-950/30 transition-colors text-left group"
                    style={{ top: idx * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                  >
                    <span className="hidden group-hover:inline-block ml-2 mt-0.5 text-[10px] font-medium text-[#1A73E8] dark:text-blue-400">
                      + Select {formatTime12h(slotStart)} – {formatTime12h(slotEnd)}
                    </span>
                  </button>
                );
              })}

              {/* Existing booked batches */}
              {positionedExisting.map(({ ev, lane, totalLanes, startMin, endMin }) => {
                const top = Math.max(0, ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT);
                const height = Math.max(20, ((endMin - startMin) / 60) * HOUR_HEIGHT);
                const hex = getHex(ev.courseName, ev.colorIndex);
                const widthPct = 100 / totalLanes;
                const leftPct = lane * widthPct;
                return (
                  <div
                    key={ev.id}
                    className="absolute rounded px-1.5 py-0.5 text-white text-[10px] overflow-hidden shadow-sm opacity-90 pointer-events-auto"
                    style={{
                      top: top + 1,
                      height: height - 2,
                      left: `calc(${leftPct}% + 2px)`,
                      width: `calc(${widthPct}% - 4px)`,
                      backgroundColor: hex,
                    }}
                    title={`${ev.studentName} · ${ev.courseName} · ${formatBatchTimeRange(ev.batchStartTime, ev.batchEndTime)}`}
                  >
                    <p className="font-semibold truncate leading-tight">
                      {ev.studentName}
                    </p>
                    {height >= 30 && (
                      <p className="text-[9px] opacity-90 truncate leading-tight">
                        {formatBatchTimeRange(ev.batchStartTime, ev.batchEndTime)}
                      </p>
                    )}
                  </div>
                );
              })}

              {/* Live Draft Batch Block */}
              {draftTop !== null && draftHeight !== null && (
                <div
                  className="absolute left-1 right-1 rounded-md px-2 py-1 text-white text-[10px] z-10 pointer-events-none shadow-md ring-2 ring-white dark:ring-slate-900 border-2 border-dashed border-white/90"
                  style={{
                    top: draftTop + 1,
                    height: draftHeight - 2,
                    backgroundColor: draftHex,
                  }}
                >
                  <p className="font-bold truncate leading-tight">
                    NEW: {draftStudentName || 'Student'} ·{' '}
                    {draftCourseName || 'Course'}
                  </p>
                  <p className="text-[9px] opacity-95 truncate leading-tight">
                    {formatBatchTimeRange(draftStartTime, draftEndTime)}
                  </p>
                </div>
              )}

              {/* Live Red Current-Time Line */}
              {showRedLine && (
                <div
                  className="absolute left-0 right-0 flex items-center pointer-events-none z-20"
                  style={{ top: redTop }}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335] -ml-1.5 shrink-0" />
                  <div className="flex-1 h-[2px] bg-[#EA4335]" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
