import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  IdCard,
  Loader2,
  QrCode,
  ScanLine,
} from 'lucide-react';
import type { AttendanceRecord, CourseItem, StudentRecord } from '../types';
import { normalizeDateISO, todayISO } from '../utils/format';
import {
  AttendanceQrCardsPanel,
  AttendanceQrScannerPanel,
  type AttStatus,
} from './AttendanceQrPanels';
import { EmptyState, inputClass } from './ui';

export function AttendanceView({
  students,
  courses,
  attendance,
  onSaveAttendance,
}: {
  students: StudentRecord[];
  courses: CourseItem[];
  attendance: AttendanceRecord[];
  onSaveAttendance: (records: Array<Record<string, unknown>>) => Promise<void>;
}) {
  const [tab, setTab] = useState<'roll' | 'scanner' | 'cards'>('roll');
  const [date, setDate] = useState(todayISO());
  const [selectedCourse, setSelectedCourse] = useState('ALL');
  const [marks, setMarks] = useState<Record<string, AttStatus>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const courseOptions = useMemo(() => {
    const s = new Set<string>(courses.map((c) => c.name));
    students.forEach((st) => {
      if (st['Course Category']) s.add(String(st['Course Category']));
    });
    return Array.from(s).filter(Boolean).sort();
  }, [courses, students]);

  const roster = useMemo(() => {
    return students.filter((st) => {
      if (selectedCourse === 'ALL') return true;
      return String(st['Course Category'] || '') === selectedCourse;
    });
  }, [students, selectedCourse]);

  // Pre-fill saved marks for selected date & course
  useEffect(() => {
    const nextMarks: Record<string, AttStatus> = {};
    const nextNotes: Record<string, string> = {};
    roster.forEach((st) => {
      const key = String(st['Student ID'] || st['Student Name']);
      const existing = attendance.find(
        (a) =>
          normalizeDateISO(a.Date) === date &&
          String(a['Student ID'] || a['Student Name']) === key &&
          (selectedCourse === 'ALL' || a['Course Name'] === selectedCourse || !a['Course Name'])
      );
      if (existing) {
        const s = String(existing.Status || 'Present');
        nextMarks[key] =
          s === 'Absent' || s === 'Late' ? s : 'Present';
        nextNotes[key] = String(existing.Note || '');
      } else {
        nextMarks[key] = 'Present';
        nextNotes[key] = '';
      }
    });
    setMarks(nextMarks);
    setNotes(nextNotes);
  }, [date, selectedCourse, roster, attendance]);

  const statsByStudent = useMemo(() => {
    const map = new Map<string, { present: number; total: number }>();
    attendance.forEach((a) => {
      const key = String(a['Student ID'] || a['Student Name']);
      if (!key) return;
      const cur = map.get(key) || { present: 0, total: 0 };
      cur.total += 1;
      if (String(a.Status || '').toLowerCase() === 'present' || String(a.Status || '').toLowerCase() === 'late') {
        cur.present += 1;
      }
      map.set(key, cur);
    });
    return map;
  }, [attendance]);

  function markAll(status: AttStatus) {
    const next: Record<string, AttStatus> = {};
    roster.forEach((st) => {
      next[String(st['Student ID'] || st['Student Name'])] = status;
    });
    setMarks(next);
  }

  async function handleSave() {
    if (roster.length === 0) return;
    setSaving(true);
    try {
      const records = roster.map((st) => {
        const key = String(st['Student ID'] || st['Student Name']);
        return {
          Date: date,
          'Course Name': String(
            selectedCourse !== 'ALL' ? selectedCourse : st['Course Category'] || ''
          ),
          'Student ID': String(st['Student ID'] || ''),
          'Student Name': String(st['Student Name'] || ''),
          Status: marks[key] || 'Present',
          Note: notes[key] || '',
        };
      });
      await onSaveAttendance(records);
    } finally {
      setSaving(false);
    }
  }

  const todayCounts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let qrCount = 0;
    roster.forEach((st) => {
      const key = String(st['Student ID'] || st['Student Name']);
      const s = marks[key] || 'Present';
      if (s === 'Present') present++;
      else if (s === 'Late') late++;
      else absent++;
      if (String(notes[key] || '').startsWith('QR Check-In')) qrCount++;
    });
    return { present, late, absent, qrCount };
  }, [roster, marks, notes]);

  const handleQrCheckIn = useCallback(
    async (
      student: StudentRecord,
      status: AttStatus,
      note: string,
      autoSave: boolean
    ) => {
      const key = String(student['Student ID'] || student['Student Name']);
      setMarks((prev) => ({ ...prev, [key]: status }));
      setNotes((prev) => ({ ...prev, [key]: note }));
      if (autoSave) {
        const record = {
          Date: date,
          'Course Name': String(
            selectedCourse !== 'ALL'
              ? selectedCourse
              : student['Course Category'] || ''
          ),
          'Student ID': String(student['Student ID'] || ''),
          'Student Name': String(student['Student Name'] || ''),
          Status: status,
          Note: note,
        };
        await onSaveAttendance([record]);
      }
    },
    [date, selectedCourse, onSaveAttendance]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Daily Attendance &amp; QR Check-In
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Take roll manually or scan Student QR ID cards · saved directly to the Attendance sheet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab !== 'scanner' && (
            <button
              type="button"
              onClick={() => setTab('scanner')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-[#1A73E8] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 whitespace-nowrap"
            >
              <ScanLine className="w-3.5 h-3.5" />
              Open QR Scanner
            </button>
          )}
          {tab === 'roll' && (
            <button
              type="button"
              disabled={saving || roster.length === 0}
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              Save Attendance ({roster.length})
            </button>
          )}
        </div>
      </div>

      {/* Daily Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 no-print">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Present</p>
          <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {todayCounts.present}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Late</p>
          <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {todayCounts.late}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Absent</p>
          <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {todayCounts.absent}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">QR Check-Ins</p>
          <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-[#2186F5] dark:text-blue-400">
            {todayCounts.qrCount}
          </p>
        </div>
      </div>

      {/* Mode Tabs & Date/Course Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('roll')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'roll'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Daily Roll Call ({roster.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('scanner')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'scanner'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            QR Check-In Scanner
          </button>
          <button
            type="button"
            onClick={() => setTab('cards')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'cards'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <IdCard className="w-3.5 h-3.5" />
            QR ID Cards
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Attendance date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
          />
          <select
            aria-label="Filter roster by course"
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
          >
            <option value="ALL">All Courses</option>
            {courseOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {tab === 'scanner' && (
        <AttendanceQrScannerPanel
          students={students}
          date={date}
          selectedCourse={selectedCourse}
          marks={marks}
          onMarkCheckIn={handleQrCheckIn}
        />
      )}

      {tab === 'cards' && (
        <AttendanceQrCardsPanel
          students={students}
          selectedCourse={selectedCourse}
        />
      )}

      {tab === 'roll' && (
      <>
      <div className="flex items-center justify-end gap-1.5 text-xs no-print">
        <span className="text-slate-500 dark:text-slate-400 mr-1">Mark all:</span>
        {(['Present', 'Absent', 'Late'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => markAll(st)}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {st}
          </button>
        ))}
      </div>

      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {roster.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No students in roster"
              description="Add students in Student Management first to start recording daily attendance."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium whitespace-nowrap">Student</th>
                  <th className="py-3 px-4 font-medium">Course</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">History</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Status</th>
                  <th className="py-3 px-5 font-medium">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {roster.map((st) => {
                  const key = String(st['Student ID'] || st['Student Name']);
                  const status = marks[key] || 'Present';
                  const hist = statsByStudent.get(key);
                  const pct =
                    hist && hist.total > 0
                      ? Math.round((hist.present / hist.total) * 100)
                      : null;

                  return (
                    <tr key={st.rowIndex}>
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {st['Student Name']}
                          </p>
                          {String(notes[key] || '').startsWith('QR Check-In') && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#1D4ED8] dark:text-blue-400">
                              <QrCode className="w-3 h-3" />
                              QR
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                          {st['Student ID'] || 'No ID'} · {st['Mobile Number'] || 'No mobile'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        {st['Course Category'] || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {pct !== null ? `${pct}% (${hist?.present}/${hist?.total})` : '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-950 rounded-md">
                          {(['Present', 'Absent', 'Late'] as const).map((opt) => {
                            const active = status === opt;
                            const activeStyle =
                              opt === 'Present'
                                ? 'bg-teal-700 text-white'
                                : opt === 'Absent'
                                ? 'bg-red-600 text-white'
                                : 'bg-amber-600 text-white';
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setMarks((prev) => ({ ...prev, [key]: opt }))
                                }
                                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                                  active
                                    ? activeStyle
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-5">
                        <input
                          type="text"
                          value={notes[key] || ''}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          placeholder="Optional remark"
                          className={`${inputClass} py-1 text-xs min-w-[140px]`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </>
      )}
    </div>
  );
}
