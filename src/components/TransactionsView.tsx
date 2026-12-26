import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { TransactionType, UnifiedTransaction } from '../types';
import {
  csvEscape,
  downloadTextFile,
  formatBDT,
  formatMonthLabel,
  formatReadableDate,
  getMonthKey,
  isDateInRange,
} from '../utils/format';
import { DateRangeFilter } from './DateRangeFilter';
import { EmptyState, inputClass } from './ui';

export function TransactionsView({
  transactions,
  onNewTransaction,
  onEditTransaction,
  onDeleteTransaction,
}: {
  transactions: UnifiedTransaction[];
  onNewTransaction: (type?: TransactionType) => void;
  onEditTransaction: (tx: UnifiedTransaction) => void;
  onDeleteTransaction: (tx: UnifiedTransaction) => void;
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TransactionType>('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const months = useMemo(() => {
    const s = new Set<string>();
    transactions.forEach((tx) => {
      const m = getMonthKey(tx.date);
      if (m) s.add(m);
    });
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (monthFilter !== 'ALL' && getMonthKey(tx.date) !== monthFilter) {
        return false;
      }
      if (!isDateInRange(tx.date, fromDate, toDate)) return false;
      if (!q) return true;
      return (
        tx.category.toLowerCase().includes(q) ||
        tx.party.toLowerCase().includes(q) ||
        tx.recipientNo.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        tx.type.toLowerCase().includes(q)
      );
    });
  }, [transactions, search, typeFilter, monthFilter, fromDate, toDate]);

  const filteredTotal = useMemo(() => {
    return filtered.reduce((acc, tx) => {
      if (tx.type === 'Expense') return acc - tx.amount;
      return acc + tx.amount;
    }, 0);
  }, [filtered]);

  function handleExportCsv() {
    const headers = [
      'Date',
      'Type',
      'Category / Course',
      'Party / Student',
      'Recipient / Mobile No',
      'Amount (BDT)',
      'Note',
    ];
    const rows = filtered.map((tx) =>
      [
        tx.date,
        tx.type,
        tx.category,
        tx.party,
        tx.recipientNo,
        tx.amount,
        tx.note,
      ]
        .map(csvEscape)
        .join(',')
    );
    downloadTextFile(
      `hisabdesk-transactions-${monthFilter.toLowerCase()}.csv`,
      [headers.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            All Transactions
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} entries · Filtered net:{' '}
            <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
              {formatBDT(filteredTotal)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onNewTransaction(typeFilter === 'ALL' ? 'Income' : typeFilter)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-teal-700 hover:bg-teal-800 text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg">
            {(
              [
                ['ALL', 'All'],
                ['Income', 'Income'],
                ['Expense', 'Expense'],
                ['Receive Payment Students Fee Collection', 'Student Fee Collection'],
                ['Invoice', 'Invoice'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === val
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search category, name, note…"
                className={`${inputClass} pl-8 py-1.5 text-xs`}
              />
            </div>
            <select
              aria-label="Filter transactions by month"
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                if (e.target.value !== 'ALL') {
                  setFromDate('');
                  setToDate('');
                }
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="ALL">All Months</option>
              {months.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <DateRangeFilter
          fromDate={fromDate}
          toDate={toDate}
          onChange={(f, td) => {
            setFromDate(f);
            setToDate(td);
            if (f || td) setMonthFilter('ALL');
          }}
          showPresets={true}
        />
      </div>

      {/* Table */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No matching transactions"
              description="Try clearing your filters or record a new Income, Expense, Fee Payment, or Invoice entry."
              actionLabel="Add Entry"
              onAction={() => onNewTransaction('Income')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Type</th>
                  <th className="py-3 px-4 font-medium">Category / Course</th>
                  <th className="py-3 px-4 font-medium">Party / Contact</th>
                  <th className="py-3 px-4 font-medium">Note</th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                    Amount (BDT)
                  </th>
                  <th className="py-3 px-5 font-medium text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3 px-5 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {formatReadableDate(tx.date)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {tx.type === 'Receive Payment Students Fee Collection'
                        ? 'Student Fee Collection'
                        : tx.type}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-900 dark:text-slate-100">
                      {tx.category}
                      {tx.invoiceRef && (
                        <span className="ml-2 font-mono text-[11px] font-normal text-slate-400">
                          {tx.invoiceRef}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <p>{tx.party || '—'}</p>
                      {tx.recipientNo && (
                        <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                          {tx.recipientNo}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                      {tx.note || '—'}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'Expense'
                          ? 'text-red-600 dark:text-red-400'
                          : tx.type === 'Invoice'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-teal-700 dark:text-teal-400'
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
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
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
    </div>
  );
}
