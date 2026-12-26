import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Plus,
  Pencil,
  Trash2,
  TrendingUp,
  Wallet,
  CreditCard,
  Users,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  UserCheck,
} from 'lucide-react';
import type {
  NavSection,
  TransactionType,
  UnifiedTransaction,
  WorkspaceData,
} from '../types';
import {
  formatBDT,
  formatBatchTimeRange,
  formatDateRangeLabel,
  formatMonthLabel,
  formatReadableDate,
  formatShortBDT,
  getMonthKey,
  isDateInRange,
  normalizeDateISO,
  todayISO,
} from '../utils/format';
import { loadLocalCourseColors, resolveCourseColor } from '../utils/image';
import { useLanguage } from '../i18n/LanguageContext';
import { DateRangeFilter } from './DateRangeFilter';
import { teacherRunsOnDate } from './TeacherCalendarView';
import { EmptyState } from './ui';
import {
  DashboardNotificationStrip,
  type AppNotificationItem,
} from './NotificationCenter';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function addDaysISO(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function startOfWeekSunISO(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - dt.getDay());
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

const DONUT_COLORS = ['#38BDF8', '#FDBA74', '#4ADE80', '#A78BFA', '#F472B6', '#F87171'];

type PeriodKey = 'today' | 'month' | 'last30' | 'all' | 'custom';

export function DashboardView({
  data,
  transactions,
  notifications = [],
  onNewTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onNavigate,
}: {
  data: WorkspaceData;
  transactions: UnifiedTransaction[];
  notifications?: AppNotificationItem[];
  onNewTransaction: (type?: TransactionType) => void;
  onEditTransaction: (tx: UnifiedTransaction) => void;
  onDeleteTransaction: (tx: UnifiedTransaction) => void;
  onNavigate: (section: NavSection) => void;
}) {
  const { t } = useLanguage();
  const [period, setPeriod] = useState<PeriodKey>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [breakdownMode, setBreakdownMode] = useState<'income' | 'expense'>('income');
  const today = todayISO();
  const [teacherCalDate, setTeacherCalDate] = useState<string>(today);
  const thisMonth = today.slice(0, 7);
  const last30ISO = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  }, []);

  const filteredTx = useMemo(() => {
    return transactions.filter((tx) => {
      if (period === 'all') return true;
      if (period === 'today') return tx.date === today;
      if (period === 'month') return getMonthKey(tx.date) === thisMonth;
      if (period === 'last30') return tx.date >= last30ISO;
      if (period === 'custom') return isDateInRange(tx.date, fromDate, toDate);
      return true;
    });
  }, [transactions, period, today, thisMonth, last30ISO, fromDate, toDate]);

  const stats = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let feeCollection = 0;
    let totalInvoiced = 0;

    filteredTx.forEach((tx) => {
      if (tx.type === 'Income') totalIncome += tx.amount;
      if (tx.type === 'Receive Payment Students Fee Collection') {
        totalIncome += tx.amount;
        feeCollection += tx.amount;
      }
      if (tx.type === 'Expense') totalExpense += tx.amount;
      if (tx.type === 'Invoice') totalInvoiced += tx.amount;
    });

    const runningStudents = data.students.filter((st) => {
      const s = String(st['Student Status'] || '').toLowerCase();
      return s === 'running' || s === 'active' || s === '';
    }).length;

    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      feeCollection,
      totalInvoiced,
      runningStudents,
      govtCount: data.govtreg.length,
    };
  }, [filteredTx, data.students, data.govtreg.length]);

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      { month: string; label: string; income: number; expense: number }
    >();
    const source = period === 'custom' && (fromDate || toDate) ? filteredTx : transactions;
    source.forEach((tx) => {
      const m = getMonthKey(tx.date);
      if (!m) return;
      if (!map.has(m)) {
        map.set(m, {
          month: m,
          label: formatMonthLabel(m),
          income: 0,
          expense: 0,
        });
      }
      const b = map.get(m)!;
      if (
        tx.type === 'Income' ||
        tx.type === 'Receive Payment Students Fee Collection'
      ) {
        b.income += tx.amount;
      }
      if (tx.type === 'Expense') b.expense += tx.amount;
    });
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-8);
  }, [transactions, filteredTx, period, fromDate, toDate]);

  const breakdownData = useMemo(() => {
    const map = new Map<string, number>();
    filteredTx.forEach((tx) => {
      const match =
        breakdownMode === 'expense'
          ? tx.type === 'Expense'
          : tx.type === 'Income' ||
            tx.type === 'Receive Payment Students Fee Collection';
      if (!match) return;
      const key = tx.category || 'Other';
      map.set(key, (map.get(key) || 0) + tx.amount);
    });
    const sorted = Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    const total = sorted.reduce((s, x) => s + x.value, 0);
    return {
      total,
      items: sorted.slice(0, 6).map((item) => ({
        ...item,
        pct: total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0',
      })),
    };
  }, [filteredTx, breakdownMode]);

  const upcomingEndings = useMemo(() => {
    return data.students
      .filter((st) => {
        const end = normalizeDateISO(st['Course Ending Date']);
        return end && end >= today;
      })
      .sort((a, b) =>
        normalizeDateISO(a['Course Ending Date']).localeCompare(
          normalizeDateISO(b['Course Ending Date'])
        )
      )
      .slice(0, 5);
  }, [data.students, today]);

  const teacherWeekDates = useMemo(() => {
    const start = startOfWeekSunISO(teacherCalDate);
    return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  }, [teacherCalDate]);

  const activeTeachers = useMemo(() => {
    return data.teachers.filter(
      (tc) => String(tc.Status || 'Active').toLowerCase() !== 'inactive'
    );
  }, [data.teachers]);

  const selectedDayTeachers = useMemo(() => {
    return activeTeachers
      .filter((tc) => teacherRunsOnDate(tc, teacherCalDate))
      .sort((a, b) =>
        String(a['Batch Start Time'] || '99:99').localeCompare(
          String(b['Batch Start Time'] || '99:99')
        )
      );
  }, [activeTeachers, teacherCalDate]);

  const periodTabs: Array<{ id: PeriodKey; label: string }> = [
    { id: 'today', label: t('today') },
    { id: 'month', label: t('thisMonth') },
    { id: 'last30', label: t('last30') },
    { id: 'all', label: t('allMonths') },
    { id: 'custom', label: t('date.custom') },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row matching reference mockup ("Overall Data" + clean timeframe underline tabs) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t('dash.overallData')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t('brandName')} · BDT (৳)
              {period === 'custom' && (fromDate || toDate) && (
                <span className="ml-1.5 font-medium text-[#2186F5]">
                  · {formatDateRangeLabel(fromDate, toDate)}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              {periodTabs.map((pt) => {
                const active = period === pt.id;
                return (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => setPeriod(pt.id)}
                    className={`pb-1 transition-colors border-b-2 whitespace-nowrap ${
                      active
                        ? 'border-[#2186F5] text-slate-900 dark:text-white font-semibold'
                        : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {pt.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => onNewTransaction('Income')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold shadow-sm whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('addEntry')}
            </button>
          </div>
        </div>

        {period === 'custom' && (
          <div className="flex justify-end">
            <DateRangeFilter
              fromDate={fromDate}
              toDate={toDate}
              onChange={(f, td) => {
                setFromDate(f);
                setToDate(td);
              }}
              showPresets={true}
            />
          </div>
        )}
      </div>

      {/* Live Dashboard Notification Strip */}
      <DashboardNotificationStrip
        panelTitle="Admin Notifications"
        items={notifications}
        maxItems={3}
      />

      {/* 4 Vibrant Gradient KPI Cards matching uploaded dashboard mockup */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('transactions')}
          className="kpi-card-green text-left rounded-2xl p-5 text-white flex items-center justify-between gap-4 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/90">{t('dash.totalIncome')}</p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums truncate">
              {formatShortBDT(stats.totalIncome)}
            </p>
            <p className="mt-1 text-[11px] text-white/85 tabular-nums truncate">
              {formatBDT(stats.totalIncome)}
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-white/25 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('fees')}
          className="kpi-card-blue text-left rounded-2xl p-5 text-white flex items-center justify-between gap-4 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/90">{t('dash.studentFees')}</p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums truncate">
              {formatShortBDT(stats.feeCollection)}
            </p>
            <p className="mt-1 text-[11px] text-white/85 tabular-nums truncate">
              {formatBDT(stats.feeCollection)}
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-white/25 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6 text-white" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('transactions')}
          className="kpi-card-pink text-left rounded-2xl p-5 text-white flex items-center justify-between gap-4 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/90">{t('dash.totalExpense')}</p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums truncate">
              {formatShortBDT(stats.totalExpense)}
            </p>
            <p className="mt-1 text-[11px] text-white/85 tabular-nums truncate">
              {t('dash.netBalance')}: {formatShortBDT(stats.netBalance)}
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-white/25 flex items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6 text-white" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="kpi-card-orange text-left rounded-2xl p-5 text-white flex items-center justify-between gap-4 transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/90">{t('dash.activeStudents')}</p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums">
              {data.students.length}
            </p>
            <p className="mt-1 text-[11px] text-white/85 tabular-nums">
              {stats.runningStudents} active · {stats.govtCount} Govtreg
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-white/25 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6 text-white" />
          </div>
        </button>
      </section>

      {/* Middle 2-Column Charts matching uploaded mockup */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Stacked / Rounded Bar Chart */}
        <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 shadow-sm border border-slate-100 dark:border-slate-800 p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {t('dash.monthlyChart')}
              </h3>
              <div className="flex items-center gap-4 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                  {t('dash.totalIncome')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FDBA74]" />
                  {t('dash.totalExpense')}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[#2186F5] hover:underline whitespace-nowrap"
            >
              {t('dash.fullReport')}
            </button>
          </div>

          {monthlySeries.length === 0 ? (
            <div className="flex-1 flex items-center justify-center min-h-[250px]">
              <EmptyState
                title="No monthly data yet"
                description="Add your first income, expense, fee payment, or invoice entry to generate charts."
                actionLabel={t('addEntry')}
                onAction={() => onNewTransaction('Income')}
              />
            </div>
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlySeries}
                  margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                  barGap={4}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#94a3b8"
                    strokeOpacity={0.18}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatShortBDT(Number(v))}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      formatBDT(Number(val ?? 0)),
                      String(name ?? ''),
                    ]}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="income"
                    name={t('dash.totalIncome')}
                    stackId="cash"
                    fill="#38BDF8"
                    radius={[0, 0, 8, 8]}
                    maxBarSize={18}
                  />
                  <Bar
                    dataKey="expense"
                    name={t('dash.totalExpense')}
                    stackId="cash"
                    fill="#FDBA74"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Elevated Donut Chart Card matching mockup */}
        <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 shadow-lg shadow-slate-200/70 dark:shadow-none border border-slate-100 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {breakdownMode === 'income'
                ? t('dash.incomeBreakdown')
                : t('dash.expenseBreakdown')}
            </h3>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setBreakdownMode('income')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  breakdownMode === 'income'
                    ? 'bg-white dark:bg-slate-900 text-[#2186F5] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {t('dash.incomeBreakdown')}
              </button>
              <button
                type="button"
                onClick={() => setBreakdownMode('expense')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  breakdownMode === 'expense'
                    ? 'bg-white dark:bg-slate-900 text-[#2186F5] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {t('dash.expenseBreakdown')}
              </button>
            </div>
          </div>

          {breakdownData.items.length === 0 ? (
            <div className="flex-1 flex items-center justify-center min-h-[210px] text-xs text-slate-400">
              No {breakdownMode} records in this period.
            </div>
          ) : (
            <>
              <div className="relative h-[200px] w-full my-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={breakdownData.items}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={82}
                      paddingAngle={3}
                      cornerRadius={8}
                    >
                      {breakdownData.items.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatBDT(Number(val ?? 0))}
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#1e293b',
                        borderRadius: '10px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatShortBDT(breakdownData.total)}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {breakdownMode === 'income'
                      ? t('dash.incomeBreakdown')
                      : t('dash.expenseBreakdown')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                {breakdownData.items.slice(0, 3).map((item, idx) => (
                  <div key={item.name} className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      <span
                        className="w-2 h-2 rounded-sm shrink-0"
                        style={{
                          backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                        }}
                      />
                      <span className="truncate">{item.name}</span>
                    </p>
                    <p className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                      {item.pct}%
                    </p>
                    <p className="font-mono text-[11px] text-slate-400 tabular-nums truncate">
                      {formatShortBDT(item.value)}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Bottom Split: Overview of Transactions + Upcoming Courses */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-8 rounded-2xl bg-white dark:bg-slate-900 shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t('dash.recentOverview')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-[#2186F5] hover:underline whitespace-nowrap"
            >
              {t('dash.viewAll')} ({filteredTx.length})
            </button>
          </div>

          {filteredTx.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No transactions recorded"
                description="Use Add Entry to record your first Income, Expense, Student Fee, or Course Invoice."
                actionLabel={t('addEntry')}
                onAction={() => onNewTransaction('Income')}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-400 dark:text-slate-500">
                    <th className="py-3 px-5 font-medium whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium">Party</th>
                    <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                      Amount
                    </th>
                    <th className="py-3 px-5 font-medium text-right whitespace-nowrap">
                      {t('actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredTx.slice(0, 7).map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 px-5 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {formatReadableDate(tx.date)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {tx.category}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {tx.type === 'Receive Payment Students Fee Collection'
                            ? 'Student Fee Collection'
                            : tx.type}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 truncate max-w-[160px]">
                        {tx.party || '—'}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                          tx.type === 'Expense'
                            ? 'text-rose-600 dark:text-rose-400'
                            : tx.type === 'Invoice'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {tx.type === 'Expense' ? '-' : ''}
                        {formatBDT(tx.amount)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label="Edit"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx)}
                            aria-label="Delete"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="xl:col-span-4 rounded-2xl bg-white dark:bg-slate-900 shadow-sm border border-slate-100 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t('dash.upcomingCourses')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2186F5] hover:underline whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Calendar
            </button>
          </div>
          {upcomingEndings.length === 0 ? (
            <p className="text-xs text-slate-400 py-5 text-center">
              No active course end dates upcoming.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingEndings.map((st) => (
                <li key={st.rowIndex} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {st['Student Name']}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {st['Course Category'] || 'Course'} · Ends{' '}
                        {formatReadableDate(st['Course Ending Date'])}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                      {st['Mobile Number'] || '—'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Teacher Batch Calendar inside Active Course Schedule */}
          <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#2186F5] shrink-0" />
                  <span className="truncate">Teacher Batch Calendar</span>
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {formatReadableDate(teacherCalDate)} · {selectedDayTeachers.length}{' '}
                  batch{selectedDayTeachers.length === 1 ? '' : 'es'}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setTeacherCalDate((d) => addDaysISO(d, -7))}
                  title="Previous week"
                  className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherCalDate(today)}
                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherCalDate((d) => addDaysISO(d, 7))}
                  title="Next week"
                  className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 7-day strip */}
            <div className="grid grid-cols-7 gap-1">
              {teacherWeekDates.map((iso, dayIdx) => {
                const count = activeTeachers.filter((tc) =>
                  teacherRunsOnDate(tc, iso)
                ).length;
                const selected = iso === teacherCalDate;
                const isToday = iso === today;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setTeacherCalDate(iso)}
                    className={`rounded-lg py-1.5 px-0.5 flex flex-col items-center gap-0.5 border transition-colors ${
                      selected
                        ? 'bg-[#2186F5] text-white border-[#2186F5] shadow-sm'
                        : isToday
                        ? 'border-[#2186F5]/50 bg-blue-50/70 dark:bg-blue-950/30 text-[#2186F5]'
                        : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 hover:border-blue-300'
                    }`}
                  >
                    <span className="text-[9px] font-semibold uppercase">
                      {WEEKDAY_SHORT[dayIdx].slice(0, 2)}
                    </span>
                    <span className="font-mono text-[11px] font-bold leading-none">
                      {iso.slice(8, 10)}
                    </span>
                    <span
                      className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                        count > 0
                          ? selected
                            ? 'bg-white'
                            : 'bg-emerald-500'
                          : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Selected day teacher batches */}
            {activeTeachers.length === 0 ? (
              <p className="text-[11px] text-slate-400 py-3 text-center">
                No teachers added yet.
              </p>
            ) : selectedDayTeachers.length === 0 ? (
              <p className="text-[11px] text-slate-400 py-3 text-center">
                No teacher batches scheduled on {formatReadableDate(teacherCalDate)}.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                {selectedDayTeachers.map((tc, idx) => {
                  const hex = resolveCourseColor(
                    tc['Assigned Course'] || 'General',
                    data.settings.courseColors,
                    loadLocalCourseColors(),
                    idx
                  );
                  const range = formatBatchTimeRange(
                    tc['Batch Start Time'],
                    tc['Batch End Time']
                  );
                  return (
                    <div
                      key={tc.rowIndex}
                      className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2 flex items-center gap-2.5"
                      style={{ borderLeftWidth: 3, borderLeftColor: hex }}
                    >
                      {tc['Teacher Photo'] ? (
                        <img
                          src={String(tc['Teacher Photo'])}
                          alt={tc['Teacher Name']}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-xs shrink-0">
                          {String(tc['Teacher Name'] || 'T').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {tc['Teacher Name']}
                        </p>
                        <p className="text-[11px] text-teal-700 dark:text-teal-400 font-medium truncate">
                          {tc['Assigned Course'] || 'General Instructor'}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-slate-700 dark:text-slate-200">
                            <Clock className="w-2.5 h-2.5 text-[#2186F5]" />
                            {range || 'Time not set'}
                          </span>
                          {tc['Room / Lab'] && (
                            <span className="inline-flex items-center gap-0.5 truncate">
                              <MapPin className="w-2.5 h-2.5 text-amber-500" />
                              {tc['Room / Lab']}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('teachers')}
              className="w-full text-center text-[11px] font-semibold text-[#2186F5] hover:underline pt-1"
            >
              Manage Teacher Batch Calendar →
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
