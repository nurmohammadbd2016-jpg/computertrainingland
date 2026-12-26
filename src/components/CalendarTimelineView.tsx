import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Phone,
  BookOpen,
  Plus,
  Search,
  Settings,
  X,
  Menu,
  Users,
  Check,
  Copy,
  Clock,
  Loader2,
  Save,
  MapPin,
  UserCheck,
} from 'lucide-react';
import type {
  CalendarCourseEvent,
  CourseItem,
  StudentRecord,
  TeacherRecord,
} from '../types';
import { teacherRunsOnDate } from './TeacherCalendarView';
import {
  addMinutesToHHMM,
  buildCalendarCourseEvents,
  eventRunsOnDate,
  formatBatchTimeRange,
  formatPlainTextPhone,
  formatReadableDate,
  formatTime12h,
  normalizeDateISO,
  normalizeTimeHHMM,
  parseBatchDaysList,
  timeHHMMToMinutes,
} from '../utils/format';
import {
  DEFAULT_COURSE_PALETTE,
  loadLocalCourseColors,
  resolveCourseColor,
  saveLocalCourseColors,
} from '../utils/image';
import { EmptyState, inputClass } from './ui';

const WEEKDAYS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEKDAYS_UPPER = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const BATCH_DAY_CHIPS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;
const START_HOUR = 6;
const HOURS = Array.from({ length: 18 }, (_, i) => i + START_HOUR); // 6 AM to 11 PM

type CalendarMode = 'day' | 'week' | 'month' | 'timeline';

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function toISO(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  return next;
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

function courseKey(name: string): string {
  return name.replace(/\s+/g, ' ').trim().toLowerCase();
}

function layoutTimedEvents(events: CalendarCourseEvent[]) {
  const sorted = [...events].sort((a, b) => {
    const sa = timeHHMMToMinutes(a.batchStartTime || '') ?? 0;
    const sb = timeHHMMToMinutes(b.batchStartTime || '') ?? 0;
    return sa - sb;
  });
  const laneEnds: number[] = [];
  const placed: Array<{
    ev: CalendarCourseEvent;
    lane: number;
    startMin: number;
    endMin: number;
  }> = [];

  sorted.forEach((ev) => {
    const s = timeHHMMToMinutes(ev.batchStartTime || '') ?? 9 * 60;
    const eRaw = timeHHMMToMinutes(ev.batchEndTime || '');
    const e = Math.max(s + 30, eRaw !== null && eRaw > s ? eRaw : s + 60);
    let lane = laneEnds.findIndex((end) => end <= s);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(e);
    } else {
      laneEnds[lane] = e;
    }
    placed.push({ ev, lane, startMin: s, endMin: e });
  });

  const totalLanes = Math.max(1, laneEnds.length);
  return placed.map((p) => ({ ...p, totalLanes }));
}

export function CalendarTimelineView({
  students,
  teachers = [],
  courses,
  sheetCourseColors,
  initialDateISO,
  readOnly = false,
  onSaveCourseColor,
  onSaveBatchSchedule,
  onOpenStudents,
  onOpenStudentsWithSlot,
}: {
  students: StudentRecord[];
  teachers?: TeacherRecord[];
  courses: CourseItem[];
  sheetCourseColors?: Record<string, string>;
  initialDateISO?: string;
  readOnly?: boolean;
  onSaveCourseColor?: (
    courseName: string,
    rowIndex: number | undefined,
    color: string
  ) => Promise<void>;
  onSaveBatchSchedule?: (
    studentRowIndex: number,
    updates: {
      startDate: string;
      endDate: string;
      batchStartTime: string;
      batchEndTime: string;
      batchDays: string;
    }
  ) => Promise<void>;
  onOpenStudents: () => void;
  onOpenStudentsWithSlot?: (slot: {
    date: string;
    startTime: string;
    endTime: string;
  }) => void;
}) {
  const [now, setNow] = useState(() => new Date());
  const todayISO = toISO(now);

  const [selectedISO, setSelectedISO] = useState<string>(
    normalizeDateISO(initialDateISO) || todayISO
  );
  const [miniYear, setMiniYear] = useState(() =>
    fromISO(normalizeDateISO(initialDateISO) || todayISO).getFullYear()
  );
  const [miniMonth0, setMiniMonth0] = useState(() =>
    fromISO(normalizeDateISO(initialDateISO) || todayISO).getMonth()
  );
  const [viewMode, setViewMode] = useState<CalendarMode>('day');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');

  // Sync when navigated from Student Registration with a target date
  useEffect(() => {
    const norm = normalizeDateISO(initialDateISO);
    if (!norm) return;
    setSelectedISO(norm);
    const dt = fromISO(norm);
    setMiniYear(dt.getFullYear());
    setMiniMonth0(dt.getMonth());
    setViewMode('day');
  }, [initialDateISO]);
  const [showColorModal, setShowColorModal] = useState(false);
  const [editingColorKey, setEditingColorKey] = useState<string | null>(null);
  const [coursesExpanded, setCoursesExpanded] = useState(true);
  const [statusExpanded, setStatusExpanded] = useState(true);
  const [showRunning, setShowRunning] = useState(true);
  const [showCompleted, setShowCompleted] = useState(true);
  const [hiddenCourses, setHiddenCourses] = useState<Record<string, boolean>>({});
  const [localColors, setLocalColors] = useState<Record<string, string>>(() =>
    loadLocalCourseColors()
  );
  const [selectedEvent, setSelectedEvent] =
    useState<CalendarCourseEvent | null>(null);
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editBatchDays, setEditBatchDays] = useState('');
  const [savingBatch, setSavingBatch] = useState(false);
  const [batchSaveError, setBatchSaveError] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [dayOverflowModal, setDayOverflowModal] = useState<{
    iso: string;
    events: CalendarCourseEvent[];
  } | null>(null);

  // Sync inline batch editor state whenever an event modal opens
  useEffect(() => {
    if (!selectedEvent) return;
    setEditStartDate(selectedEvent.startDate || '');
    setEditEndDate(selectedEvent.endDate || selectedEvent.startDate || '');
    setEditStartTime(normalizeTimeHHMM(selectedEvent.batchStartTime));
    setEditEndTime(normalizeTimeHHMM(selectedEvent.batchEndTime));
    setEditBatchDays(selectedEvent.batchDays || '');
    setBatchSaveError('');
  }, [selectedEvent]);

  async function handleSaveEventBatch() {
    if (!selectedEvent || !onSaveBatchSchedule) return;
    if (!editStartDate) {
      setBatchSaveError('Course Starting Date is required.');
      return;
    }
    if (editEndDate && editEndDate < editStartDate) {
      setBatchSaveError('Course Ending Date cannot be earlier than Starting Date.');
      return;
    }
    if (editStartTime && editEndTime && editEndTime <= editStartTime) {
      setBatchSaveError('Batch End Time must be later than Batch Start Time.');
      return;
    }
    setBatchSaveError('');
    setSavingBatch(true);
    try {
      const normalizedStart = normalizeTimeHHMM(editStartTime);
      const normalizedEnd =
        normalizedStart && !normalizeTimeHHMM(editEndTime)
          ? addMinutesToHHMM(normalizedStart, 60)
          : normalizeTimeHHMM(editEndTime);

      await onSaveBatchSchedule(selectedEvent.studentRowIndex, {
        startDate: editStartDate,
        endDate: editEndDate || editStartDate,
        batchStartTime: normalizedStart,
        batchEndTime: normalizedEnd,
        batchDays:
          editBatchDays.trim() || (normalizedStart ? 'Every Day' : ''),
      });
      setSelectedEvent(null);
    } catch (err) {
      setBatchSaveError(
        err instanceof Error
          ? err.message
          : 'Failed to save batch schedule to Google Sheet.'
      );
    } finally {
      setSavingBatch(false);
    }
  }

  // Update the live red Google Calendar time indicator line every minute
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const selectedDate = useMemo(() => fromISO(selectedISO), [selectedISO]);

  const allEvents = useMemo(
    () => buildCalendarCourseEvents(students, courses),
    [students, courses]
  );

  // Unique course list from Settings + Student enrollments
  const uniqueCourses = useMemo(() => {
    const map = new Map<string, { key: string; name: string; rowIndex?: number; count: number }>();
    courses.forEach((c) => {
      const k = courseKey(c.name);
      if (k) map.set(k, { key: k, name: c.name, rowIndex: c.rowIndex, count: 0 });
    });
    allEvents.forEach((ev) => {
      const k = courseKey(ev.courseName);
      if (!k) return;
      if (!map.has(k)) {
        map.set(k, { key: k, name: ev.courseName, count: 1 });
      } else {
        map.get(k)!.count += 1;
      }
    });
    return Array.from(map.values());
  }, [courses, allEvents]);

  function getEventHex(courseName: string, fallbackIdx: number): string {
    return resolveCourseColor(
      courseName,
      sheetCourseColors,
      localColors,
      fallbackIdx
    );
  }

  async function handlePickColor(
    courseName: string,
    rowIndex: number | undefined,
    hex: string
  ) {
    const k = courseKey(courseName);
    const updated = { ...localColors, [k]: hex };
    setLocalColors(updated);
    saveLocalCourseColors(updated);
    if (onSaveCourseColor) {
      await onSaveCourseColor(courseName, rowIndex, hex);
    }
  }

  function toggleCourseVisibility(k: string) {
    setHiddenCourses((prev) => ({ ...prev, [k]: !prev[k] }));
  }

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEvents.filter((ev) => {
      const k = courseKey(ev.courseName);
      if (hiddenCourses[k]) return false;

      const st = ev.status.toLowerCase();
      const isCompleted = st === 'completed' || st === 'dropped' || st === 'finished';
      if (isCompleted && !showCompleted) return false;
      if (!isCompleted && !showRunning) return false;

      if (!q) return true;
      return (
        ev.studentName.toLowerCase().includes(q) ||
        ev.courseName.toLowerCase().includes(q) ||
        ev.mobileNumber.toLowerCase().includes(q) ||
        ev.studentId.toLowerCase().includes(q)
      );
    });
  }, [allEvents, hiddenCourses, showRunning, showCompleted, search]);

  function selectDateAndSyncMini(iso: string) {
    setSelectedISO(iso);
    const d = fromISO(iso);
    setMiniYear(d.getFullYear());
    setMiniMonth0(d.getMonth());
  }

  function goToday() {
    const t = new Date();
    const iso = toISO(t);
    setNow(t);
    setSelectedISO(iso);
    setMiniYear(t.getFullYear());
    setMiniMonth0(t.getMonth());
  }

  function stepMain(dir: -1 | 1) {
    if (viewMode === 'day') {
      selectDateAndSyncMini(toISO(addDays(selectedDate, dir)));
    } else if (viewMode === 'week') {
      selectDateAndSyncMini(toISO(addDays(selectedDate, dir * 7)));
    } else {
      const next = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + dir, 1);
      selectDateAndSyncMini(toISO(next));
    }
  }

  function stepMini(dir: -1 | 1) {
    const next = new Date(miniYear, miniMonth0 + dir, 1);
    setMiniYear(next.getFullYear());
    setMiniMonth0(next.getMonth());
  }

  // Dynamic header title matching Google Calendar
  const headerTitle = useMemo(() => {
    if (viewMode === 'day') {
      return selectedDate.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (viewMode === 'week') {
      const start = addDays(selectedDate, -selectedDate.getDay());
      const end = addDays(start, 6);
      if (start.getMonth() === end.getMonth()) {
        return start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      }
      return `${start.toLocaleDateString('en-US', { month: 'short' })} – ${end.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
    }
    return selectedDate.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewMode, selectedDate]);

  // Mini calendar 6x7 cells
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

  const miniMonthLabel = new Date(miniYear, miniMonth0, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  // Main month grid 6x7 cells
  const mainYear = selectedDate.getFullYear();
  const mainMonth0 = selectedDate.getMonth();
  const mainDaysInMonth = new Date(mainYear, mainMonth0 + 1, 0).getDate();
  const mainMonthCells = useMemo(() => {
    const first = new Date(mainYear, mainMonth0, 1);
    const startOffset = first.getDay();
    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(mainYear, mainMonth0, 1 - startOffset + i);
      cells.push({
        iso: toISO(d),
        day: d.getDate(),
        inMonth: d.getMonth() === mainMonth0,
      });
    }
    return cells;
  }, [mainYear, mainMonth0]);

  // Week view dates (Sun -> Sat)
  const weekDates = useMemo(() => {
    const start = addDays(selectedDate, -selectedDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i);
      return { iso: toISO(d), date: d, day: d.getDate(), weekday: WEEKDAYS_UPPER[d.getDay()] };
    });
  }, [selectedDate]);

  // Timeline events overlapping current month
  const timelineEvents = useMemo(() => {
    const mStart = `${mainYear}-${pad2(mainMonth0 + 1)}-01`;
    const mEnd = `${mainYear}-${pad2(mainMonth0 + 1)}-${pad2(mainDaysInMonth)}`;
    return filteredEvents.filter((ev) => ev.startDate <= mEnd && ev.endDate >= mStart);
  }, [filteredEvents, mainYear, mainMonth0, mainDaysInMonth]);

  // Active events for Day View (split into timed batch blocks vs all-day running bars)
  const dayEvents = useMemo(
    () => filteredEvents.filter((ev) => eventRunsOnDate(ev, selectedISO)),
    [filteredEvents, selectedISO]
  );

  const dayAllDayEvents = useMemo(
    () => dayEvents.filter((ev) => !normalizeTimeHHMM(ev.batchStartTime)),
    [dayEvents]
  );

  const dayTimedEventsLayout = useMemo(
    () =>
      layoutTimedEvents(
        dayEvents.filter((ev) => Boolean(normalizeTimeHHMM(ev.batchStartTime)))
      ),
    [dayEvents]
  );

  // Red current-time indicator line offset (START_HOUR = 0px, 56px per hour)
  const HOUR_HEIGHT = 56;
  const nowMinutesFromStart = (now.getHours() - START_HOUR) * 60 + now.getMinutes();
  const redLineVisible =
    nowMinutesFromStart >= 0 && nowMinutesFromStart <= HOURS.length * 60;
  const redLineTop = (nowMinutesFromStart / 60) * HOUR_HEIGHT;

  // Quick lookup for mini-calendar dots
  function dayHasEvents(iso: string): boolean {
    return filteredEvents.some((ev) => eventRunsOnDate(ev, iso));
  }

  function handleCopyPhone(phone: string) {
    const clean = formatPlainTextPhone(phone);
    if (!clean) return;
    navigator.clipboard?.writeText(clean).catch(() => {});
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 1800);
  }

  return (
    <div className="flex flex-col rounded-2xl bg-[#F8FAFD] dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden min-h-[720px]">
      {/* Google Calendar Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#F8FAFD] dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((o) => !o)}
            aria-label="Toggle calendar sidebar"
            className="p-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Blue Google Calendar Date Badge */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-[#1A73E8] text-white flex flex-col items-center justify-center shadow-sm leading-none">
              <span className="text-[8px] font-semibold uppercase tracking-wide opacity-90">
                {now.toLocaleDateString('en-US', { month: 'short' })}
              </span>
              <span className="text-sm font-bold tabular-nums">{now.getDate()}</span>
            </div>
            <span className="hidden sm:inline text-lg font-medium text-slate-700 dark:text-slate-100">
              Calendar
            </span>
          </div>

          <button
            type="button"
            onClick={goToday}
            className="ml-1 px-4 py-1.5 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            Today
          </button>

          <div className="flex items-center">
            <button
              type="button"
              onClick={() => stepMain(-1)}
              aria-label="Previous period"
              className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepMain(1)}
              aria-label="Next period"
              className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h2 className="text-lg sm:text-xl font-normal text-slate-800 dark:text-slate-100 truncate">
            {headerTitle}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {searchOpen ? (
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3" />
              <input
                type="search"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, course, mobile…"
                className="rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 pl-8 pr-7 py-1.5 text-xs text-slate-800 dark:text-slate-100 w-52 focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/30"
              />
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSearchOpen(false);
                }}
                aria-label="Close search"
                className="absolute right-2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search students"
              className="p-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => setShowColorModal(true)}
              aria-label="Edit course colors"
              title="Edit Course Colors"
              className="p-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}

          {/* View Mode Dropdown matching Google Calendar */}
          <div className="relative">
            <select
              aria-label="Calendar view mode"
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as CalendarMode)}
              className="appearance-none rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 pl-4 pr-8 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/30"
            >
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
              <option value="timeline">Timeline</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex flex-1 min-h-0 relative">
        {/* Left Sidebar (Create Button, Mini Month Calendar, People Search, Course Checkboxes) */}
        {sidebarOpen && (
          <aside className="w-60 sm:w-64 shrink-0 bg-[#F8FAFD] dark:bg-slate-900 border-r border-slate-200/70 dark:border-slate-800 p-3.5 space-y-5 overflow-y-auto">
            {/* Elevated + Create / Add Student Button */}
            {!readOnly && (
              <button
                type="button"
                onClick={onOpenStudents}
                className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-100 text-sm font-medium shadow-md shadow-slate-300/60 dark:shadow-none border border-slate-200/60 dark:border-slate-700 hover:bg-blue-50/70 dark:hover:bg-slate-700 transition-colors"
              >
                <Plus className="w-5 h-5 text-[#1A73E8]" />
                <span>Add Student</span>
              </button>
            )}

            {/* Mini Month Calendar */}
            <div className="px-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 pl-1">
                  {miniMonthLabel}
                </span>
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => stepMini(-1)}
                    aria-label="Previous mini month"
                    className="p-1 rounded-full text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepMini(1)}
                    aria-label="Next mini month"
                    className="p-1 rounded-full text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 text-center mb-1">
                {WEEKDAYS_SHORT.map((d, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-medium text-slate-500 dark:text-slate-400 py-0.5"
                  >
                    {d}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-0.5 text-center">
                {miniCells.map((cell) => {
                  const isToday = cell.iso === todayISO;
                  const isSelected = cell.iso === selectedISO;
                  const hasEv = dayHasEvents(cell.iso);
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => selectDateAndSyncMini(cell.iso)}
                      className={`relative mx-auto w-7 h-7 rounded-full text-[11px] flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-[#0B57D0] text-white font-semibold'
                          : isToday
                          ? 'bg-[#D3E3FD] dark:bg-blue-900/60 text-[#041E49] dark:text-blue-200 font-semibold'
                          : cell.inMonth
                          ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                          : 'text-slate-400 dark:text-slate-600 hover:bg-slate-200/40'
                      }`}
                    >
                      {cell.day}
                      {hasEv && !isSelected && (
                        <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#1A73E8]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search for students box matching Google Calendar "Search for people" */}
            <div className="relative">
              <Users className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search for students"
                className="w-full rounded-lg bg-[#E9EEF6] dark:bg-slate-800 pl-8 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/30"
              />
            </div>

            {/* My Calendars / Running Courses Checkboxes */}
            <div>
              <button
                type="button"
                onClick={() => setCoursesExpanded((v) => !v)}
                className="w-full flex items-center justify-between px-1 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-md"
              >
                <span>My courses</span>
                {coursesExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {coursesExpanded && (
                <div className="mt-1.5 space-y-1">
                  {uniqueCourses.length === 0 ? (
                    <p className="px-2 text-[11px] text-slate-400">
                      No courses found yet.
                    </p>
                  ) : (
                    uniqueCourses.map((c, idx) => {
                      const hex = getEventHex(c.name, idx);
                      const visible = !hiddenCourses[c.key];
                      const isEditingColor = editingColorKey === c.key;
                      return (
                        <div key={c.key} className="space-y-1">
                          <div className="group flex items-center justify-between gap-2 px-1 py-1 rounded-md hover:bg-slate-200/50 dark:hover:bg-slate-800">
                            <button
                              type="button"
                              onClick={() => toggleCourseVisibility(c.key)}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                            >
                              <span
                                className="w-4 h-4 rounded-[4px] flex items-center justify-center shrink-0 transition-opacity border"
                                style={{
                                  backgroundColor: visible ? hex : 'transparent',
                                  borderColor: hex,
                                }}
                              >
                                {visible && <Check className="w-3 h-3 text-white stroke-[3]" />}
                              </span>
                              <span className="text-xs text-slate-700 dark:text-slate-200 truncate">
                                {c.name}
                              </span>
                            </button>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingColorKey(isEditingColor ? null : c.key)
                                }
                                title="Change course color"
                                className="w-3 h-3 rounded-full shrink-0 opacity-60 group-hover:opacity-100 ring-1 ring-slate-300 dark:ring-slate-600"
                                style={{ backgroundColor: hex }}
                              />
                            )}
                          </div>

                          {isEditingColor && (
                            <div className="mx-1 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
                              <div className="flex flex-wrap gap-1.5">
                                {DEFAULT_COURSE_PALETTE.map((swatch) => (
                                  <button
                                    key={swatch}
                                    type="button"
                                    onClick={() => {
                                      handlePickColor(c.name, c.rowIndex, swatch);
                                      setEditingColorKey(null);
                                    }}
                                    className="w-4 h-4 rounded-full border border-white ring-1 ring-slate-300 hover:scale-110 transition-transform"
                                    style={{ backgroundColor: swatch }}
                                  />
                                ))}
                              </div>
                              <label className="flex items-center justify-between text-[10px] text-slate-500">
                                <span>Custom</span>
                                <input
                                  type="color"
                                  value={hex}
                                  onChange={(e) =>
                                    handlePickColor(c.name, c.rowIndex, e.target.value)
                                  }
                                  className="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer"
                                />
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Status Filter Checkboxes matching "Other calendars" */}
            <div>
              <button
                type="button"
                onClick={() => setStatusExpanded((v) => !v)}
                className="w-full flex items-center justify-between px-1 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-md"
              >
                <span>Student status</span>
                {statusExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              {statusExpanded && (
                <div className="mt-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => setShowRunning((v) => !v)}
                    className="w-full flex items-center gap-2.5 px-1 py-1 rounded-md hover:bg-slate-200/50 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
                  >
                    <span
                      className={`w-4 h-4 rounded-[4px] flex items-center justify-center border border-[#1A73E8] ${
                        showRunning ? 'bg-[#1A73E8]' : ''
                      }`}
                    >
                      {showRunning && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </span>
                    Running / Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCompleted((v) => !v)}
                    className="w-full flex items-center gap-2.5 px-1 py-1 rounded-md hover:bg-slate-200/50 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
                  >
                    <span
                      className={`w-4 h-4 rounded-[4px] flex items-center justify-center border border-[#0B8043] ${
                        showCompleted ? 'bg-[#0B8043]' : ''
                      }`}
                    >
                      {showCompleted && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </span>
                    Completed
                  </button>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Right Main Calendar Canvas */}
        <div className="flex-1 min-w-0 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
          {/* DAY VIEW — matching uploaded Google Calendar screenshot */}
          {viewMode === 'day' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Day Header Row with GMT+6 & Circular Blue Date Badge */}
              <div className="flex border-b border-slate-200 dark:border-slate-800 shrink-0">
                <div className="w-16 shrink-0 flex items-end justify-end pr-2 pb-1 text-[10px] font-medium text-slate-500">
                  GMT+6
                </div>
                <div className="flex-1 border-l border-slate-200 dark:border-slate-800 px-4 pt-3 pb-2">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col items-center w-12">
                      <span
                        className={`text-[11px] font-medium ${
                          selectedISO === todayISO
                            ? 'text-[#0B57D0] dark:text-blue-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {WEEKDAYS_UPPER[selectedDate.getDay()]}
                      </span>
                      <span
                        className={`mt-1 w-11 h-11 rounded-full flex items-center justify-center text-2xl font-normal tabular-nums ${
                          selectedISO === todayISO
                            ? 'bg-[#0B57D0] text-white'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {selectedDate.getDate()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      {dayEvents.length} batch student{dayEvents.length === 1 ? '' : 's'}
                      {dayTimedEventsLayout.length > 0 &&
                        ` · ${dayTimedEventsLayout.length} timed`}
                    </p>
                  </div>

                  {/* All-Day Running Course Student Bars (students without a custom batch time) */}
                  {dayAllDayEvents.length > 0 && (
                    <div className="mt-2.5 space-y-1 max-h-32 overflow-y-auto pr-1">
                      {dayAllDayEvents.map((ev) => {
                        const hex = getEventHex(ev.courseName, ev.colorIndex);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setSelectedEvent(ev)}
                            className="w-full text-left px-3 py-1.5 rounded-md text-xs text-white font-medium flex flex-wrap items-center justify-between gap-2 hover:opacity-90 transition-opacity"
                            style={{ backgroundColor: hex }}
                          >
                            <span className="truncate">
                              <strong>{ev.studentName}</strong> · {ev.courseName}
                            </span>
                            <span className="font-mono text-[11px] opacity-95 shrink-0">
                              {formatPlainTextPhone(ev.mobileNumber)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Hourly Time Grid with Positioned Batch Blocks & Live Red Indicator Line */}
              <div className="flex-1 overflow-y-auto relative">
                <div className="flex relative" style={{ height: HOURS.length * HOUR_HEIGHT }}>
                  {/* Time Labels */}
                  <div className="w-16 shrink-0 relative">
                    {HOURS.map((hr, idx) => (
                      <div
                        key={hr}
                        className="absolute right-2 text-[10px] text-slate-500 dark:text-slate-400 -translate-y-2 tabular-nums"
                        style={{ top: idx * HOUR_HEIGHT }}
                      >
                        {idx === 0 ? '' : formatHourLabel(hr)}
                      </div>
                    ))}
                  </div>

                  {/* Horizontal Lines, Clickable Slots, Timed Student Batches & Red Line */}
                  <div className="flex-1 border-l border-slate-200 dark:border-slate-800 relative">
                    {HOURS.map((hr, idx) => {
                      const slotStart = `${pad2(hr)}:00`;
                      const slotEnd = addMinutesToHHMM(slotStart, 90);
                      return (
                        <button
                          key={hr}
                          type="button"
                          onClick={() => {
                            if (onOpenStudentsWithSlot) {
                              onOpenStudentsWithSlot({
                                date: selectedISO,
                                startTime: slotStart,
                                endTime: slotEnd,
                              });
                            }
                          }}
                          title={`Click to register a student at ${formatTime12h(slotStart)} – ${formatTime12h(slotEnd)}`}
                          className="absolute left-0 right-0 border-t border-slate-200/80 dark:border-slate-800 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 text-left group transition-colors"
                          style={{ top: idx * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                        >
                          {onOpenStudentsWithSlot && (
                            <span className="hidden group-hover:inline-block ml-3 mt-1 text-[10px] font-medium text-[#1A73E8] dark:text-blue-400">
                              + Register batch at {formatTime12h(slotStart)}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    {/* Positioned Timed Student Batch Blocks */}
                    {dayTimedEventsLayout.map(({ ev, lane, totalLanes, startMin, endMin }) => {
                      const top = Math.max(0, ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT);
                      const height = Math.max(32, ((endMin - startMin) / 60) * HOUR_HEIGHT);
                      const hex = getEventHex(ev.courseName, ev.colorIndex);
                      const widthPct = 100 / totalLanes;
                      const leftPct = lane * widthPct;
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className="absolute z-10 rounded-lg px-3 py-1.5 text-left text-white shadow-sm hover:opacity-95 transition-opacity overflow-hidden ring-1 ring-white/40"
                          style={{
                            top: top + 1,
                            height: height - 2,
                            left: `calc(${leftPct}% + 6px)`,
                            width: `calc(${widthPct}% - 12px)`,
                            backgroundColor: hex,
                          }}
                          title={`${ev.studentName} · ${ev.courseName} · ${formatBatchTimeRange(ev.batchStartTime, ev.batchEndTime)}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold truncate">
                              {ev.studentName} · {ev.courseName}
                            </span>
                            <span className="text-[11px] font-mono opacity-95 shrink-0">
                              {formatPlainTextPhone(ev.mobileNumber)}
                            </span>
                          </div>
                          {height >= 42 && (
                            <p className="text-[11px] opacity-90 truncate mt-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>
                                {formatBatchTimeRange(ev.batchStartTime, ev.batchEndTime)}
                                {ev.batchDays ? ` · ${ev.batchDays}` : ''}
                              </span>
                            </p>
                          )}
                        </button>
                      );
                    })}

                    {selectedISO === todayISO && redLineVisible && (
                      <div
                        className="absolute left-0 right-0 flex items-center pointer-events-none z-20"
                        style={{ top: redLineTop }}
                      >
                        <span className="w-3 h-3 rounded-full bg-[#EA4335] -ml-1.5 shrink-0" />
                        <div className="flex-1 h-[2px] bg-[#EA4335]" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* WEEK VIEW */}
          {viewMode === 'week' && (
            <div className="flex-1 flex flex-col overflow-auto">
              <div className="min-w-[720px] flex-1 flex flex-col">
                <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-end justify-end pr-2 pb-2 text-[10px] text-slate-500">
                    GMT+6
                  </div>
                  {weekDates.map((wd) => {
                    const isToday = wd.iso === todayISO;
                    const evs = filteredEvents.filter(
                      (ev) =>
                        eventRunsOnDate(ev, wd.iso) &&
                        !normalizeTimeHHMM(ev.batchStartTime)
                    );
                    return (
                      <div
                        key={wd.iso}
                        className="border-l border-slate-200 dark:border-slate-800 px-1.5 py-2 flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedISO(wd.iso);
                            setViewMode('day');
                          }}
                          className="flex flex-col items-center mb-2"
                        >
                          <span
                            className={`text-[10px] font-medium ${
                              isToday ? 'text-[#0B57D0]' : 'text-slate-500'
                            }`}
                          >
                            {wd.weekday}
                          </span>
                          <span
                            className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center text-sm ${
                              isToday
                                ? 'bg-[#0B57D0] text-white font-semibold'
                                : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {wd.day}
                          </span>
                        </button>
                        <div className="space-y-0.5 max-h-24 overflow-y-auto">
                          {evs.slice(0, 4).map((ev) => {
                            const hex = getEventHex(ev.courseName, ev.colorIndex);
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => setSelectedEvent(ev)}
                                className="w-full text-left px-1.5 py-0.5 rounded text-[10px] text-white font-medium truncate"
                                style={{ backgroundColor: hex }}
                                title={`${ev.studentName} · ${ev.courseName} · ${formatPlainTextPhone(ev.mobileNumber)}`}
                              >
                                {ev.studentName}
                              </button>
                            );
                          })}
                          {evs.length > 4 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDayOverflowModal({
                                  iso: wd.iso,
                                  events: filteredEvents.filter((ev) =>
                                    eventRunsOnDate(ev, wd.iso)
                                  ),
                                })
                              }
                              className="text-[10px] text-slate-500 hover:text-[#1A73E8] pl-1 font-medium"
                            >
                              +{evs.length - 4} more
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex-1 overflow-y-auto relative">
                  <div
                    className="grid grid-cols-[64px_repeat(7,1fr)] relative"
                    style={{ height: HOURS.length * HOUR_HEIGHT }}
                  >
                    <div className="relative">
                      {HOURS.map((hr, idx) => (
                        <div
                          key={hr}
                          className="absolute right-2 text-[10px] text-slate-500 -translate-y-2 tabular-nums"
                          style={{ top: idx * HOUR_HEIGHT }}
                        >
                          {idx === 0 ? '' : formatHourLabel(hr)}
                        </div>
                      ))}
                    </div>
                    {weekDates.map((wd) => {
                      const timedLayout = layoutTimedEvents(
                        filteredEvents.filter(
                          (ev) =>
                            eventRunsOnDate(ev, wd.iso) &&
                            Boolean(normalizeTimeHHMM(ev.batchStartTime))
                        )
                      );
                      return (
                        <div
                          key={wd.iso}
                          className="border-l border-slate-200 dark:border-slate-800 relative"
                        >
                          {HOURS.map((hr, idx) => {
                            const slotStart = `${pad2(hr)}:00`;
                            const slotEnd = addMinutesToHHMM(slotStart, 90);
                            return (
                              <button
                                key={hr}
                                type="button"
                                onClick={() => {
                                  if (onOpenStudentsWithSlot) {
                                    onOpenStudentsWithSlot({
                                      date: wd.iso,
                                      startTime: slotStart,
                                      endTime: slotEnd,
                                    });
                                  }
                                }}
                                className="absolute left-0 right-0 border-t border-slate-200/70 dark:border-slate-800 hover:bg-blue-50/40 dark:hover:bg-blue-950/20"
                                style={{ top: idx * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                              />
                            );
                          })}
                          {timedLayout.map(({ ev, lane, totalLanes, startMin, endMin }) => {
                            const top = Math.max(0, ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT);
                            const height = Math.max(24, ((endMin - startMin) / 60) * HOUR_HEIGHT);
                            const hex = getEventHex(ev.courseName, ev.colorIndex);
                            const widthPct = 100 / totalLanes;
                            const leftPct = lane * widthPct;
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => setSelectedEvent(ev)}
                                className="absolute z-10 rounded px-1.5 py-0.5 text-left text-white text-[10px] shadow-sm overflow-hidden hover:opacity-95 ring-1 ring-white/40"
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
                                {height >= 36 && (
                                  <p className="text-[9px] opacity-90 truncate leading-tight">
                                    {formatTime12h(ev.batchStartTime)}
                                  </p>
                                )}
                              </button>
                            );
                          })}
                          {wd.iso === todayISO && redLineVisible && (
                            <div
                              className="absolute left-0 right-0 flex items-center pointer-events-none z-20"
                              style={{ top: redLineTop }}
                            >
                              <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335] -ml-1.5 shrink-0" />
                              <div className="flex-1 h-[2px] bg-[#EA4335]" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MONTH VIEW */}
          {viewMode === 'month' && (
            <div className="flex-1 flex flex-col overflow-auto">
              <div className="min-w-[680px] flex-1 flex flex-col">
                <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800">
                  {WEEKDAYS_UPPER.map((d) => (
                    <div
                      key={d}
                      className="py-2 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400 border-l first:border-l-0 border-slate-200 dark:border-slate-800"
                    >
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 grid-rows-6 flex-1">
                  {mainMonthCells.map((cell) => {
                    const isToday = cell.iso === todayISO;
                    const evs = filteredEvents.filter((ev) =>
                      eventRunsOnDate(ev, cell.iso)
                    );
                    return (
                      <div
                        key={cell.iso}
                        className={`min-h-[104px] border-t border-l border-slate-200/80 dark:border-slate-800 p-1.5 flex flex-col ${
                          cell.inMonth
                            ? 'bg-white dark:bg-slate-900'
                            : 'bg-slate-50/70 dark:bg-slate-950/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            selectDateAndSyncMini(cell.iso);
                            setViewMode('day');
                          }}
                          className={`mx-auto mb-1 w-6 h-6 rounded-full text-[11px] flex items-center justify-center tabular-nums ${
                            isToday
                              ? 'bg-[#0B57D0] text-white font-semibold'
                              : cell.inMonth
                              ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              : 'text-slate-400 dark:text-slate-600'
                          }`}
                        >
                          {cell.day}
                        </button>
                        <div className="space-y-0.5 flex-1">
                          {evs.slice(0, 3).map((ev) => {
                            const hex = getEventHex(ev.courseName, ev.colorIndex);
                            const tLabel = formatTime12h(ev.batchStartTime);
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => setSelectedEvent(ev)}
                                className="w-full text-left px-1.5 py-0.5 rounded text-[10px] text-white font-medium truncate hover:opacity-90"
                                style={{ backgroundColor: hex }}
                                title={`${ev.studentName} · ${ev.courseName}${tLabel ? ` · ${formatBatchTimeRange(ev.batchStartTime, ev.batchEndTime)}` : ''} · ${formatPlainTextPhone(ev.mobileNumber)}`}
                              >
                                {tLabel ? `${tLabel} · ` : ''}
                                {ev.studentName}
                              </button>
                            );
                          })}
                          {evs.length > 3 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDayOverflowModal({ iso: cell.iso, events: evs })
                              }
                              className="w-full text-left pl-1 text-[10px] font-semibold text-slate-500 hover:text-[#1A73E8]"
                            >
                              +{evs.length - 3} more
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TIMELINE (GANTT) VIEW */}
          {viewMode === 'timeline' && (
            <div className="flex-1 overflow-auto p-4">
              {timelineEvents.length === 0 ? (
                <EmptyState
                  title="No courses running this month"
                  description="Add Course Starting Date and Course Ending Date on student registrations to view them on the timeline."
                  actionLabel="Open Students"
                  onAction={onOpenStudents}
                />
              ) : (
                <div className="min-w-[820px] space-y-2">
                  <div className="grid grid-cols-[240px_1fr] border-b border-slate-200 dark:border-slate-800 pb-2 text-[11px] font-semibold text-slate-500">
                    <div>Student / Course / Mobile</div>
                    <div
                      className="grid text-center tabular-nums"
                      style={{
                        gridTemplateColumns: `repeat(${mainDaysInMonth}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: mainDaysInMonth }, (_, i) => i + 1).map((d) => {
                        const iso = `${mainYear}-${pad2(mainMonth0 + 1)}-${pad2(d)}`;
                        return (
                          <span
                            key={d}
                            className={`text-[10px] ${
                              iso === todayISO ? 'text-[#0B57D0] font-bold' : ''
                            }`}
                          >
                            {d}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {timelineEvents.map((ev) => {
                    const mStart = `${mainYear}-${pad2(mainMonth0 + 1)}-01`;
                    const mEnd = `${mainYear}-${pad2(mainMonth0 + 1)}-${pad2(mainDaysInMonth)}`;
                    const s = ev.startDate < mStart ? 1 : Number(ev.startDate.slice(8, 10));
                    const e =
                      ev.endDate > mEnd
                        ? mainDaysInMonth
                        : Number(ev.endDate.slice(8, 10));
                    const hex = getEventHex(ev.courseName, ev.colorIndex);
                    const leftPct = ((s - 1) / mainDaysInMonth) * 100;
                    const widthPct = (Math.max(1, e - s + 1) / mainDaysInMonth) * 100;
                    return (
                      <div
                        key={ev.id}
                        className="grid grid-cols-[240px_1fr] items-center gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800/70"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className="text-left min-w-0 pr-2"
                        >
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {ev.studentName}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {ev.courseName} ·{' '}
                            <span className="font-mono">
                              {formatPlainTextPhone(ev.mobileNumber)}
                            </span>
                          </p>
                          {(ev.batchStartTime || ev.batchDays) && (
                            <p className="text-[10px] text-[#1A73E8] dark:text-blue-400 truncate flex items-center gap-1 mt-0.5">
                              <Clock className="w-2.5 h-2.5 shrink-0" />
                              <span>
                                {formatBatchTimeRange(
                                  ev.batchStartTime,
                                  ev.batchEndTime
                                ) || 'All day'}
                                {ev.batchDays ? ` · ${ev.batchDays}` : ''}
                              </span>
                            </p>
                          )}
                        </button>
                        <div className="relative h-7 bg-slate-100/70 dark:bg-slate-800/50 rounded-md">
                          <button
                            type="button"
                            onClick={() => setSelectedEvent(ev)}
                            className="absolute top-1 bottom-1 rounded-md px-2 text-[10px] text-white font-medium truncate hover:opacity-90"
                            style={{
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                              backgroundColor: hex,
                            }}
                          >
                            {ev.courseName}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Teacher Schedule Section in Active Course Calendar */}
      {teachers.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#1A73E8]" />
                Teacher Schedule — {formatReadableDate(selectedISO)}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Instructors scheduled for this date ({teachers.filter((t) => teacherRunsOnDate(t, selectedISO)).length} active today of {teachers.length} total)
              </p>
            </div>
          </div>
          {(() => {
            const onDate = teachers
              .filter((t) => teacherRunsOnDate(t, selectedISO))
              .sort((a, b) =>
                String(a['Batch Start Time'] || '99:99').localeCompare(
                  String(b['Batch Start Time'] || '99:99')
                )
              );
            const listToShow = onDate.length > 0 ? onDate : teachers;
            return (
              <>
                {onDate.length === 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-1.5">
                    No teacher batch specifically marked for {formatReadableDate(selectedISO)}. Showing all teachers below.
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {listToShow.map((t) => {
                    const range = formatBatchTimeRange(
                      t['Batch Start Time'],
                      t['Batch End Time']
                    );
                    const colorHex = getEventHex(t['Assigned Course'] || 'General', t.rowIndex);
                    return (
                      <div
                        key={t.rowIndex}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 p-3 flex items-start gap-3"
                        style={{ borderLeftWidth: 4, borderLeftColor: colorHex }}
                      >
                        {t['Teacher Photo'] ? (
                          <img
                            src={t['Teacher Photo']}
                            alt={t['Teacher Name']}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center text-sm font-bold shrink-0">
                            {(t['Teacher Name'] || 'T').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                          <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                            {t['Teacher Name']}
                          </p>
                          <p className="text-[11px] font-medium text-teal-700 dark:text-teal-400 truncate">
                            {t['Assigned Course'] || 'General Instructor'}
                          </p>
                          <p className="text-[11px] font-mono font-semibold text-[#1A73E8] dark:text-blue-400 flex items-center gap-1">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{range || 'Time not set'}</span>
                          </p>
                          <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-slate-500">
                            <span>{t['Batch Days'] || 'Every Day'}</span>
                            {t['Room / Lab'] && (
                              <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400">
                                <MapPin className="w-2.5 h-2.5" />
                                {t['Room / Lab']}
                              </span>
                            )}
                            {t.Phone && (
                              <span className="font-mono text-slate-600 dark:text-slate-300">
                                {formatPlainTextPhone(t.Phone)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </section>
      )}

      {/* Event Detail Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-4 text-white flex items-start justify-between gap-3"
              style={{
                backgroundColor: getEventHex(
                  selectedEvent.courseName,
                  selectedEvent.colorIndex
                ),
              }}
            >
              <div>
                <h3 className="text-base font-bold">{selectedEvent.studentName}</h3>
                <p className="text-xs opacity-90 flex items-center gap-1.5 mt-0.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  {selectedEvent.courseName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="p-1 rounded-full hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Mobile Number (Plain Text)</span>
                <div className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                  <Phone className="w-3.5 h-3.5 text-[#1A73E8]" />
                  <span>{formatPlainTextPhone(selectedEvent.mobileNumber)}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyPhone(selectedEvent.mobileNumber)}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                    title="Copy mobile number"
                  >
                    {copiedPhone ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Student ID</span>
                <span className="font-mono font-medium">
                  {selectedEvent.studentId || '—'}
                </span>
              </div>
              {onSaveBatchSchedule ? (
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    <Clock className="w-3.5 h-3.5 text-[#1A73E8]" />
                    <span>Edit &amp; Save Batch Schedule (Student Info)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Start Date</span>
                      <input
                        type="date"
                        value={editStartDate}
                        onChange={(e) => setEditStartDate(e.target.value)}
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">End Date</span>
                      <input
                        type="date"
                        value={editEndDate}
                        onChange={(e) => setEditEndDate(e.target.value)}
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Batch Start Time</span>
                      <input
                        type="time"
                        value={editStartTime}
                        onChange={(e) => {
                          const s = e.target.value;
                          setEditStartTime(s);
                          if (s && (!editEndTime || editEndTime <= s)) {
                            setEditEndTime(addMinutesToHHMM(s, 90));
                          }
                        }}
                        className={`${inputClass} py-1.5 text-xs font-mono`}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Batch End Time</span>
                      <input
                        type="time"
                        value={editEndTime}
                        onChange={(e) => setEditEndTime(e.target.value)}
                        className={`${inputClass} py-1.5 text-xs font-mono`}
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(() => {
                      const activeDays = parseBatchDaysList(editBatchDays);
                      const isDaily = activeDays.length === 0;
                      const toggleDay = (d: string) => {
                        const next = activeDays.includes(d)
                          ? activeDays.filter((x) => x !== d)
                          : [...activeDays, d];
                        const ordered = BATCH_DAY_CHIPS.filter((x) =>
                          next.includes(x)
                        );
                        setEditBatchDays(
                          ordered.length > 0 ? ordered.join(', ') : 'Every Day'
                        );
                      };
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditBatchDays('Every Day')}
                            className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                              isDaily
                                ? 'bg-[#0B57D0] border-[#0B57D0] text-white'
                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            Every Day
                          </button>
                          {BATCH_DAY_CHIPS.map((d) => {
                            const on = activeDays.includes(d);
                            return (
                              <button
                                key={d}
                                type="button"
                                onClick={() => toggleDay(d)}
                                className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                                  on
                                    ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {d}
                              </button>
                            );
                          })}
                        </>
                      );
                    })()}
                  </div>
                  {batchSaveError && (
                    <p className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-2.5 py-1.5 text-[11px] text-red-700 dark:text-red-300">
                      {batchSaveError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Course Schedule</span>
                  <span className="font-mono">
                    {formatReadableDate(selectedEvent.startDate)} –{' '}
                    {formatReadableDate(selectedEvent.endDate)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {selectedEvent.status}
                </span>
              </div>
              {selectedEvent.note && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-slate-500 mb-1">Note</p>
                  <p className="text-slate-700 dark:text-slate-300">
                    {selectedEvent.note}
                  </p>
                </div>
              )}
              <div className="pt-3 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-medium"
                >
                  Close
                </button>
                {onSaveBatchSchedule && (
                  <button
                    type="button"
                    disabled={savingBatch}
                    onClick={handleSaveEventBatch}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-60"
                  >
                    {savingBatch ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Save Batch
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEvent(null);
                    onOpenStudents();
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[#1A73E8] hover:bg-blue-700 text-white font-semibold"
                >
                  Open Students
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Day Overflow Modal */}
      {dayOverflowModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setDayOverflowModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold">
                {formatReadableDate(dayOverflowModal.iso)} ({dayOverflowModal.events.length})
              </h3>
              <button
                type="button"
                onClick={() => setDayOverflowModal(null)}
                className="p-1 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              {dayOverflowModal.events.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    setDayOverflowModal(null);
                    setSelectedEvent(ev);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs text-white font-medium flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: getEventHex(ev.courseName, ev.colorIndex),
                  }}
                >
                  <span className="truncate">
                    <strong>{ev.studentName}</strong> · {ev.courseName}
                  </span>
                  <span className="font-mono text-[11px] shrink-0">
                    {formatPlainTextPhone(ev.mobileNumber)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Course Color Settings Modal */}
      {showColorModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setShowColorModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Course Calendar Colors</h3>
                <p className="text-xs text-slate-500">
                  Saved to this device and Settings Column F in your Google Sheet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowColorModal(false)}
                className="p-1 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {uniqueCourses.map((c, idx) => {
                const hex = getEventHex(c.name, idx);
                return (
                  <div
                    key={c.key}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                      {c.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {DEFAULT_COURSE_PALETTE.slice(0, 6).map((sw) => (
                        <button
                          key={sw}
                          type="button"
                          onClick={() => handlePickColor(c.name, c.rowIndex, sw)}
                          className={`w-5 h-5 rounded-full transition-transform hover:scale-110 ${
                            hex.toLowerCase() === sw.toLowerCase()
                              ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white'
                              : ''
                          }`}
                          style={{ backgroundColor: sw }}
                        />
                      ))}
                      <input
                        type="color"
                        value={hex}
                        onChange={(e) =>
                          handlePickColor(c.name, c.rowIndex, e.target.value)
                        }
                        className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowColorModal(false)}
                className="px-4 py-1.5 rounded-lg bg-[#1A73E8] text-white text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
