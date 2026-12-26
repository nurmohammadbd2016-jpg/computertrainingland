import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  ListTodo,
  Plus,
  Search,
  StickyNote,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  User,
  Tag,
  X,
} from 'lucide-react';
import type { SheetTabName, TaskRecord } from '../types';
import { formatReadableDate, todayISO } from '../utils/format';
import { exportRowsToXlsx } from '../utils/xlsx';
import { EmptyState } from './ui';

type SubTab = 'list' | 'calendar';
type CalView = 'month' | 'week' | 'day';

const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'] as const;
const STATUSES = ['Pending', 'In Progress', 'Completed'] as const;
const CATEGORIES = [
  'General',
  'Admission',
  'Fee Collection',
  'Certificate',
  'Govt Registration',
  'Class / Batch',
  'Exam / Quiz',
  'Follow-Up',
  'Office Work',
] as const;

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseISO(iso: string): Date | null {
  const clean = String(iso || '').trim().slice(0, 10);
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return next;
}

function startOfWeek(d: Date): Date {
  return addDays(d, -d.getDay());
}

function formatTime12(timeStr: string): string {
  const raw = String(timeStr || '').trim();
  const m = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return raw;
  const h = Number(m[1]);
  const min = m[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${min} ${suffix}`;
}

function priorityStyle(priority: string): {
  badge: string;
  chip: string;
  dot: string;
  border: string;
} {
  const p = String(priority || 'Normal').toLowerCase();
  if (p === 'urgent') {
    return {
      badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
      chip: 'bg-rose-500 text-white hover:bg-rose-600',
      dot: 'bg-rose-500',
      border: 'border-l-rose-500',
    };
  }
  if (p === 'high') {
    return {
      badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
      chip: 'bg-amber-500 text-white hover:bg-amber-600',
      dot: 'bg-amber-500',
      border: 'border-l-amber-500',
    };
  }
  if (p === 'low') {
    return {
      badge: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      chip: 'bg-slate-500 text-white hover:bg-slate-600',
      dot: 'bg-slate-400',
      border: 'border-l-slate-400',
    };
  }
  return {
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    chip: 'bg-[#2186F5] text-white hover:bg-blue-600',
    dot: 'bg-[#2186F5]',
    border: 'border-l-[#2186F5]',
  };
}

function statusBadge(status: string): string {
  const s = String(status || 'Pending').toLowerCase();
  if (s === 'completed' || s === 'done') {
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  if (s === 'in progress') {
    return 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300';
  }
  return 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
}

function isCompleted(task: TaskRecord): boolean {
  const s = String(task.Status || '').trim().toLowerCase();
  return s === 'completed' || s === 'done';
}

function isOverdue(task: TaskRecord, today: string): boolean {
  if (isCompleted(task)) return false;
  const due = String(task['Due Date'] || '').trim().slice(0, 10);
  return Boolean(due && due < today);
}

function generateTaskId(existing: TaskRecord[]): string {
  let maxNum = 0;
  for (const t of existing) {
    const m = String(t['Task ID'] || '').match(/(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `TSK-${String(maxNum + 1).padStart(4, '0')}`;
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const EMPTY_FORM = {
  'Task ID': '',
  Title: '',
  Note: '',
  Category: 'General',
  Priority: 'Normal',
  Status: 'Pending',
  'Due Date': '',
  'Start Time': '',
  'End Time': '',
  'Assigned To': '',
  'Completed Date': '',
};

export function TasksView({
  tasks,
  currentUser = '',
  onSaveRecord,
  onDeleteRecord,
}: {
  tasks: TaskRecord[];
  currentUser?: string;
  onSaveRecord: (
    sheetName: SheetTabName,
    record: Record<string, unknown>,
    rowIndex?: number
  ) => Promise<void>;
  onDeleteRecord: (sheetName: SheetTabName, rowIndex: number, label: string) => void;
}) {
  const today = todayISO();
  const [subTab, setSubTab] = useState<SubTab>('list');
  const [calView, setCalView] = useState<CalView>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => parseISO(today) || new Date());

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Pending' | 'In Progress' | 'Completed' | 'Overdue'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [form, setForm] = useState<Record<string, string>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyRow, setBusyRow] = useState<number | null>(null);
  const [formError, setFormError] = useState('');

  const categoriesInData = useMemo(() => {
    const set = new Set<string>(CATEGORIES);
    tasks.forEach((t) => {
      const c = String(t.Category || '').trim();
      if (c) set.add(c);
    });
    return Array.from(set);
  }, [tasks]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter(isCompleted).length;
    const inProgress = tasks.filter((t) => String(t.Status || '').toLowerCase() === 'in progress').length;
    const overdue = tasks.filter((t) => isOverdue(t, today)).length;
    const pending = tasks.filter((t) => !isCompleted(t) && String(t.Status || '').toLowerCase() !== 'in progress').length;
    const dueToday = tasks.filter(
      (t) => !isCompleted(t) && String(t['Due Date'] || '').slice(0, 10) === today
    ).length;
    return { total, pending, inProgress, completed, overdue, dueToday };
  }, [tasks, today]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...tasks]
      .filter((t) => {
        if (statusFilter === 'Overdue') {
          if (!isOverdue(t, today)) return false;
        } else if (statusFilter !== 'ALL') {
          if (String(t.Status || 'Pending').toLowerCase() !== statusFilter.toLowerCase()) {
            return false;
          }
        }
        if (priorityFilter !== 'ALL' && String(t.Priority || 'Normal') !== priorityFilter) {
          return false;
        }
        if (categoryFilter !== 'ALL' && String(t.Category || 'General') !== categoryFilter) {
          return false;
        }
        if (q) {
          const hay = [
            t['Task ID'],
            t.Title,
            t.Note,
            t.Category,
            t.Priority,
            t.Status,
            t['Assigned To'],
            t['Due Date'],
          ]
            .map((v) => String(v || '').toLowerCase())
            .join(' ');
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ac = isCompleted(a) ? 1 : 0;
        const bc = isCompleted(b) ? 1 : 0;
        if (ac !== bc) return ac - bc;
        const ad = String(a['Due Date'] || '9999-12-31').slice(0, 10);
        const bd = String(b['Due Date'] || '9999-12-31').slice(0, 10);
        if (ad !== bd) return ad.localeCompare(bd);
        const at = String(a['Start Time'] || '99:99');
        const bt = String(b['Start Time'] || '99:99');
        return at.localeCompare(bt);
      });
  }, [tasks, search, statusFilter, priorityFilter, categoryFilter, today]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskRecord[]>();
    for (const t of tasks) {
      const due = String(t['Due Date'] || '').trim().slice(0, 10);
      if (!due) continue;
      if (!map.has(due)) map.set(due, []);
      map.get(due)!.push(t);
    }
    map.forEach((list) => {
      list.sort((a, b) => String(a['Start Time'] || '99:99').localeCompare(String(b['Start Time'] || '99:99')));
    });
    return map;
  }, [tasks]);

  function openNewTask(prefillDate?: string) {
    setEditingTask(null);
    setFormError('');
    setForm({
      ...EMPTY_FORM,
      'Task ID': generateTaskId(tasks),
      'Due Date': prefillDate || today,
      'Assigned To': currentUser || '',
    });
    setModalOpen(true);
  }

  function openEditTask(task: TaskRecord) {
    setEditingTask(task);
    setFormError('');
    setForm({
      'Task ID': String(task['Task ID'] || ''),
      Title: String(task.Title || ''),
      Note: String(task.Note || ''),
      Category: String(task.Category || 'General'),
      Priority: String(task.Priority || 'Normal'),
      Status: String(task.Status || 'Pending'),
      'Due Date': String(task['Due Date'] || '').slice(0, 10),
      'Start Time': String(task['Start Time'] || ''),
      'End Time': String(task['End Time'] || ''),
      'Assigned To': String(task['Assigned To'] || ''),
      'Completed Date': String(task['Completed Date'] || '').slice(0, 10),
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const title = form.Title.trim();
    if (!title) {
      setFormError('Please enter a task title.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const status = form.Status || 'Pending';
      const completedDate =
        status === 'Completed'
          ? form['Completed Date'] || today
          : '';
      const payload: Record<string, unknown> = {
        'Task ID': form['Task ID'].trim() || generateTaskId(tasks),
        Title: title,
        Note: form.Note.trim(),
        Category: form.Category.trim() || 'General',
        Priority: form.Priority || 'Normal',
        Status: status,
        'Due Date': form['Due Date'].trim(),
        'Start Time': form['Start Time'].trim(),
        'End Time': form['End Time'].trim(),
        'Assigned To': form['Assigned To'].trim(),
        'Completed Date': completedDate,
      };
      await onSaveRecord('Tasks', payload, editingTask?.rowIndex);
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save task.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleComplete(task: TaskRecord) {
    setBusyRow(task.rowIndex);
    try {
      const doneNow = isCompleted(task);
      const payload: Record<string, unknown> = {
        'Task ID': task['Task ID'] || '',
        Title: task.Title || '',
        Note: task.Note || '',
        Category: task.Category || 'General',
        Priority: task.Priority || 'Normal',
        Status: doneNow ? 'Pending' : 'Completed',
        'Due Date': String(task['Due Date'] || '').slice(0, 10),
        'Start Time': task['Start Time'] || '',
        'End Time': task['End Time'] || '',
        'Assigned To': task['Assigned To'] || '',
        'Completed Date': doneNow ? '' : today,
      };
      await onSaveRecord('Tasks', payload, task.rowIndex);
    } finally {
      setBusyRow(null);
    }
  }

  function exportCsv() {
    const headers = [
      'Task ID',
      'Title',
      'Category',
      'Priority',
      'Status',
      'Due Date',
      'Start Time',
      'End Time',
      'Assigned To',
      'Completed Date',
      'Note',
    ];
    const lines = [
      headers.join(','),
      ...filteredTasks.map((t) =>
        headers.map((h) => escapeCsvCell((t as unknown as Record<string, unknown>)[h])).join(',')
      ),
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tasks-todo-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportXlsx() {
    const rows = filteredTasks.map((t) => ({
      'Task ID': t['Task ID'] || '',
      Title: t.Title || '',
      Category: t.Category || 'General',
      Priority: t.Priority || 'Normal',
      Status: t.Status || 'Pending',
      'Due Date': String(t['Due Date'] || '').slice(0, 10),
      'Start Time': t['Start Time'] || '',
      'End Time': t['End Time'] || '',
      'Assigned To': t['Assigned To'] || '',
      'Completed Date': String(t['Completed Date'] || '').slice(0, 10),
      Note: t.Note || '',
    }));
    exportRowsToXlsx(`tasks-todo-${today}.xlsx`, 'Tasks', rows);
  }

  // Calendar navigation helpers
  function shiftCalendar(dir: -1 | 1) {
    if (calView === 'month') {
      setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() + dir, 1));
    } else if (calView === 'week') {
      setCursorDate(addDays(cursorDate, dir * 7));
    } else {
      setCursorDate(addDays(cursorDate, dir));
    }
  }

  function goToday() {
    setCursorDate(parseISO(today) || new Date());
  }

  // Build month grid (6 weeks x 7 days)
  const monthDays = useMemo(() => {
    const first = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
    const gridStart = startOfWeek(first);
    const cells: Date[] = [];
    for (let i = 0; i < 42; i++) cells.push(addDays(gridStart, i));
    return cells;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const s = startOfWeek(cursorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(s, i));
  }, [cursorDate]);

  const cursorISO = toISO(cursorDate);
  const calendarLabel =
    calView === 'month'
      ? `${MONTH_NAMES[cursorDate.getMonth()]} ${cursorDate.getFullYear()}`
      : calView === 'week'
      ? `${formatReadableDate(toISO(weekDays[0]))} – ${formatReadableDate(toISO(weekDays[6]))}`
      : formatReadableDate(cursorISO);

  const dayTasks = tasksByDate.get(cursorISO) || [];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#47AEFF] to-[#2487F6] text-white flex items-center justify-center shadow-sm">
              <ListTodo className="w-5 h-5" />
            </span>
            Tasks To-Do &amp; Calendar
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Organize daily tasks with detailed notes and schedule them on a dedicated Month / Week / Day task calendar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredTasks.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={exportXlsx}
            disabled={filteredTasks.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export XLSX
          </button>
          <button
            type="button"
            onClick={() => openNewTask(subTab === 'calendar' ? cursorISO : today)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2186F5] hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Task
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Tasks', value: stats.total, tone: 'text-slate-900 dark:text-white' },
          { label: 'Due Today', value: stats.dueToday, tone: 'text-[#2186F5] dark:text-sky-400' },
          { label: 'Pending', value: stats.pending, tone: 'text-amber-600 dark:text-amber-400' },
          { label: 'In Progress', value: stats.inProgress, tone: 'text-sky-600 dark:text-sky-400' },
          { label: 'Completed', value: stats.completed, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Overdue', value: stats.overdue, tone: 'text-rose-600 dark:text-rose-400' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 shadow-xs"
          >
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {kpi.label}
            </p>
            <p className={`text-2xl font-display font-bold tabular-nums mt-0.5 ${kpi.tone}`}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <button
            type="button"
            onClick={() => setSubTab('list')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'list'
                ? 'bg-[#2186F5] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ListTodo className="w-3.5 h-3.5" />
            To-Do List &amp; Notes
          </button>
          <button
            type="button"
            onClick={() => setSubTab('calendar')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'calendar'
                ? 'bg-[#2186F5] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Task Calendar
          </button>
        </div>

        {subTab === 'calendar' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {(['month', 'week', 'day'] as CalView[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCalView(mode)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                    calView === mode
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-1.5 py-1">
              <button
                type="button"
                onClick={() => shiftCalendar(-1)}
                aria-label="Previous period"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="px-2.5 py-1 text-xs font-semibold text-[#2186F5] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg"
              >
                Today
              </button>
              <span className="px-2 text-xs font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                {calendarLabel}
              </span>
              <button
                type="button"
                onClick={() => shiftCalendar(1)}
                aria-label="Next period"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* TO-DO LIST VIEW */}
      {subTab === 'list' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, note, assigned person, ID..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2186F5]/40"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as 'ALL' | 'Pending' | 'In Progress' | 'Completed' | 'Overdue'
                  )
                }
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Overdue">Overdue</option>
              </select>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">All Priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">All Categories</option>
                {categoriesInData.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <EmptyState
              title={tasks.length === 0 ? 'No tasks yet' : 'No matching tasks'}
              description={
                tasks.length === 0
                  ? 'Create your first task with a note and due date to track it on the Task Calendar.'
                  : 'Try adjusting your search or filter selections.'
              }
              actionLabel="Add Task"
              onAction={() => openNewTask(today)}
            />
          ) : (
            <div className="space-y-3">
              {filteredTasks.map((task) => {
                const done = isCompleted(task);
                const overdue = isOverdue(task, today);
                const ps = priorityStyle(task.Priority);
                const due = String(task['Due Date'] || '').slice(0, 10);
                return (
                  <div
                    key={`${task.rowIndex}-${task['Task ID']}`}
                    className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-4 ${ps.border} p-4 shadow-xs transition-all hover:shadow-sm ${
                      done ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        disabled={busyRow === task.rowIndex}
                        onClick={() => handleToggleComplete(task)}
                        aria-label={done ? 'Mark as pending' : 'Mark as completed'}
                        className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600 disabled:opacity-50 transition-colors"
                      >
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3
                                className={`text-sm font-bold ${
                                  done
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {task.Title}
                              </h3>
                              {task['Task ID'] && (
                                <span className="font-mono text-[10px] font-semibold text-slate-400">
                                  {task['Task ID']}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${ps.badge}`}>
                              {task.Priority || 'Normal'}
                            </span>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${statusBadge(task.Status)}`}>
                              {task.Status || 'Pending'}
                            </span>
                            {overdue && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white">
                                <AlertTriangle className="w-3 h-3" />
                                Overdue
                              </span>
                            )}
                          </div>
                        </div>

                        {task.Note && (
                          <div className="rounded-xl bg-amber-50/70 dark:bg-slate-800/70 border border-amber-100 dark:border-slate-700 px-3 py-2 flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                            <StickyNote className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                            <p className="whitespace-pre-wrap break-words leading-relaxed">{task.Note}</p>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                            {due && (
                              <button
                                type="button"
                                onClick={() => {
                                  const d = parseISO(due);
                                  if (d) {
                                    setCursorDate(d);
                                    setCalView('day');
                                    setSubTab('calendar');
                                  }
                                }}
                                className={`inline-flex items-center gap-1 font-medium hover:underline ${
                                  overdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''
                                }`}
                              >
                                <CalendarDays className="w-3.5 h-3.5" />
                                {formatReadableDate(due)}
                              </button>
                            )}
                            {(task['Start Time'] || task['End Time']) && (
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Clock className="w-3.5 h-3.5" />
                                {task['Start Time'] ? formatTime12(task['Start Time']) : ''}
                                {task['End Time'] ? ` – ${formatTime12(task['End Time'])}` : ''}
                              </span>
                            )}
                            {task.Category && (
                              <span className="inline-flex items-center gap-1">
                                <Tag className="w-3.5 h-3.5" />
                                {task.Category}
                              </span>
                            )}
                            {task['Assigned To'] && (
                              <span className="inline-flex items-center gap-1">
                                <User className="w-3.5 h-3.5" />
                                {task['Assigned To']}
                              </span>
                            )}
                            {done && task['Completed Date'] && (
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                Done {formatReadableDate(String(task['Completed Date']).slice(0, 10))}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditTask(task)}
                              aria-label="Edit task"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#2186F5] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onDeleteRecord(
                                  'Tasks',
                                  task.rowIndex,
                                  `task "${task.Title}"`
                                )
                              }
                              aria-label="Delete task"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TASK CALENDAR VIEW */}
      {subTab === 'calendar' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          {calView === 'month' && (
            <div>
              <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                {DAY_NAMES.map((day) => (
                  <div
                    key={day}
                    className="py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
                {monthDays.map((d) => {
                  const iso = toISO(d);
                  const inMonth = d.getMonth() === cursorDate.getMonth();
                  const isToday = iso === today;
                  const dayItems = tasksByDate.get(iso) || [];
                  return (
                    <div
                      key={iso}
                      className={`min-h-[108px] p-1.5 sm:p-2 flex flex-col gap-1 transition-colors ${
                        inMonth
                          ? 'bg-white dark:bg-slate-900'
                          : 'bg-slate-50/70 dark:bg-slate-900/50 text-slate-400'
                      } ${isToday ? 'ring-2 ring-inset ring-[#2186F5]/60 bg-blue-50/30 dark:bg-blue-950/20' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setCursorDate(d);
                            setCalView('day');
                          }}
                          className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday
                              ? 'bg-[#2186F5] text-white'
                              : inMonth
                              ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              : 'text-slate-400'
                          }`}
                        >
                          {d.getDate()}
                        </button>
                        <button
                          type="button"
                          onClick={() => openNewTask(iso)}
                          title={`Add task for ${iso}`}
                          className="p-0.5 rounded text-slate-300 hover:text-[#2186F5] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1 overflow-hidden">
                        {dayItems.slice(0, 3).map((item) => {
                          const done = isCompleted(item);
                          const ps = priorityStyle(item.Priority);
                          return (
                            <button
                              key={`${item.rowIndex}-${item['Task ID']}`}
                              type="button"
                              onClick={() => openEditTask(item)}
                              title={`${item.Title}${item.Note ? ` — ${item.Note}` : ''}`}
                              className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-semibold truncate transition-opacity ${
                                done
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 line-through opacity-80'
                                  : ps.chip
                              }`}
                            >
                              {item['Start Time'] ? `${item['Start Time']} ` : ''}
                              {item.Title}
                            </button>
                          );
                        })}
                        {dayItems.length > 3 && (
                          <button
                            type="button"
                            onClick={() => {
                              setCursorDate(d);
                              setCalView('day');
                            }}
                            className="w-full text-left px-1.5 text-[10px] font-bold text-[#2186F5] hover:underline"
                          >
                            +{dayItems.length - 3} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {calView === 'week' && (
            <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
              {weekDays.map((d) => {
                const iso = toISO(d);
                const isToday = iso === today;
                const items = tasksByDate.get(iso) || [];
                return (
                  <div
                    key={iso}
                    className={`min-h-[260px] flex flex-col ${
                      isToday ? 'bg-blue-50/30 dark:bg-blue-950/15' : ''
                    }`}
                  >
                    <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">
                          {DAY_NAMES[d.getDay()]}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setCursorDate(d);
                            setCalView('day');
                          }}
                          className={`text-sm font-bold ${
                            isToday ? 'text-[#2186F5]' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {d.getDate()} {MONTH_NAMES[d.getMonth()].slice(0, 3)}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => openNewTask(iso)}
                        className="p-1 rounded-lg text-slate-400 hover:text-[#2186F5] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                        title={`Add task on ${iso}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-2 space-y-2 flex-1">
                      {items.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic text-center py-6">
                          No tasks
                        </p>
                      ) : (
                        items.map((item) => {
                          const done = isCompleted(item);
                          const ps = priorityStyle(item.Priority);
                          return (
                            <div
                              key={`${item.rowIndex}-${item['Task ID']}`}
                              className={`rounded-xl border border-slate-200 dark:border-slate-700 border-l-4 ${ps.border} bg-white dark:bg-slate-800 p-2 space-y-1 cursor-pointer hover:shadow-sm ${
                                done ? 'opacity-70' : ''
                              }`}
                              onClick={() => openEditTask(item)}
                            >
                              <div className="flex items-start gap-1.5">
                                <span
                                  className={`w-2 h-2 rounded-full mt-1 shrink-0 ${
                                    done ? 'bg-emerald-500' : ps.dot
                                  }`}
                                />
                                <p
                                  className={`text-xs font-bold leading-snug ${
                                    done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                                  }`}
                                >
                                  {item.Title}
                                </p>
                              </div>
                              {item['Start Time'] && (
                                <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                  {formatTime12(item['Start Time'])}
                                  {item['End Time'] ? `–${formatTime12(item['End Time'])}` : ''}
                                </p>
                              )}
                              {item.Note && (
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2">
                                  {item.Note}
                                </p>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {calView === 'day' && (
            <div className="p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {DAY_NAMES[cursorDate.getDay()]}, {formatReadableDate(cursorISO)}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {dayTasks.length} scheduled task{dayTasks.length === 1 ? '' : 's'} for this day
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openNewTask(cursorISO)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2186F5] hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Task This Day
                </button>
              </div>

              {dayTasks.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  No tasks scheduled on {formatReadableDate(cursorISO)}. Click &ldquo;Add Task This Day&rdquo; to schedule one.
                </div>
              ) : (
                <div className="space-y-3">
                  {dayTasks.map((task) => {
                    const done = isCompleted(task);
                    const ps = priorityStyle(task.Priority);
                    return (
                      <div
                        key={`${task.rowIndex}-${task['Task ID']}`}
                        className={`rounded-xl border border-slate-200 dark:border-slate-700 border-l-4 ${ps.border} bg-slate-50/70 dark:bg-slate-800/50 p-4 flex items-start gap-3`}
                      >
                        <button
                          type="button"
                          disabled={busyRow === task.rowIndex}
                          onClick={() => handleToggleComplete(task)}
                          className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600"
                        >
                          {done ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p
                              className={`text-sm font-bold ${
                                done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {task.Title}
                            </p>
                            <div className="flex items-center gap-1.5">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${ps.badge}`}>
                                {task.Priority || 'Normal'}
                              </span>
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${statusBadge(task.Status)}`}>
                                {task.Status || 'Pending'}
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                            {(task['Start Time'] || task['End Time']) && (
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Clock className="w-3.5 h-3.5" />
                                {task['Start Time'] ? formatTime12(task['Start Time']) : ''}
                                {task['End Time'] ? ` – ${formatTime12(task['End Time'])}` : ''}
                              </span>
                            )}
                            {task.Category && <span>{task.Category}</span>}
                            {task['Assigned To'] && <span>Assigned: {task['Assigned To']}</span>}
                          </div>
                          {task.Note && (
                            <p className="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 whitespace-pre-wrap">
                              {task.Note}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditTask(task)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2186F5] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onDeleteRecord('Tasks', task.rowIndex, `task "${task.Title}"`)
                            }
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Legend */}
          <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Priority:</span>
            {PRIORITIES.map((p) => (
              <span key={p} className="inline-flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${priorityStyle(p).dot}`} />
                {p}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Completed
            </span>
          </div>
        </div>
      )}

      {/* Add / Edit Task Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3
                  id="task-modal-title"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  {editingTask ? 'Edit Task & Note' : 'Add New Task & Note'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Saved directly to the Tasks tab in your Google Sheet and synced with the Task Calendar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Task Title *
              </label>
              <input
                type="text"
                required
                value={form.Title}
                onChange={(e) => setForm((f) => ({ ...f, Title: e.target.value }))}
                placeholder="e.g. Call Govt batch students for admit card"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Task ID
              </label>
              <input
                type="text"
                value={form['Task ID']}
                onChange={(e) => setForm((f) => ({ ...f, 'Task ID': e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm font-mono text-slate-700 dark:text-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Note / Details
            </label>
            <textarea
              rows={3}
              value={form.Note}
              onChange={(e) => setForm((f) => ({ ...f, Note: e.target.value }))}
              placeholder="Write instructions, checklist, contact details, or reminders..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={form['Due Date']}
                onChange={(e) => setForm((f) => ({ ...f, 'Due Date': e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Start Time
              </label>
              <input
                type="time"
                value={form['Start Time']}
                onChange={(e) => setForm((f) => ({ ...f, 'Start Time': e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                End Time
              </label>
              <input
                type="time"
                value={form['End Time']}
                onChange={(e) => setForm((f) => ({ ...f, 'End Time': e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={form.Category}
                onChange={(e) => setForm((f) => ({ ...f, Category: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                {categoriesInData.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Priority
              </label>
              <select
                value={form.Priority}
                onChange={(e) => setForm((f) => ({ ...f, Priority: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={form.Status}
                onChange={(e) => setForm((f) => ({ ...f, Status: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Assigned To
              </label>
              <input
                type="text"
                value={form['Assigned To']}
                onChange={(e) => setForm((f) => ({ ...f, 'Assigned To': e.target.value }))}
                placeholder="Name or role"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Completed Date
              </label>
              <input
                type="date"
                value={form['Completed Date']}
                onChange={(e) => setForm((f) => ({ ...f, 'Completed Date': e.target.value }))}
                disabled={form.Status !== 'Completed'}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#2186F5] hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingTask ? 'Update Task' : 'Save Task'}
            </button>
          </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
