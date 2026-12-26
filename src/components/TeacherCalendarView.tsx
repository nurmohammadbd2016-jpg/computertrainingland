import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  MapPin,
  Phone,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import type { CourseItem, TeacherRecord } from '../types';
import {
  eventRunsOnDate,
  formatBatchTimeRange,
  formatReadableDate,
  normalizeDateISO,
  parseBatchDaysList,
  todayISO,
} from '../utils/format';
import { resolveCourseColor } from '../utils/image';
import { EmptyState, inputClass } from './ui';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + delta);
  return toISODate(dt);
}

function startOfWeekSun(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - dt.getDay());
  return toISODate(dt);
}

function buildTeacherEvent(t: TeacherRecord, fallbackToday: string) {
  const startDate =
    normalizeDateISO(t['Starting Date']) ||
    normalizeDateISO(t['Joining Date']) ||
    fallbackToday;
  const endDate = normalizeDateISO(t['Ending Date']) || '2099-12-31';
  return {
    startDate,
    endDate,
    batchStartTime: t['Batch Start Time'] || '',
    batchEndTime: t['Batch End Time'] || '',
    batchDays: t['Batch Days'] || '',
  };
}

export function teacherRunsOnDate(t: TeacherRecord, dateISO: string): boolean {
  if (String(t.Status || 'Active').toLowerCase() === 'inactive') return false;
  const ev = buildTeacherEvent(t, dateISO);
  // If teacher has no Ending Date, treat them as ongoing from start date onward
  if (!t['Ending Date']) {
    if (dateISO < ev.startDate) return false;
    const days = parseBatchDaysList(ev.batchDays);
    if (days.length > 0) {
      const [y, m, d] = dateISO.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      const wd = WEEKDAY_SHORT[dt.getDay()];
      return days.some((day) => day.toLowerCase().startsWith(wd.toLowerCase().slice(0, 3)));
    }
    return true;
  }
  return eventRunsOnDate(ev, dateISO);
}

export function TeacherCalendarView({
  teachers,
  courses = [],
  courseColors = {},
  readOnly = false,
  onEditTeacher,
  highlightTeacherRow,
  title = 'Teacher Batch Calendar',
  subtitle = 'View teacher schedules, batch times, class days, and room assignments.',
}: {
  teachers: TeacherRecord[];
  courses?: CourseItem[];
  courseColors?: Record<string, string>;
  readOnly?: boolean;
  onEditTeacher?: (t: TeacherRecord) => void;
  highlightTeacherRow?: number;
  title?: string;
  subtitle?: string;
}) {
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month' | 'list'>('week');
  const [anchorDate, setAnchorDate] = useState<string>(todayISO());
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');

  const courseOptions = useMemo(() => {
    const set = new Set<string>();
    courses.forEach((c) => c.name && set.add(c.name));
    teachers.forEach((t) => t['Assigned Course'] && set.add(String(t['Assigned Course'])));
    return Array.from(set).sort();
  }, [courses, teachers]);

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (courseFilter !== 'ALL' && String(t['Assigned Course'] || '') !== courseFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(t['Teacher Name'] || '').toLowerCase().includes(q) ||
        String(t['Teacher ID'] || '').toLowerCase().includes(q) ||
        String(t['Assigned Course'] || '').toLowerCase().includes(q) ||
        String(t['Room / Lab'] || '').toLowerCase().includes(q) ||
        String(t.Phone || '').toLowerCase().includes(q)
      );
    });
  }, [teachers, courseFilter, search]);

  const weekDates = useMemo(() => {
    const start = startOfWeekSun(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [anchorDate]);

  const monthCells = useMemo(() => {
    const [y, m] = anchorDate.split('-').map(Number);
    const first = new Date(y, (m || 1) - 1, 1);
    const startDow = first.getDay();
    const daysInMonth = new Date(y, m || 1, 0).getDate();
    const cells: Array<{ iso: string; inMonth: boolean; dayNum: number }> = [];
    for (let i = 0; i < startDow; i++) {
      const dt = new Date(y, (m || 1) - 1, 1 - (startDow - i));
      cells.push({ iso: toISODate(dt), inMonth: false, dayNum: dt.getDate() });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(y, (m || 1) - 1, d);
      cells.push({ iso: toISODate(dt), inMonth: true, dayNum: d });
    }
    while (cells.length % 7 !== 0) {
      const lastIso = cells[cells.length - 1].iso;
      const nextIso = addDays(lastIso, 1);
      cells.push({ iso: nextIso, inMonth: false, dayNum: Number(nextIso.slice(8, 10)) });
    }
    return cells;
  }, [anchorDate]);

  function stepAnchor(dir: -1 | 1) {
    if (viewMode === 'day') {
      setAnchorDate((d) => addDays(d, dir));
    } else if (viewMode === 'week') {
      setAnchorDate((d) => addDays(d, dir * 7));
    } else {
      const [y, m] = anchorDate.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1 + dir, 1);
      setAnchorDate(toISODate(dt));
    }
  }

  const headerLabel = useMemo(() => {
    const [y, m] = anchorDate.split('-').map(Number);
    if (viewMode === 'day') return formatReadableDate(anchorDate);
    if (viewMode === 'week') {
      return `${formatReadableDate(weekDates[0])} – ${formatReadableDate(weekDates[6])}`;
    }
    return `${MONTH_NAMES[(m || 1) - 1]} ${y}`;
  }, [anchorDate, viewMode, weekDates]);

  function paletteFor(courseName: string, idx: number) {
    const hex = resolveCourseColor(courseName || 'General', courseColors, undefined, idx);
    return { dot: hex };
  }

  const dayTeachers = useMemo(() => {
    return filteredTeachers
      .filter((t) => teacherRunsOnDate(t, anchorDate))
      .sort((a, b) =>
        String(a['Batch Start Time'] || '99:99').localeCompare(
          String(b['Batch Start Time'] || '99:99')
        )
      );
  }, [filteredTeachers, anchorDate]);

  const scheduledCount = useMemo(
    () =>
      filteredTeachers.filter(
        (t) =>
          Boolean(t['Batch Start Time']) ||
          Boolean(t['Batch Days']) ||
          Boolean(t['Assigned Course'])
      ).length,
    [filteredTeachers]
  );

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#2186F5]" />
              {title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
              <Users className="w-3.5 h-3.5 text-[#2186F5]" />
              {scheduledCount} scheduled
            </span>
            <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(['day', 'week', 'month', 'list'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors ${
                    viewMode === m
                      ? 'bg-white dark:bg-slate-900 text-[#2186F5] shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          {viewMode !== 'list' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stepAnchor(-1)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                title="Previous"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAnchorDate(todayISO())}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => stepAnchor(1)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                title="Next"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="ml-1 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                {headerLabel}
              </span>
            </div>
          ) : (
            <div className="text-xs font-medium text-slate-500">
              Showing all teachers &amp; batch timings
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search teacher, course, room…"
                className={`${inputClass} pl-8 py-1.5 text-xs w-48 sm:w-56`}
              />
            </div>
            {courseOptions.length > 0 && (
              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="ALL">All Courses</option>
                {courseOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {filteredTeachers.length === 0 ? (
        <EmptyState
          title="No teacher schedules found"
          description="Add teachers and assign their batch timing, days, and room to display them on the Teacher Calendar."
        />
      ) : viewMode === 'day' ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {formatReadableDate(anchorDate)} — {dayTeachers.length} teacher
              {dayTeachers.length === 1 ? '' : 's'} scheduled
            </p>
          </div>
          {dayTeachers.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No teacher batches scheduled for this date.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dayTeachers.map((t, idx) => {
                const pal = paletteFor(t['Assigned Course'], idx);
                const range = formatBatchTimeRange(
                  t['Batch Start Time'],
                  t['Batch End Time']
                );
                const isSelf = highlightTeacherRow === t.rowIndex;
                return (
                  <div
                    key={t.rowIndex}
                    className={`rounded-xl border p-3.5 transition-shadow ${
                      isSelf ? 'ring-2 ring-[#2186F5]' : ''
                    } border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40`}
                    style={{ borderLeftWidth: 4, borderLeftColor: pal.dot }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {t['Teacher Photo'] ? (
                          <img
                            src={t['Teacher Photo']}
                            alt={t['Teacher Name']}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
                            {(t['Teacher Name'] || 'T').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {t['Teacher Name']}
                          </p>
                          <p className="text-xs font-medium text-teal-700 dark:text-teal-400 truncate">
                            {t['Assigned Course'] || 'General Instructor'}
                          </p>
                        </div>
                      </div>
                      {!readOnly && onEditTeacher && (
                        <button
                          type="button"
                          onClick={() => onEditTeacher(t)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white dark:hover:bg-slate-800"
                          title="Edit Schedule"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Clock className="w-3.5 h-3.5 text-[#2186F5]" />
                        {range || 'Time not set'}
                      </span>
                      {t['Batch Days'] && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {t['Batch Days']}
                        </span>
                      )}
                      {t['Room / Lab'] && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-amber-500" />
                          {t['Room / Lab']}
                        </span>
                      )}
                      {t.Phone && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          {t.Phone}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : viewMode === 'week' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {weekDates.map((iso, dayIdx) => {
            const isToday = iso === todayISO();
            const items = filteredTeachers
              .filter((t) => teacherRunsOnDate(t, iso))
              .sort((a, b) =>
                String(a['Batch Start Time'] || '99:99').localeCompare(
                  String(b['Batch Start Time'] || '99:99')
                )
              );
            return (
              <div
                key={iso}
                className={`rounded-xl border bg-white dark:bg-slate-900 min-h-[210px] flex flex-col overflow-hidden ${
                  isToday
                    ? 'border-[#2186F5] ring-1 ring-[#2186F5]/30'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAnchorDate(iso);
                    setViewMode('day');
                  }}
                  className={`px-2.5 py-2 text-left border-b flex items-center justify-between ${
                    isToday
                      ? 'bg-[#2186F5] text-white border-[#2186F5]'
                      : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800'
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide">
                    {WEEKDAY_SHORT[dayIdx]}
                  </span>
                  <span className="font-mono text-xs font-bold">
                    {iso.slice(8, 10)}
                  </span>
                </button>
                <div className="p-2 space-y-1.5 flex-1">
                  {items.length === 0 ? (
                    <p className="text-[10px] text-slate-400 text-center py-4">
                      No batch
                    </p>
                  ) : (
                    items.map((t, idx) => {
                      const pal = paletteFor(t['Assigned Course'], idx);
                      const range = formatBatchTimeRange(
                        t['Batch Start Time'],
                        t['Batch End Time']
                      );
                      const isSelf = highlightTeacherRow === t.rowIndex;
                      return (
                        <button
                          key={t.rowIndex}
                          type="button"
                          onClick={() => {
                            if (!readOnly && onEditTeacher) onEditTeacher(t);
                          }}
                          className={`w-full text-left rounded-lg p-1.5 border text-[11px] transition-colors ${
                            isSelf
                              ? 'border-[#2186F5] bg-blue-50/80 dark:bg-blue-950/40'
                              : 'border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                          style={{ borderLeftWidth: 3, borderLeftColor: pal.dot }}
                        >
                          <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                            {t['Teacher Name']}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {t['Assigned Course'] || 'Class'}
                          </p>
                          {range && (
                            <p className="mt-0.5 text-[10px] font-mono font-semibold text-[#2186F5] truncate">
                              {range}
                            </p>
                          )}
                          {t['Room / Lab'] && (
                            <p className="text-[9px] text-amber-700 dark:text-amber-400 truncate">
                              {t['Room / Lab']}
                            </p>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'month' ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
            {WEEKDAY_SHORT.map((d) => (
              <div
                key={d}
                className="py-2 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {monthCells.map((cell) => {
              const isToday = cell.iso === todayISO();
              const items = filteredTeachers.filter((t) =>
                teacherRunsOnDate(t, cell.iso)
              );
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    setAnchorDate(cell.iso);
                    setViewMode('day');
                  }}
                  className={`min-h-[88px] p-1.5 text-left align-top transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/40 ${
                    cell.inMonth ? '' : 'bg-slate-50/60 dark:bg-slate-950/30 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-[11px] font-mono font-bold w-5 h-5 flex items-center justify-center rounded-full ${
                        isToday
                          ? 'bg-[#2186F5] text-white'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {items.length > 0 && (
                      <span className="text-[9px] font-semibold text-slate-400">
                        {items.length}
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    {items.slice(0, 3).map((t, idx) => {
                      const pal = paletteFor(t['Assigned Course'], idx);
                      return (
                        <div
                          key={t.rowIndex}
                          className="text-[9px] font-semibold px-1 py-0.5 rounded truncate text-slate-800 dark:text-slate-100"
                          style={{
                            backgroundColor: `${pal.dot}18`,
                            borderLeft: `2px solid ${pal.dot}`,
                          }}
                        >
                          {t['Batch Start Time'] ? `${t['Batch Start Time']} ` : ''}
                          {t['Teacher Name']}
                        </div>
                      );
                    })}
                    {items.length > 3 && (
                      <p className="text-[9px] font-semibold text-blue-600 pl-1">
                        +{items.length - 3} more
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Teacher</th>
                  <th className="py-2.5 px-4 font-semibold">Course</th>
                  <th className="py-2.5 px-4 font-semibold">Batch Timing</th>
                  <th className="py-2.5 px-4 font-semibold">Days</th>
                  <th className="py-2.5 px-4 font-semibold">Duration</th>
                  <th className="py-2.5 px-4 font-semibold">Room / Lab</th>
                  <th className="py-2.5 px-4 font-semibold">Phone</th>
                  {!readOnly && onEditTeacher && (
                    <th className="py-2.5 px-4 font-semibold text-right">Edit</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTeachers.map((t) => {
                  const range = formatBatchTimeRange(
                    t['Batch Start Time'],
                    t['Batch End Time']
                  );
                  return (
                    <tr key={t.rowIndex} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <UserCheck className="w-3.5 h-3.5 text-[#2186F5] shrink-0" />
                          <span>{t['Teacher Name']}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-teal-700 dark:text-teal-400 font-medium">
                        {t['Assigned Course'] || '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {range || '—'}
                      </td>
                      <td className="py-2.5 px-4">{t['Batch Days'] || 'Every day'}</td>
                      <td className="py-2.5 px-4 font-mono text-[11px] whitespace-nowrap">
                        {t['Starting Date'] ? formatReadableDate(t['Starting Date']) : '—'}
                        {t['Ending Date'] ? ` → ${formatReadableDate(t['Ending Date'])}` : ''}
                      </td>
                      <td className="py-2.5 px-4">{t['Room / Lab'] || '—'}</td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {t.Phone || '—'}
                      </td>
                      {!readOnly && onEditTeacher && (
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onEditTeacher(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                          >
                            <Edit3 className="w-3 h-3" />
                            Schedule
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
