import React from 'react';
import { CalendarDays, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { todayISO } from '../utils/format';

function shiftDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function monthStartISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

export function DateRangeFilter({
  fromDate,
  toDate,
  onChange,
  showPresets = false,
  className = '',
}: {
  fromDate: string;
  toDate: string;
  onChange: (from: string, to: string) => void;
  showPresets?: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  const hasRange = Boolean(fromDate || toDate);

  const today = todayISO();

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 shadow-sm no-print ${className}`}
    >
      <CalendarDays className="w-3.5 h-3.5 text-[#2186F5] shrink-0" />

      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
        <span>{t('date.from')}</span>
        <input
          type="date"
          aria-label="From date"
          value={fromDate}
          max={toDate || undefined}
          onChange={(e) => onChange(e.target.value, toDate)}
          className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
      </label>

      <span className="text-slate-300 dark:text-slate-600 text-xs">–</span>

      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
        <span>{t('date.to')}</span>
        <input
          type="date"
          aria-label="To date"
          value={toDate}
          min={fromDate || undefined}
          onChange={(e) => onChange(fromDate, e.target.value)}
          className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
      </label>

      {showPresets && (
        <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-2">
          <button
            type="button"
            onClick={() => onChange(today, today)}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap"
          >
            {t('today')}
          </button>
          <button
            type="button"
            onClick={() => onChange(shiftDaysISO(-6), today)}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap"
          >
            {t('date.last7')}
          </button>
          <button
            type="button"
            onClick={() => onChange(monthStartISO(), today)}
            className="px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap"
          >
            {t('thisMonth')}
          </button>
        </div>
      )}

      {hasRange && (
        <button
          type="button"
          onClick={() => onChange('', '')}
          title={t('date.clear')}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 whitespace-nowrap"
        >
          <X className="w-3 h-3" />
          {t('date.clear')}
        </button>
      )}
    </div>
  );
}
