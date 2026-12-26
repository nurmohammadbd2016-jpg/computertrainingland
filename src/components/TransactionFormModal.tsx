import React, { useState, useEffect, useMemo } from 'react';
import { X, Loader2, Plus, Trash2 } from 'lucide-react';
import type {
  ExpenseRecord,
  IncomeRecord,
  InvoiceGroup,
  InvoiceRecord,
  SettingsData,
  SheetTabName,
  StudentRecord,
  TransactionType,
  UnifiedTransaction,
} from '../types';
import {
  buildInvoiceNote,
  buildNoteMeta,
  formatBDT,
  generateInvoiceRef,
  normalizeDateISO,
  parseInvoiceNote,
  todayISO,
  toNumber,
} from '../utils/format';
import { Field, inputClass } from './ui';

const TYPES: TransactionType[] = [
  'Income',
  'Expense',
  'Receive Payment Students Fee Collection',
  'Invoice',
];

interface InvoiceLineDraft {
  id: string;
  courseName: string;
  courseDescription: string;
  coursePrice: string; // '' when blank in Settings
  quantity: string;
  discount: string;
  amount: string;
  note: string;
}

function makeInvoiceLine(): InvoiceLineDraft {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    courseName: '',
    courseDescription: '',
    coursePrice: '',
    quantity: '1',
    discount: '0',
    amount: '',
    note: '',
  };
}

function calcLineAmount(priceStr: string, qtyStr: string, discStr: string): string {
  if (priceStr.trim() === '') return '';
  const price = toNumber(priceStr);
  const qty = Math.max(1, toNumber(qtyStr || '1'));
  const disc = toNumber(discStr || '0');
  return String(Math.max(0, price * qty - disc));
}

export function TransactionFormModal({
  open,
  defaultType = 'Income',
  preselectedInvoiceRef = '',
  editingTx,
  settings,
  students,
  invoiceGroups,
  onClose,
  onSubmitSingle,
  onSubmitBatch,
}: {
  open: boolean;
  defaultType?: TransactionType;
  preselectedInvoiceRef?: string;
  editingTx?: UnifiedTransaction | null;
  settings: SettingsData;
  students: StudentRecord[];
  invoiceGroups: InvoiceGroup[];
  onClose: () => void;
  onSubmitSingle: (payload: {
    sheetName: SheetTabName;
    rowIndex?: number;
    record: Record<string, unknown>;
  }) => Promise<void>;
  onSubmitBatch: (payload: {
    sheetName: SheetTabName;
    records: Array<Record<string, unknown>>;
  }) => Promise<void>;
}) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState('');
  const [party, setParty] = useState('');
  const [recipientNo, setRecipientNo] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  // Shared student/invoice metadata
  const [invoiceRef, setInvoiceRef] = useState(generateInvoiceRef());
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentNameMeta, setStudentNameMeta] = useState('');
  const [studentPhoto, setStudentPhoto] = useState('');

  // Multi-entry Invoice rows
  const [invoiceLines, setInvoiceLines] = useState<InvoiceLineDraft[]>([
    makeInvoiceLine(),
  ]);

  // Fee Collection based on Invoice multiple entries
  const [feeMode, setFeeMode] = useState<'invoice' | 'manual'>('invoice');
  const [selectedInvRef, setSelectedInvRef] = useState('');
  const [feeCollectAmounts, setFeeCollectAmounts] = useState<
    Record<number, string>
  >({});
  const [feeCollectNotes, setFeeCollectNotes] = useState<Record<number, string>>(
    {}
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const activeInvoiceGroup = useMemo(
    () =>
      invoiceGroups.find((g) => g.invoiceRef === selectedInvRef) || null,
    [invoiceGroups, selectedInvRef]
  );

  const categoryOptions = useMemo(() => {
    if (type === 'Income') return settings.incomeCategories.map((c) => c.value);
    if (type === 'Expense') return settings.expenseCategories.map((c) => c.value);
    return settings.courses.map((c) => c.name);
  }, [type, settings]);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTx) {
      setType(editingTx.type);
      setDate(normalizeDateISO(editingTx.date) || todayISO());
      if (editingTx.sheetName === 'Income Data') {
        const raw = editingTx.raw as IncomeRecord;
        const meta = parseInvoiceNote(raw.Note);
        setCategory(String(raw['Received By Item'] || ''));
        setParty(String(raw['Received From'] || ''));
        setRecipientNo(String(raw['Recipient No'] || ''));
        setAmount(String(raw.Amount ?? ''));
        setNote(meta.customNote || String(raw.Note || ''));
        setInvoiceRef(meta.invoiceRef || '');
        setStudentNameMeta(meta.studentName);
        setSelectedStudentId(meta.studentId);
        setFeeMode('manual');
      } else if (editingTx.sheetName === 'Expense Data') {
        const raw = editingTx.raw as ExpenseRecord;
        setCategory(String(raw.Category || ''));
        setRecipientNo(String(raw['Recipient No'] || ''));
        setAmount(String(raw.Amount ?? ''));
        setNote(String(raw.Note || ''));
        setParty('');
      } else {
        const raw = editingTx.raw as InvoiceRecord;
        const meta = parseInvoiceNote(raw.Note);
        setInvoiceRef(meta.invoiceRef || generateInvoiceRef());
        setSelectedStudentId(meta.studentId);
        setStudentNameMeta(meta.studentName);
        setRecipientNo(meta.mobileNumber);
        setStudentPhoto(String(raw['Student Photo'] || ''));
        const rawPrice = raw['Course Price'];
        setInvoiceLines([
          {
            id: `edit-${raw.rowIndex}`,
            courseName: String(raw['Course Name'] || ''),
            courseDescription: String(raw['Course Description'] || ''),
            coursePrice:
              rawPrice === '' || rawPrice === null || rawPrice === undefined
                ? ''
                : String(rawPrice),
            quantity: String(raw.Quantity ?? '1'),
            discount: String(raw.Discount ?? '0'),
            amount: String(raw.Amount ?? ''),
            note: meta.customNote,
          },
        ]);
      }
    } else {
      setType(defaultType);
      setDate(todayISO());
      setCategory('');
      setParty('');
      setRecipientNo('');
      setAmount('');
      setNote('');
      setInvoiceRef(generateInvoiceRef());
      setSelectedStudentId('');
      setStudentNameMeta('');
      setStudentPhoto('');
      setInvoiceLines([makeInvoiceLine()]);
      const hasInvoices = invoiceGroups.length > 0;
      setFeeMode(
        defaultType === 'Receive Payment Students Fee Collection' && hasInvoices
          ? 'invoice'
          : 'manual'
      );
      setSelectedInvRef(preselectedInvoiceRef || '');
      setFeeCollectAmounts({});
      setFeeCollectNotes({});
      if (preselectedInvoiceRef) {
        const grp = invoiceGroups.find(
          (g) => g.invoiceRef === preselectedInvoiceRef
        );
        if (grp) {
          setParty(grp.studentName);
          setRecipientNo(grp.mobileNumber);
          setFeeMode('invoice');
        }
      }
    }
  }, [open, editingTx, defaultType, preselectedInvoiceRef, invoiceGroups]);

  function handleTypeChange(nextType: TransactionType) {
    if (editingTx) return;
    setType(nextType);
    setCategory('');
    setAmount('');
    setError('');
    if (nextType === 'Receive Payment Students Fee Collection') {
      setFeeMode(invoiceGroups.length > 0 ? 'invoice' : 'manual');
      setFeeCollectAmounts({});
      setFeeCollectNotes({});
    }
  }

  function handleSelectStudent(studentKey: string) {
    const found = students.find(
      (s) => String(s['Student ID'] || s['Student Name']) === studentKey
    );
    if (!found) {
      setSelectedStudentId('');
      return;
    }
    setSelectedStudentId(String(found['Student ID'] || ''));
    setStudentNameMeta(String(found['Student Name'] || ''));
    setParty(String(found['Student Name'] || ''));
    setRecipientNo(String(found['Mobile Number'] || ''));
    if (
      type === 'Receive Payment Students Fee Collection' &&
      feeMode === 'manual' &&
      !category &&
      found['Course Category']
    ) {
      const courseName = String(found['Course Category']);
      setCategory(courseName);
      const matched = findCourseSetting(courseName);
      if (matched) {
        setAmount(matched.price.trim());
      }
    }
    if (
      type === 'Invoice' &&
      !editingTx &&
      found['Course Category'] &&
      invoiceLines.length === 1 &&
      !invoiceLines[0].courseName
    ) {
      handleCoursePick(invoiceLines[0].id, String(found['Course Category']));
    }
  }

  function handleSelectInvoiceGroup(ref: string) {
    setSelectedInvRef(ref);
    setFeeCollectAmounts({});
    setFeeCollectNotes({});
    const grp = invoiceGroups.find((g) => g.invoiceRef === ref);
    if (grp) {
      setParty(grp.studentName);
      setStudentNameMeta(grp.studentName);
      setSelectedStudentId(grp.studentId);
      setRecipientNo(grp.mobileNumber);
    }
  }

  function fillAllDueAmounts() {
    if (!activeInvoiceGroup) return;
    const next: Record<number, string> = {};
    activeInvoiceGroup.items.forEach((item) => {
      if (item.dueAmount > 0) {
        next[item.rowIndex] = String(item.dueAmount);
      }
    });
    setFeeCollectAmounts(next);
  }

  function updateInvoiceLine(
    lineId: string,
    patch: Partial<InvoiceLineDraft>
  ) {
    setInvoiceLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const merged = { ...line, ...patch };
        if (
          'coursePrice' in patch ||
          'quantity' in patch ||
          'discount' in patch
        ) {
          merged.amount = calcLineAmount(
            merged.coursePrice,
            merged.quantity,
            merged.discount
          );
        }
        return merged;
      })
    );
  }

  const settingsPriceOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ price: string; label: string }> = [];
    settings.courses.forEach((c) => {
      const p = c.price.trim();
      if (!p || seen.has(p)) return;
      seen.add(p);
      list.push({ price: p, label: `${c.name} — ${formatBDT(p)}` });
    });
    return list;
  }, [settings.courses]);

  function findCourseSetting(courseName: string) {
    const normalize = (v: string) =>
      v.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    const needle = normalize(courseName);
    if (!needle) return undefined;
    return settings.courses.find((c) => normalize(c.name) === needle);
  }

  function handleCoursePick(lineId: string, courseName: string) {
    const course = findCourseSetting(courseName);
    const price = course ? course.price.trim() : ''; // Keeps '' when blank in Settings!
    setInvoiceLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const merged: InvoiceLineDraft = {
          ...line,
          courseName,
          courseDescription: course ? course.description || '' : line.courseDescription,
          coursePrice: price, // Blank if Settings Col E is blank
        };
        merged.amount = calcLineAmount(
          merged.coursePrice,
          merged.quantity,
          merged.discount
        );
        return merged;
      })
    );
  }

  function handleManualCourseChange(courseName: string) {
    setCategory(courseName);
    const course = findCourseSetting(courseName);
    if (course) {
      // Populate from Settings Col E; leave blank when Settings Col E is blank.
      setAmount(course.price.trim());
    }
  }

  const invoiceGrandTotal = useMemo(
    () => invoiceLines.reduce((sum, l) => sum + toNumber(l.amount), 0),
    [invoiceLines]
  );

  const feeBatchTotal = useMemo(() => {
    if (!activeInvoiceGroup) return 0;
    return activeInvoiceGroup.items.reduce(
      (sum, item) => sum + toNumber(feeCollectAmounts[item.rowIndex] || 0),
      0
    );
  }, [activeInvoiceGroup, feeCollectAmounts]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!date) {
      setError('Date is required.');
      return;
    }

    setSaving(true);
    try {
      if (type === 'Income') {
        if (!category.trim()) throw new Error('Please select or enter a Category.');
        const amt = toNumber(amount);
        if (amt <= 0) throw new Error('Please enter a valid amount greater than ৳ 0.');
        await onSubmitSingle({
          sheetName: 'Income Data',
          rowIndex: editingTx?.rowIndex,
          record: {
            Date: date,
            Type: 'Income',
            'Received From': party.trim(),
            'Received By Item': category.trim(),
            Amount: amt,
            'Recipient No': recipientNo.trim(),
            Note: note.trim(),
          },
        });
      } else if (type === 'Expense') {
        if (!category.trim()) throw new Error('Please select or enter a Category.');
        const amt = toNumber(amount);
        if (amt <= 0) throw new Error('Please enter a valid amount greater than ৳ 0.');
        await onSubmitSingle({
          sheetName: 'Expense Data',
          rowIndex: editingTx?.rowIndex,
          record: {
            Date: date,
            Type: 'Expense',
            Category: category.trim(),
            Amount: amt,
            'Recipient No': recipientNo.trim(),
            Note: note.trim(),
          },
        });
      } else if (type === 'Receive Payment Students Fee Collection') {
        if (!editingTx && feeMode === 'invoice' && activeInvoiceGroup) {
          const batchRecords = activeInvoiceGroup.items
            .map((item) => {
              const collectVal = toNumber(feeCollectAmounts[item.rowIndex] || 0);
              if (collectVal <= 0) return null;
              const combinedNote = buildNoteMeta({
                invoiceRef: activeInvoiceGroup.invoiceRef,
                studentName: activeInvoiceGroup.studentName,
                studentId: activeInvoiceGroup.studentId,
                mobileNumber: activeInvoiceGroup.mobileNumber,
                customNote: feeCollectNotes[item.rowIndex] || note.trim(),
              });
              return {
                Date: date,
                Type: 'Receive Payment Students Fee Collection',
                'Received From': activeInvoiceGroup.studentName || party.trim(),
                'Received By Item': item.courseName,
                Amount: collectVal,
                'Recipient No':
                  activeInvoiceGroup.mobileNumber || recipientNo.trim(),
                Note: combinedNote,
              };
            })
            .filter(Boolean) as Array<Record<string, unknown>>;

          if (batchRecords.length === 0) {
            throw new Error(
              'Enter a collection amount greater than ৳ 0 for at least one invoice item.'
            );
          }
          await onSubmitBatch({
            sheetName: 'Income Data',
            records: batchRecords,
          });
        } else {
          if (!category.trim()) {
            throw new Error('Please select or enter a Course / Fee Category.');
          }
          const amt = toNumber(amount);
          if (amt <= 0) {
            throw new Error('Please enter a valid amount greater than ৳ 0.');
          }
          const finalNote = editingTx
            ? buildNoteMeta({
                invoiceRef,
                studentName: studentNameMeta,
                studentId: selectedStudentId,
                mobileNumber: recipientNo,
                customNote: note,
              })
            : note.trim();
          await onSubmitSingle({
            sheetName: 'Income Data',
            rowIndex: editingTx?.rowIndex,
            record: {
              Date: date,
              Type: 'Receive Payment Students Fee Collection',
              'Received From': party.trim(),
              'Received By Item': category.trim(),
              Amount: amt,
              'Recipient No': recipientNo.trim(),
              Note: finalNote,
            },
          });
        }
      } else {
        // Invoice (Single edit or Multi-entry new batch)
        if (invoiceLines.length === 0) {
          throw new Error('Add at least one course line item.');
        }
        const validatedRecords = invoiceLines.map((line, idx) => {
          if (!line.courseName.trim()) {
            throw new Error(`Row ${idx + 1}: Please select or enter a Course Name.`);
          }
          const finalNote = buildInvoiceNote({
            invoiceRef: invoiceRef.trim() || generateInvoiceRef(),
            studentName: studentNameMeta,
            studentId: selectedStudentId,
            mobileNumber: recipientNo,
            customNote: line.note,
          });
          const matchedCourse = findCourseSetting(line.courseName);
          const resolvedPriceStr =
            line.coursePrice.trim() !== ''
              ? line.coursePrice.trim()
              : matchedCourse
              ? matchedCourse.price.trim()
              : '';
          const resolvedAmountStr =
            line.amount.trim() !== ''
              ? line.amount.trim()
              : calcLineAmount(resolvedPriceStr, line.quantity, line.discount);
          return {
            Date: date,
            Type: 'Invoice',
            'Course Name': line.courseName.trim(),
            'Course Description':
              line.courseDescription.trim() || matchedCourse?.description || '',
            'Course Price':
              resolvedPriceStr === '' ? '' : toNumber(resolvedPriceStr),
            Quantity: Math.max(1, toNumber(line.quantity || '1')),
            Discount: toNumber(line.discount || '0'),
            Amount: resolvedAmountStr === '' ? '' : toNumber(resolvedAmountStr),
            Note: finalNote,
            'Student Photo': studentPhoto.trim(),
          };
        });

        if (editingTx) {
          await onSubmitSingle({
            sheetName: 'Invoice Data',
            rowIndex: editingTx.rowIndex,
            record: validatedRecords[0],
          });
        } else {
          await onSubmitBatch({
            sheetName: 'Invoice Data',
            records: validatedRecords,
          });
        }
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save transaction.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div>
            <h2
              id="tx-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {editingTx ? `Edit ${editingTx.type}` : 'New Transaction Entry'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bangladeshi Taka (৳) · Dropdowns sync from Settings tab (Cols A–E)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {/* Type Selector */}
          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Transaction Type
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
              {TYPES.map((t) => {
                const label =
                  t === 'Receive Payment Students Fee Collection'
                    ? 'Student Fee Collection'
                    : t;
                const active = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={!!editingTx}
                    onClick={() => handleTypeChange(t)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    } disabled:cursor-not-allowed`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* INCOME FORM */}
          {type === 'Income' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Date" required>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Income Category (Settings Col A)" required>
                {categoryOptions.length > 0 ? (
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={inputClass}
                    required
                  >
                    <option value="">Select income category…</option>
                    {categoryOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                    {category && !categoryOptions.includes(category) && (
                      <option value={category}>{category}</option>
                    )}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Enter income category"
                    className={inputClass}
                    required
                  />
                )}
              </Field>
              <Field label="Received From">
                <input
                  type="text"
                  value={party}
                  onChange={(e) => setParty(e.target.value)}
                  placeholder="Payer name"
                  className={inputClass}
                />
              </Field>
              <Field label="Recipient / Receipt No">
                <input
                  type="text"
                  value={recipientNo}
                  onChange={(e) => setRecipientNo(e.target.value)}
                  placeholder="Mobile or receipt number"
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Amount (BDT ৳)" required>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className={`${inputClass} font-mono tabular-nums`}
                  required
                />
              </Field>
              <Field label="Note">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Reference or note"
                  className={inputClass}
                />
              </Field>
            </div>
          )}

          {/* EXPENSE FORM */}
          {type === 'Expense' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Date" required>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Expense Category (Settings Col B)" required>
                {categoryOptions.length > 0 ? (
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={inputClass}
                    required
                  >
                    <option value="">Select expense category…</option>
                    {categoryOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                    {category && !categoryOptions.includes(category) && (
                      <option value={category}>{category}</option>
                    )}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Enter expense category"
                    className={inputClass}
                    required
                  />
                )}
              </Field>
              <Field label="Amount (BDT ৳)" required>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className={`${inputClass} font-mono tabular-nums`}
                  required
                />
              </Field>
              <Field label="Recipient / Voucher No">
                <input
                  type="text"
                  value={recipientNo}
                  onChange={(e) => setRecipientNo(e.target.value)}
                  placeholder="Vendor contact or voucher no"
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Note">
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Expense details"
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
          )}

          {/* RECEIVE PAYMENT STUDENTS FEE COLLECTION */}
          {type === 'Receive Payment Students Fee Collection' && (
            <div className="space-y-4">
              {!editingTx && invoiceGroups.length > 0 && (
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setFeeMode('invoice')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      feeMode === 'invoice'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Collect from Invoice (Multi-Item)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeeMode('manual')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      feeMode === 'manual'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Manual Fee Entry
                  </button>
                </div>
              )}

              {!editingTx && feeMode === 'invoice' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Collection Date" required>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className={inputClass}
                        required
                      />
                    </Field>
                    <Field label="Select Invoice (Multiple Course Items)" required>
                      <select
                        value={selectedInvRef}
                        onChange={(e) => handleSelectInvoiceGroup(e.target.value)}
                        className={inputClass}
                        required
                      >
                        <option value="">Choose an invoice…</option>
                        {invoiceGroups.map((g) => (
                          <option key={g.invoiceRef} value={g.invoiceRef}>
                            {g.invoiceRef} · {g.studentName} ({g.items.length} course
                            {g.items.length === 1 ? '' : 's'}) · Due:{' '}
                            {formatBDT(g.totalDue)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  {activeInvoiceGroup && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {activeInvoiceGroup.studentName}
                          </span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span className="font-mono text-slate-500">
                            {activeInvoiceGroup.mobileNumber || 'No mobile'}
                          </span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span className="font-mono text-amber-700 dark:text-amber-400">
                            Total Due: {formatBDT(activeInvoiceGroup.totalDue)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={fillAllDueAmounts}
                          className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                        >
                          Fill Full Due
                        </button>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                              <th className="py-2.5 px-4 font-medium">Course</th>
                              <th className="py-2.5 px-3 font-medium text-right">Billed</th>
                              <th className="py-2.5 px-3 font-medium text-right">Paid</th>
                              <th className="py-2.5 px-3 font-medium text-right">Due</th>
                              <th className="py-2.5 px-3 font-medium w-32">Collect Now (৳)</th>
                              <th className="py-2.5 px-4 font-medium">Note</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {activeInvoiceGroup.items.map((item) => (
                              <tr key={item.rowIndex}>
                                <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                                  {item.courseName}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                                  {formatBDT(item.amount)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-teal-700 dark:text-teal-400">
                                  {formatBDT(item.paidAmount)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-amber-700 dark:text-amber-400">
                                  {formatBDT(item.dueAmount)}
                                </td>
                                <td className="py-2.5 px-3">
                                  <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={feeCollectAmounts[item.rowIndex] || ''}
                                    onChange={(e) =>
                                      setFeeCollectAmounts((prev) => ({
                                        ...prev,
                                        [item.rowIndex]: e.target.value,
                                      }))
                                    }
                                    placeholder="0"
                                    className={`${inputClass} py-1 px-2 text-xs font-mono tabular-nums`}
                                  />
                                </td>
                                <td className="py-2.5 px-4">
                                  <input
                                    type="text"
                                    value={feeCollectNotes[item.rowIndex] || ''}
                                    onChange={(e) =>
                                      setFeeCollectNotes((prev) => ({
                                        ...prev,
                                        [item.rowIndex]: e.target.value,
                                      }))
                                    }
                                    placeholder="Method / receipt"
                                    className={`${inputClass} py-1 px-2 text-xs`}
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {students.length > 0 && (
                    <Field label="Link Existing Student (Optional)">
                      <select
                        value={selectedStudentId || studentNameMeta}
                        onChange={(e) => handleSelectStudent(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">Select student to auto-fill…</option>
                        {students.map((s) => {
                          const key = String(s['Student ID'] || s['Student Name']);
                          return (
                            <option key={`${s.rowIndex}-${key}`} value={key}>
                              {s['Student Name']}
                              {s['Student ID'] ? ` (${s['Student ID']})` : ''}
                              {s['Mobile Number'] ? ` · ${s['Mobile Number']}` : ''}
                            </option>
                          );
                        })}
                      </select>
                    </Field>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Date" required>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className={inputClass}
                        required
                      />
                    </Field>
                    <Field label="Course Name (Settings Col C)" required>
                      {categoryOptions.length > 0 ? (
                        <select
                          value={category}
                          onChange={(e) => handleManualCourseChange(e.target.value)}
                          className={inputClass}
                          required
                        >
                          <option value="">Select course…</option>
                          {categoryOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                          {category && !categoryOptions.includes(category) && (
                            <option value={category}>{category}</option>
                          )}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          placeholder="Enter course name"
                          className={inputClass}
                          required
                        />
                      )}
                    </Field>
                    <Field label="Student Name / Received From">
                      <input
                        type="text"
                        value={party}
                        onChange={(e) => setParty(e.target.value)}
                        placeholder="Student name"
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Mobile / Receipt No">
                      <input
                        type="text"
                        value={recipientNo}
                        onChange={(e) => setRecipientNo(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className={`${inputClass} font-mono`}
                      />
                    </Field>
                    <Field label="Amount (BDT ৳)" required>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="0"
                        className={`${inputClass} font-mono tabular-nums`}
                        required
                      />
                    </Field>
                    <Field label="Note">
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Reference or note"
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* INVOICE (MULTI-ENTRY) */}
          {type === 'Invoice' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Invoice Date" required>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={inputClass}
                    required
                  />
                </Field>
                <Field label="Invoice Reference ID">
                  <input
                    type="text"
                    value={invoiceRef}
                    onChange={(e) => setInvoiceRef(e.target.value)}
                    className={`${inputClass} font-mono text-xs`}
                    placeholder="INV-..."
                  />
                </Field>
                {students.length > 0 ? (
                  <Field label="Link Student (Auto-fill)">
                    <select
                      value={selectedStudentId || studentNameMeta}
                      onChange={(e) => handleSelectStudent(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Choose student…</option>
                      {students.map((s) => {
                        const key = String(s['Student ID'] || s['Student Name']);
                        return (
                          <option key={`${s.rowIndex}-${key}`} value={key}>
                            {s['Student Name']}
                            {s['Student ID'] ? ` (${s['Student ID']})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </Field>
                ) : (
                  <Field label="Student Photo URL (Optional)">
                    <input
                      type="url"
                      value={studentPhoto}
                      onChange={(e) => setStudentPhoto(e.target.value)}
                      placeholder="https://..."
                      className={inputClass}
                    />
                  </Field>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Student Name (shown on Calendar)">
                  <input
                    type="text"
                    value={studentNameMeta}
                    onChange={(e) => setStudentNameMeta(e.target.value)}
                    placeholder="e.g. Mahmudul Hasan"
                    className={inputClass}
                  />
                </Field>
                <Field label="Student Mobile Number">
                  <input
                    type="text"
                    value={recipientNo}
                    onChange={(e) => setRecipientNo(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                <Field label="Student Photo URL (Optional)">
                  <input
                    type="url"
                    value={studentPhoto}
                    onChange={(e) => setStudentPhoto(e.target.value)}
                    placeholder="https://..."
                    className={inputClass}
                  />
                </Field>
              </div>

              {/* Line Items */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Course Items ({invoiceLines.length})
                  </span>
                  {!editingTx && (
                    <button
                      type="button"
                      onClick={() =>
                        setInvoiceLines((prev) => [...prev, makeInvoiceLine()])
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-teal-200 dark:border-teal-800 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Another Course
                    </button>
                  )}
                </div>

                {invoiceLines.map((line, idx) => (
                  <div
                    key={line.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/30"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Item {idx + 1}
                      </span>
                      {!editingTx && invoiceLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setInvoiceLines((prev) =>
                              prev.filter((l) => l.id !== line.id)
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400 hover:underline"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Course Name (Settings Col C)" required>
                        {settings.courses.length > 0 ? (
                          <select
                            value={line.courseName}
                            onChange={(e) =>
                              handleCoursePick(line.id, e.target.value)
                            }
                            className={inputClass}
                            required
                          >
                            <option value="">Select course…</option>
                            {settings.courses.map((c) => (
                              <option key={`${c.rowIndex}-${c.name}`} value={c.name}>
                                {c.name}
                                {c.price ? ` — ${formatBDT(c.price)}` : ''}
                              </option>
                            ))}
                            {line.courseName &&
                              !settings.courses.some(
                                (c) => c.name === line.courseName
                              ) && (
                                <option value={line.courseName}>
                                  {line.courseName}
                                </option>
                              )}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={line.courseName}
                            onChange={(e) =>
                              updateInvoiceLine(line.id, {
                                courseName: e.target.value,
                              })
                            }
                            placeholder="Course name"
                            className={inputClass}
                            required
                          />
                        )}
                      </Field>

                      <Field label="Course Description (Col D)">
                        <input
                          type="text"
                          value={line.courseDescription}
                          onChange={(e) =>
                            updateInvoiceLine(line.id, {
                              courseDescription: e.target.value,
                            })
                          }
                          placeholder="Auto-filled from Settings"
                          className={inputClass}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <Field label="Course Price ৳ (Col E)">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          list={`course-prices-${line.id}`}
                          value={line.coursePrice}
                          onChange={(e) =>
                            updateInvoiceLine(line.id, {
                              coursePrice: e.target.value,
                            })
                          }
                          placeholder="Blank if unset"
                          className={`${inputClass} font-mono tabular-nums`}
                        />
                        {settingsPriceOptions.length > 0 && (
                          <datalist id={`course-prices-${line.id}`}>
                            {settingsPriceOptions.map((opt) => (
                              <option key={opt.price} value={opt.price}>
                                {opt.label}
                              </option>
                            ))}
                          </datalist>
                        )}
                        {line.courseName && (() => {
                          if (settings.hasPriceColumn === false) {
                            return (
                              <span className="mt-1 block text-[10px] text-amber-700 dark:text-amber-400">
                                Redeploy updated Code.gs to read Column E
                              </span>
                            );
                          }
                          const matched = findCourseSetting(line.courseName);
                          if (!matched) return null;
                          return (
                            <span className="mt-1 block text-[10px] font-mono text-slate-500 dark:text-slate-400">
                              {matched.price.trim()
                                ? `Settings Col E: ${formatBDT(matched.price)}`
                                : 'Settings Col E is blank'}
                            </span>
                          );
                        })()}
                      </Field>
                      <Field label="Quantity">
                        <input
                          type="number"
                          min="1"
                          value={line.quantity}
                          onChange={(e) =>
                            updateInvoiceLine(line.id, {
                              quantity: e.target.value,
                            })
                          }
                          className={`${inputClass} font-mono tabular-nums`}
                        />
                      </Field>
                      <Field label="Discount (৳)">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={line.discount}
                          onChange={(e) =>
                            updateInvoiceLine(line.id, {
                              discount: e.target.value,
                            })
                          }
                          className={`${inputClass} font-mono tabular-nums`}
                        />
                      </Field>
                      <Field label="Line Amount (৳)">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={line.amount}
                          onChange={(e) =>
                            updateInvoiceLine(line.id, { amount: e.target.value })
                          }
                          placeholder="Blank"
                          className={`${inputClass} font-mono tabular-nums font-semibold`}
                        />
                      </Field>
                    </div>

                    <Field label="Line Note">
                      <input
                        type="text"
                        value={line.note}
                        onChange={(e) =>
                          updateInvoiceLine(line.id, { note: e.target.value })
                        }
                        placeholder="Batch / remark"
                        className={inputClass}
                      />
                    </Field>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total preview:{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {type === 'Invoice'
                  ? formatBDT(invoiceGrandTotal)
                  : type === 'Receive Payment Students Fee Collection' &&
                    !editingTx &&
                    feeMode === 'invoice'
                  ? formatBDT(feeBatchTotal)
                  : formatBDT(amount || 0)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-teal-700 hover:bg-teal-800 text-white disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving
                  ? 'Saving…'
                  : editingTx
                  ? 'Update Entry'
                  : type === 'Invoice' && invoiceLines.length > 1
                  ? `Save ${invoiceLines.length} Invoice Items`
                  : type === 'Receive Payment Students Fee Collection' &&
                    feeMode === 'invoice'
                  ? 'Save Fee Collection'
                  : 'Save to Sheet'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
