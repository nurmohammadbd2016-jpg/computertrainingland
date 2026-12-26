import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, Printer, Search, Trash2, Wallet, User } from 'lucide-react';
import type {
  InvoiceGroup,
  StudentRecord,
  TransactionType,
  UnifiedTransaction,
} from '../types';
import {
  formatBDT,
  formatReadableDate,
  isDateInRange,
  todayISO,
} from '../utils/format';
import { BRAND_LOGO_URL } from '../utils/image';
import { useLanguage } from '../i18n/LanguageContext';
import { DateRangeFilter } from './DateRangeFilter';
import {
  AuthorizedSignatureBlock,
  clearReceiptCustomNoteForKey,
  ExportPdfButton,
  getReceiptCustomNote,
  getReceiptCustomNoteForKey,
  hasIndividualReceiptNote,
  ReceiptCustomNote,
  ReceiptFooterAddress,
  ReceiptWatermark,
  saveReceiptCustomNoteForKey,
} from './ReceiptChrome';
import { EmptyState, inputClass } from './ui';

export function FeesView({
  students,
  transactions,
  invoiceGroups,
  onNewTransaction,
  onCollectInvoiceRef,
  onEditTransaction,
  onDeleteTransaction,
}: {
  students: StudentRecord[];
  transactions: UnifiedTransaction[];
  invoiceGroups: InvoiceGroup[];
  onNewTransaction: (type?: TransactionType) => void;
  onCollectInvoiceRef: (invoiceRef: string) => void;
  onEditTransaction: (tx: UnifiedTransaction) => void;
  onDeleteTransaction: (tx: UnifiedTransaction) => void;
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'groups' | 'receipt' | 'fees' | 'invoices'>('groups');
  const [selectedStudentKey, setSelectedStudentKey] = useState('');
  const [receiptSearch, setReceiptSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [customReceiptNote, setCustomReceiptNote] = useState<string>('');
  const [hasCustomOverride, setHasCustomOverride] = useState(false);
  const receiptRef = useRef<HTMLElement>(null);

  const filteredGroups = useMemo(
    () => invoiceGroups.filter((g) => isDateInRange(g.date, fromDate, toDate)),
    [invoiceGroups, fromDate, toDate]
  );

  const feePayments = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          tx.type === 'Receive Payment Students Fee Collection' &&
          isDateInRange(tx.date, fromDate, toDate)
      ),
    [transactions, fromDate, toDate]
  );

  const invoiceRows = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.type === 'Invoice' && isDateInRange(tx.date, fromDate, toDate)
      ),
    [transactions, fromDate, toDate]
  );

  const totalCollected = useMemo(
    () => feePayments.reduce((s, t) => s + t.amount, 0),
    [feePayments]
  );
  const totalInvoiced = useMemo(
    () => filteredGroups.reduce((s, g) => s + g.totalBilled, 0),
    [filteredGroups]
  );
  const outstanding = useMemo(
    () => filteredGroups.reduce((s, g) => s + g.totalDue, 0),
    [filteredGroups]
  );

  // Build unique student directory for printable fee receipts
  const studentOptions = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        studentId: string;
        mobile: string;
        course: string;
        photo: string;
        address: string;
      }
    >();
    students.forEach((s) => {
      const name = String(s['Student Name'] || '').trim();
      if (!name) return;
      const key = (s['Student ID'] || name).toLowerCase();
      map.set(key, {
        key,
        name,
        studentId: String(s['Student ID'] || ''),
        mobile: String(s['Mobile Number'] || ''),
        course: String(s['Course Category'] || ''),
        photo: String(s['Student Photo'] || ''),
        address: String(s.Address || ''),
      });
    });
    invoiceGroups.forEach((g) => {
      const name = g.studentName.trim();
      if (!name) return;
      const key = (g.studentId || name).toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          key,
          name,
          studentId: g.studentId,
          mobile: g.mobileNumber,
          course: g.items.map((i) => i.courseName).join(', '),
          photo: '',
          address: '',
        });
      }
    });
    feePayments.forEach((p) => {
      const name = p.party.trim();
      if (!name || name === '—') return;
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          key,
          name,
          studentId: '',
          mobile: p.recipientNo,
          course: p.category,
          photo: '',
          address: '',
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [students, invoiceGroups, feePayments]);

  const filteredStudentOptions = useMemo(() => {
    const q = receiptSearch.trim().toLowerCase();
    if (!q) return studentOptions;
    return studentOptions.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.mobile.toLowerCase().includes(q)
    );
  }, [studentOptions, receiptSearch]);

  const activeStudent = useMemo(() => {
    if (!selectedStudentKey) return studentOptions[0] || null;
    return studentOptions.find((s) => s.key === selectedStudentKey) || null;
  }, [studentOptions, selectedStudentKey]);

  const activeReceiptKey = activeStudent
    ? `student:${activeStudent.studentId || activeStudent.key}`
    : '';

  useEffect(() => {
    setCustomReceiptNote(getReceiptCustomNoteForKey(activeReceiptKey));
    setHasCustomOverride(hasIndividualReceiptNote(activeReceiptKey));
  }, [activeReceiptKey]);

  const activeLedger = useMemo(() => {
    if (!activeStudent) return { invoices: [], payments: [], billed: 0, paid: 0, due: 0 };
    const nameL = activeStudent.name.toLowerCase();
    const idL = activeStudent.studentId.toLowerCase();
    const mobL = activeStudent.mobile.toLowerCase();

    const matchedGroups = filteredGroups.filter(
      (g) =>
        (idL && g.studentId.toLowerCase() === idL) ||
        g.studentName.toLowerCase() === nameL ||
        (mobL && g.mobileNumber.toLowerCase() === mobL)
    );
    const refSet = new Set(matchedGroups.map((g) => g.invoiceRef.toLowerCase()));

    const matchedPayments = feePayments.filter((p) => {
      if (p.invoiceRef && refSet.has(p.invoiceRef.toLowerCase())) return true;
      if (p.party.toLowerCase() === nameL) return true;
      if (mobL && p.recipientNo.toLowerCase() === mobL) return true;
      return false;
    });

    const billed = matchedGroups.reduce((s, g) => s + g.totalBilled, 0);
    const paid = matchedPayments.reduce((s, p) => s + p.amount, 0);
    return {
      invoices: matchedGroups,
      payments: matchedPayments.sort((a, b) => a.date.localeCompare(b.date)),
      billed,
      paid,
      due: Math.max(0, billed - paid),
    };
  }, [activeStudent, filteredGroups, feePayments]);

  function openReceiptForStudent(studentId: string, studentName: string) {
    const key = (studentId || studentName).toLowerCase();
    setSelectedStudentKey(key);
    setTab('receipt');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t('fee.title')}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Individual student transaction history, printable fee receipts, and invoice due tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNewTransaction('Invoice')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New Multi-Item Invoice
          </button>
          <button
            type="button"
            onClick={() =>
              onNewTransaction('Receive Payment Students Fee Collection')
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Receive Fee Collection
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden no-print">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Invoiced</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatBDT(totalInvoiced)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredGroups.length} invoice groups ({invoiceRows.length} items)
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Fees Collected</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatBDT(totalCollected)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {feePayments.length} payment receipts
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Due</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {formatBDT(outstanding)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Remaining balance across invoices
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setTab('groups')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === 'groups'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t('fee.invoicesDues')} ({filteredGroups.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('receipt')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === 'receipt'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t('fee.studentReceipt')}
          </button>
          <button
            type="button"
            onClick={() => setTab('fees')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === 'fees'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t('fee.receiptsList')} ({feePayments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('invoices')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === 'invoices'
                ? 'bg-white dark:bg-slate-800 text-[#2186F5] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t('fee.lineItems')} ({invoiceRows.length})
          </button>
        </div>

        <DateRangeFilter
          fromDate={fromDate}
          toDate={toDate}
          onChange={(f, td) => {
            setFromDate(f);
            setToDate(td);
          }}
        />
      </div>

      {/* PRINTABLE INDIVIDUAL STUDENT RECEIPT TAB */}
      {tab === 'receipt' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={receiptSearch}
                  onChange={(e) => setReceiptSearch(e.target.value)}
                  placeholder="Search student name / mobile…"
                  className={`${inputClass} pl-8 py-1.5 text-xs`}
                />
              </div>
              <select
                value={activeStudent?.key || ''}
                onChange={(e) => setSelectedStudentKey(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 min-w-[220px]"
              >
                {filteredStudentOptions.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.name}
                    {s.studentId ? ` (${s.studentId})` : ''}
                    {s.mobile ? ` · ${s.mobile}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ExportPdfButton
                targetRef={receiptRef}
                filename={`Receipt-${activeStudent?.studentId || activeStudent?.name || 'student'}-${todayISO()}.pdf`}
                disabled={!activeStudent}
                orientation="portrait"
              />
              <button
                type="button"
                disabled={!activeStudent}
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                {t('fee.printReceipt')}
              </button>
            </div>
          </div>

          {activeStudent && (
            <div className="no-print max-w-3xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <label
                htmlFor="custom-receipt-note"
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0"
              >
                Note for {activeStudent.name}&apos;s Receipt:
              </label>
              <input
                id="custom-receipt-note"
                type="text"
                value={customReceiptNote}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomReceiptNote(val);
                  saveReceiptCustomNoteForKey(activeReceiptKey, val);
                  setHasCustomOverride(true);
                }}
                placeholder="Write a custom note for this student's receipt…"
                className={`${inputClass} py-1.5 text-xs flex-1`}
              />
              <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                {customReceiptNote && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomReceiptNote('');
                      saveReceiptCustomNoteForKey(activeReceiptKey, '');
                      setHasCustomOverride(true);
                    }}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
                  >
                    Clear
                  </button>
                )}
                {hasCustomOverride && (
                  <button
                    type="button"
                    onClick={() => {
                      clearReceiptCustomNoteForKey(activeReceiptKey);
                      setCustomReceiptNote(getReceiptCustomNote());
                      setHasCustomOverride(false);
                    }}
                    className="text-[11px] font-medium text-blue-600 hover:underline"
                  >
                    Use Default
                  </button>
                )}
              </div>
            </div>
          )}

          {!activeStudent ? (
            <EmptyState
              title="No students found"
              description="Add a student or record a fee payment to generate a printable receipt."
            />
          ) : (
            <article
              ref={receiptRef}
              className="print-sheet relative overflow-hidden max-w-3xl mx-auto rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-sm p-6 sm:p-10 space-y-6"
            >
              <ReceiptWatermark sizeClass="w-80 h-80 sm:w-96 sm:h-96" opacityClass="opacity-[0.08]" />
              {/* Receipt Header */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pb-5 border-b-2 border-[#2186F5]">
                <div className="flex items-center gap-3.5">
                  <img
                    src={BRAND_LOGO_URL}
                    alt="Computer Training Land"
                    className="w-16 h-16 object-contain rounded-lg border border-slate-200 p-1 bg-white"
                  />
                  <div>
                    <h3 className="font-display text-xl font-bold text-slate-900">
                      Computer Training Land
                    </h3>
                    <p className="text-xs text-slate-500">
                      Student Fee Receipt &amp; Transaction Statement
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <p className="font-semibold text-[#2186F5]">OFFICIAL RECEIPT</p>
                  <p className="font-mono text-slate-600 mt-0.5">
                    Date: {formatReadableDate(todayISO())}
                  </p>
                </div>
              </div>

              {/* Student Details */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50/90 border border-slate-200">
                <div className="flex items-center gap-3.5">
                  {activeStudent.photo ? (
                    <img
                      src={activeStudent.photo}
                      alt={activeStudent.name}
                      className="w-14 h-14 rounded-lg object-cover border border-slate-300"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                      <User className="w-6 h-6" />
                    </div>
                  )}
                  <div className="text-xs space-y-0.5">
                    <p className="text-sm font-bold text-slate-900">
                      {activeStudent.name}
                    </p>
                    {activeStudent.studentId && (
                      <p className="font-mono text-slate-600">
                        ID: {activeStudent.studentId}
                      </p>
                    )}
                    {activeStudent.course && (
                      <p className="text-slate-600">Course: {activeStudent.course}</p>
                    )}
                    {activeStudent.mobile && (
                      <p className="font-mono text-slate-600">
                        Mobile: {activeStudent.mobile}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 text-right text-xs">
                  <div>
                    <p className="text-slate-500">Total Billed</p>
                    <p className="font-mono font-bold text-slate-900 text-sm">
                      {formatBDT(activeLedger.billed)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Total Paid</p>
                    <p className="font-mono font-bold text-emerald-700 text-sm">
                      {formatBDT(activeLedger.paid)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Due</p>
                    <p className="font-mono font-bold text-amber-700 text-sm">
                      {formatBDT(activeLedger.due)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Invoiced Courses */}
              {activeLedger.invoices.length > 0 && (
                <div className="relative z-10">
                  <h4 className="text-xs font-bold text-slate-700 mb-2">
                    Invoiced Courses
                  </h4>
                  <table className="w-full text-left border-collapse text-xs border border-slate-200">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600">
                        <th className="py-2 px-3 border-b border-slate-200">Ref</th>
                        <th className="py-2 px-3 border-b border-slate-200">Course</th>
                        <th className="py-2 px-3 border-b border-slate-200 text-right">Qty</th>
                        <th className="py-2 px-3 border-b border-slate-200 text-right">Discount</th>
                        <th className="py-2 px-3 border-b border-slate-200 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeLedger.invoices.flatMap((grp) =>
                        grp.items.map((item) => (
                          <tr key={`${grp.invoiceRef}-${item.rowIndex}`}>
                            <td className="py-2 px-3 font-mono">{grp.invoiceRef}</td>
                            <td className="py-2 px-3 font-medium">{item.courseName}</td>
                            <td className="py-2 px-3 text-right font-mono">{item.quantity}</td>
                            <td className="py-2 px-3 text-right font-mono">{formatBDT(item.discount)}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold">{formatBDT(item.amount)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Payment History */}
              <div className="relative z-10">
                <h4 className="text-xs font-bold text-slate-700 mb-2">
                  Payment Transaction History ({activeLedger.payments.length})
                </h4>
                {activeLedger.payments.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                    No fee payments recorded for this student yet.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse text-xs border border-slate-200">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600">
                        <th className="py-2 px-3 border-b border-slate-200">#</th>
                        <th className="py-2 px-3 border-b border-slate-200">Date</th>
                        <th className="py-2 px-3 border-b border-slate-200">Invoice Ref</th>
                        <th className="py-2 px-3 border-b border-slate-200">Course / Item</th>
                        <th className="py-2 px-3 border-b border-slate-200 text-right">Paid Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeLedger.payments.map((p, idx) => (
                        <tr key={p.id}>
                          <td className="py-2 px-3 font-mono">{idx + 1}</td>
                          <td className="py-2 px-3 font-mono">{formatReadableDate(p.date)}</td>
                          <td className="py-2 px-3 font-mono">{p.invoiceRef || '—'}</td>
                          <td className="py-2 px-3">{p.category}</td>
                          <td className="py-2 px-3 text-right font-mono font-semibold text-emerald-700">
                            {formatBDT(p.amount)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-bold">
                        <td colSpan={4} className="py-2.5 px-3 text-right">
                          Total Collected
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                          {formatBDT(activeLedger.paid)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>

              {/* Signatures */}
              <div className="relative z-10 pt-8 grid grid-cols-2 gap-10 items-end text-center text-xs text-slate-600">
                <div className="flex flex-col items-center justify-end">
                  <div className="h-16" />
                  <div className="w-full border-t border-slate-400 pt-1.5">
                    Student Signature
                  </div>
                </div>
                <AuthorizedSignatureBlock label="Authorized Signature · Computer Training Land" />
              </div>
              <ReceiptCustomNote text={customReceiptNote} receiptKey={activeReceiptKey} />
              <ReceiptFooterAddress />
            </article>
          )}
        </div>
      )}

      {tab === 'groups' && (
        filteredGroups.length === 0 ? (
          <EmptyState
            title="No invoices found"
            description="Create a single or multi-course invoice, or adjust your custom date range."
            actionLabel="New Invoice"
            onAction={() => onNewTransaction('Invoice')}
          />
        ) : (
          <div className="space-y-4">
            {filteredGroups.map((grp) => (
              <section
                key={grp.invoiceRef}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {grp.invoiceRef}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {grp.studentName}
                    </span>
                    {grp.mobileNumber && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-slate-500">
                          {grp.mobileNumber}
                        </span>
                      </>
                    )}
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-500">
                      {formatReadableDate(grp.date)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      Billed: {formatBDT(grp.totalBilled)}
                    </span>
                    <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      Paid: {formatBDT(grp.totalPaid)}
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        grp.totalDue > 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {grp.totalDue > 0
                        ? `Due: ${formatBDT(grp.totalDue)}`
                        : 'Paid in Full'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        openReceiptForStudent(grp.studentId, grp.studentName)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50"
                    >
                      <Printer className="w-3 h-3" />
                      Receipt
                    </button>
                    {grp.totalDue > 0 && (
                      <button
                        type="button"
                        onClick={() => onCollectInvoiceRef(grp.invoiceRef)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-medium whitespace-nowrap"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        Collect Fee
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-6 font-medium">Course</th>
                        <th className="py-2.5 px-4 font-medium text-right">Qty</th>
                        <th className="py-2.5 px-4 font-medium text-right">Discount</th>
                        <th className="py-2.5 px-4 font-medium text-right">Billed</th>
                        <th className="py-2.5 px-4 font-medium text-right">Paid</th>
                        <th className="py-2.5 px-6 font-medium text-right">Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {grp.items.map((item) => (
                        <tr key={item.rowIndex}>
                          <td className="py-2.5 px-6 font-medium text-slate-900 dark:text-slate-100">
                            {item.courseName}
                            {item.courseDescription && (
                              <span className="ml-2 font-normal text-slate-400">
                                {item.courseDescription}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {item.quantity}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {formatBDT(item.discount)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {formatBDT(item.amount)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                            {formatBDT(item.paidAmount)}
                          </td>
                          <td className="py-2.5 px-6 text-right font-mono tabular-nums font-medium text-amber-600 dark:text-amber-400">
                            {formatBDT(item.dueAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        )
      )}

      {(tab === 'fees' || tab === 'invoices') && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
          {(tab === 'fees' ? feePayments : invoiceRows).length === 0 ? (
            <div className="p-8">
              <EmptyState
                title={
                  tab === 'fees'
                    ? 'No fee receipts yet'
                    : 'No invoice line items yet'
                }
                description="Use the buttons above to add entries."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5 font-medium whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 font-medium">Invoice Ref</th>
                    <th className="py-3 px-4 font-medium">Student / Party</th>
                    <th className="py-3 px-4 font-medium">Course</th>
                    <th className="py-3 px-4 font-medium text-right">Amount</th>
                    <th className="py-3 px-5 font-medium text-right">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {(tab === 'fees' ? feePayments : invoiceRows).map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-5 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatReadableDate(tx.date)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {tx.invoiceRef || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-900 dark:text-slate-100">
                        <p className="font-medium">{tx.party || '—'}</p>
                        {tx.recipientNo && (
                          <p className="font-mono text-[11px] text-slate-400">
                            {tx.recipientNo}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                        {tx.category}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-slate-100">
                        {formatBDT(tx.amount)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {tab === 'fees' && tx.party && tx.party !== '—' && (
                            <button
                              type="button"
                              onClick={() => openReceiptForStudent('', tx.party)}
                              className="p-1.5 rounded text-slate-400 hover:text-blue-600"
                              aria-label="Print receipt"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                            aria-label="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx)}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                            aria-label="Delete"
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
      )}
    </div>
  );
}
