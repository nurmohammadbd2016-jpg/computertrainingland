import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Printer,
  Download,
  Search,
  X,
  Loader2,
  Building2,
  Receipt,
  CreditCard,
  FileText,
} from 'lucide-react';
import type { SheetTabName, VendorBillRecord, VendorRecord } from '../types';
import {
  csvEscape,
  downloadTextFile,
  formatBDT,
  formatReadableDate,
  todayISO,
  toNumber,
} from '../utils/format';
import { BRAND_LOGO_URL } from '../utils/image';
import { useLanguage } from '../i18n/LanguageContext';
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
import { EmptyState, Field, inputClass } from './ui';

export function VendorsView({
  vendors,
  bills,
  onSaveRecord,
  onDeleteRecord,
}: {
  vendors: VendorRecord[];
  bills: VendorBillRecord[];
  onSaveRecord: (
    sheetName: SheetTabName,
    record: Record<string, unknown>,
    rowIndex?: number
  ) => Promise<void>;
  onDeleteRecord: (
    sheetName: SheetTabName,
    rowIndex: number,
    label: string
  ) => void;
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'vendors' | 'bills' | 'pay' | 'receipt'>('vendors');
  const [search, setSearch] = useState('');

  // Vendor modal
  const [vModal, setVModal] = useState(false);
  const [editingVendor, setEditingVendor] = useState<VendorRecord | null>(null);
  const [vForm, setVForm] = useState({
    'Vendor ID': '',
    'Vendor Name': '',
    Category: 'Hardware / Equipment',
    'Contact Person': '',
    Mobile: '',
    Email: '',
    Address: '',
    Status: 'Active',
    Note: '',
  });
  const [savingV, setSavingV] = useState(false);

  // Bill modal
  const [bModal, setBModal] = useState(false);
  const [editingBill, setEditingBill] = useState<VendorBillRecord | null>(null);
  const [syncToExpense, setSyncToExpense] = useState(true);
  const [bForm, setBForm] = useState({
    Date: todayISO(),
    'Bill No': '',
    'Vendor ID': '',
    'Vendor Name': '',
    Description: '',
    Amount: '',
    'Paid Amount': '',
    'Payment Method': 'Cash',
    Note: '',
  });
  const [savingB, setSavingB] = useState(false);

  // Dedicated Pay Bill form state
  const [payBillRow, setPayBillRow] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payMethod, setPayMethod] = useState('Cash');
  const [payNote, setPayNote] = useState('');
  const [paySyncExpense, setPaySyncExpense] = useState(true);
  const [payingBill, setPayingBill] = useState(false);
  const [payError, setPayError] = useState('');

  // Receipt preview
  const [selectedReceiptRow, setSelectedReceiptRow] = useState('');
  const [customReceiptNote, setCustomReceiptNote] = useState('');
  const [hasCustomOverride, setHasCustomOverride] = useState(false);
  const vendorReceiptRef = useRef<HTMLElement>(null);

  const q = search.trim().toLowerCase();

  const filteredVendors = useMemo(() => {
    return vendors.filter((v) => {
      if (!q) return true;
      return (
        String(v['Vendor Name'] || '').toLowerCase().includes(q) ||
        String(v['Vendor ID'] || '').toLowerCase().includes(q) ||
        String(v.Category || '').toLowerCase().includes(q) ||
        String(v.Mobile || '').toLowerCase().includes(q)
      );
    });
  }, [vendors, q]);

  const filteredBills = useMemo(() => {
    return bills
      .filter((b) => {
        if (!q) return true;
        return (
          String(b['Vendor Name'] || '').toLowerCase().includes(q) ||
          String(b['Bill No'] || '').toLowerCase().includes(q) ||
          String(b.Description || '').toLowerCase().includes(q) ||
          String(b.Status || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.Date || '').localeCompare(String(a.Date || '')));
  }, [bills, q]);

  const totalBilled = useMemo(
    () => bills.reduce((acc, b) => acc + toNumber(b.Amount), 0),
    [bills]
  );
  const totalPaid = useMemo(
    () => bills.reduce((acc, b) => acc + toNumber(b['Paid Amount']), 0),
    [bills]
  );
  const totalDue = useMemo(
    () => bills.reduce((acc, b) => acc + Math.max(0, toNumber(b['Due Amount'])), 0),
    [bills]
  );

  const billDue = Math.max(0, toNumber(bForm.Amount) - toNumber(bForm['Paid Amount']));
  const billStatus =
    toNumber(bForm.Amount) <= 0
      ? 'Pending'
      : billDue <= 0
      ? 'Paid'
      : toNumber(bForm['Paid Amount']) > 0
      ? 'Partial'
      : 'Due';

  const sortedBills = useMemo(
    () =>
      [...bills].sort((a, b) =>
        String(b.Date || '').localeCompare(String(a.Date || ''))
      ),
    [bills]
  );

  const dueBills = useMemo(
    () => sortedBills.filter((b) => Math.max(0, toNumber(b['Due Amount'])) > 0),
    [sortedBills]
  );

  const selectedPayBill = useMemo(() => {
    if (sortedBills.length === 0) return null;
    if (payBillRow) {
      const found = sortedBills.find((b) => String(b.rowIndex) === payBillRow);
      if (found) return found;
    }
    return dueBills[0] || sortedBills[0];
  }, [sortedBills, dueBills, payBillRow]);

  const activeReceiptBill = useMemo(() => {
    if (sortedBills.length === 0) return null;
    if (selectedReceiptRow) {
      const found = sortedBills.find(
        (b) => String(b.rowIndex) === selectedReceiptRow
      );
      if (found) return found;
    }
    return sortedBills[0];
  }, [sortedBills, selectedReceiptRow]);

  const activeVendorReceiptKey = activeReceiptBill
    ? `vendor:${activeReceiptBill['Bill No'] || activeReceiptBill.rowIndex}`
    : '';

  useEffect(() => {
    setCustomReceiptNote(getReceiptCustomNoteForKey(activeVendorReceiptKey));
    setHasCustomOverride(hasIndividualReceiptNote(activeVendorReceiptKey));
  }, [activeVendorReceiptKey]);

  const activeReceiptVendor = useMemo(() => {
    if (!activeReceiptBill) return null;
    return (
      vendors.find(
        (v) =>
          (activeReceiptBill['Vendor ID'] &&
            String(v['Vendor ID'] || '') ===
              String(activeReceiptBill['Vendor ID'])) ||
          String(v['Vendor Name'] || '').toLowerCase() ===
            String(activeReceiptBill['Vendor Name'] || '').toLowerCase()
      ) || null
    );
  }, [activeReceiptBill, vendors]);

  function openPayBillTab(b?: VendorBillRecord) {
    const target = b || dueBills[0] || sortedBills[0];
    setPayBillRow(target ? String(target.rowIndex) : '');
    setPayAmount(target ? String(Math.max(0, toNumber(target['Due Amount']))) : '');
    setPayDate(todayISO());
    setPayMethod(target?.['Payment Method'] || 'Cash');
    setPayNote('');
    setPayError('');
    setPaySyncExpense(true);
    setTab('pay');
  }

  async function submitBillPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPayBill) return;
    const payVal = toNumber(payAmount);
    if (payVal <= 0) {
      setPayError('Enter a payment amount greater than 0.');
      return;
    }
    const currentAmount = toNumber(selectedPayBill.Amount);
    const currentPaid = toNumber(selectedPayBill['Paid Amount']);
    const newPaid = Math.min(currentAmount, currentPaid + payVal);
    const newDue = Math.max(0, currentAmount - newPaid);
    const newStatus = newDue <= 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Due';
    const combinedNote = [
      String(selectedPayBill.Note || '').trim(),
      payNote.trim()
        ? `Paid ${formatBDT(payVal)} on ${payDate} (${payMethod}): ${payNote.trim()}`
        : `Paid ${formatBDT(payVal)} on ${payDate} (${payMethod})`,
    ]
      .filter(Boolean)
      .join(' | ');

    setPayError('');
    setPayingBill(true);
    try {
      await onSaveRecord(
        'Vendor Bills',
        {
          Date: selectedPayBill.Date,
          'Bill No': selectedPayBill['Bill No'],
          'Vendor ID': selectedPayBill['Vendor ID'],
          'Vendor Name': selectedPayBill['Vendor Name'],
          Description: selectedPayBill.Description,
          Amount: currentAmount,
          'Paid Amount': newPaid,
          'Due Amount': newDue,
          'Payment Method': payMethod,
          Status: newStatus,
          Note: combinedNote,
        },
        selectedPayBill.rowIndex
      );
      if (paySyncExpense && payVal > 0) {
        await onSaveRecord('Expense Data', {
          Date: payDate,
          Type: 'Expense',
          Category: `Vendor Bill - ${selectedPayBill['Vendor Name']}`,
          Amount: payVal,
          'Recipient No': selectedPayBill['Bill No'] || selectedPayBill['Vendor ID'],
          Note: `${selectedPayBill.Description || 'Vendor bill payment'} (${payMethod})${payNote.trim() ? ` · ${payNote.trim()}` : ''}`,
        });
      }
      setSelectedReceiptRow(String(selectedPayBill.rowIndex));
      setPayNote('');
      setPayAmount('');
      setTab('receipt');
    } catch (err) {
      setPayError(
        err instanceof Error ? err.message : 'Failed to record bill payment.'
      );
    } finally {
      setPayingBill(false);
    }
  }

  function openNewVendor() {
    setEditingVendor(null);
    setVForm({
      'Vendor ID': `VND-${String(vendors.length + 1).padStart(3, '0')}`,
      'Vendor Name': '',
      Category: 'Hardware / Equipment',
      'Contact Person': '',
      Mobile: '',
      Email: '',
      Address: '',
      Status: 'Active',
      Note: '',
    });
    setVModal(true);
  }

  function openEditVendor(v: VendorRecord) {
    setEditingVendor(v);
    setVForm({
      'Vendor ID': String(v['Vendor ID'] || ''),
      'Vendor Name': String(v['Vendor Name'] || ''),
      Category: String(v.Category || 'Hardware / Equipment'),
      'Contact Person': String(v['Contact Person'] || ''),
      Mobile: String(v.Mobile || ''),
      Email: String(v.Email || ''),
      Address: String(v.Address || ''),
      Status: String(v.Status || 'Active'),
      Note: String(v.Note || ''),
    });
    setVModal(true);
  }

  async function submitVendor(e: React.FormEvent) {
    e.preventDefault();
    if (!vForm['Vendor Name'].trim()) return;
    setSavingV(true);
    try {
      await onSaveRecord('Vendors', vForm, editingVendor?.rowIndex);
      setVModal(false);
    } finally {
      setSavingV(false);
    }
  }

  function openNewBill(v?: VendorRecord) {
    setEditingBill(null);
    setSyncToExpense(true);
    setBForm({
      Date: todayISO(),
      'Bill No': `BILL-${String(bills.length + 1).padStart(4, '0')}`,
      'Vendor ID': v ? String(v['Vendor ID'] || '') : '',
      'Vendor Name': v ? String(v['Vendor Name'] || '') : '',
      Description: '',
      Amount: '',
      'Paid Amount': '0',
      'Payment Method': 'Cash',
      Note: '',
    });
    setBModal(true);
  }

  function openEditBill(b: VendorBillRecord) {
    setEditingBill(b);
    setSyncToExpense(false);
    setBForm({
      Date: String(b.Date || todayISO()).slice(0, 10),
      'Bill No': String(b['Bill No'] || ''),
      'Vendor ID': String(b['Vendor ID'] || ''),
      'Vendor Name': String(b['Vendor Name'] || ''),
      Description: String(b.Description || ''),
      Amount: String(b.Amount ?? ''),
      'Paid Amount': String(b['Paid Amount'] ?? '0'),
      'Payment Method': String(b['Payment Method'] || 'Cash'),
      Note: String(b.Note || ''),
    });
    setBModal(true);
  }

  function handleSelectVendorForBill(name: string) {
    const matched = vendors.find(
      (v) => String(v['Vendor Name'] || '').toLowerCase() === name.toLowerCase()
    );
    setBForm((prev) => ({
      ...prev,
      'Vendor Name': name,
      'Vendor ID': matched ? String(matched['Vendor ID'] || '') : prev['Vendor ID'],
    }));
  }

  async function submitBill(e: React.FormEvent) {
    e.preventDefault();
    if (!bForm['Vendor Name'].trim()) return;
    setSavingB(true);
    try {
      const payload = {
        ...bForm,
        'Due Amount': billDue,
        Status: billStatus,
      };
      await onSaveRecord('Vendor Bills', payload, editingBill?.rowIndex);
      const paidVal = toNumber(bForm['Paid Amount']);
      if (!editingBill && syncToExpense && paidVal > 0) {
        await onSaveRecord('Expense Data', {
          Date: bForm.Date,
          Type: 'Expense',
          Category: `Vendor Bill - ${bForm['Vendor Name']}`,
          Amount: paidVal,
          'Recipient No': bForm['Bill No'] || bForm['Vendor ID'],
          Note: `${bForm.Description || 'Vendor payment'} (${bForm['Payment Method']})`,
        });
      }
      setBModal(false);
    } finally {
      setSavingB(false);
    }
  }

  async function markBillPaid(b: VendorBillRecord) {
    openPayBillTab(b);
  }

  function exportCsv() {
    if (tab === 'vendors') {
      const headers = ['Vendor ID', 'Vendor Name', 'Category', 'Contact Person', 'Mobile', 'Email', 'Address', 'Status', 'Note'];
      const rows = filteredVendors.map((v) => headers.map((h) => (v as unknown as Record<string, unknown>)[h] ?? ''));
      const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
      downloadTextFile('ctl-vendors.csv', csv, 'text/csv;charset=utf-8');
    } else {
      const headers = ['Date', 'Bill No', 'Vendor ID', 'Vendor Name', 'Description', 'Amount', 'Paid Amount', 'Due Amount', 'Payment Method', 'Status', 'Note'];
      const rows = filteredBills.map((b) => headers.map((h) => (b as unknown as Record<string, unknown>)[h] ?? ''));
      const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
      downloadTextFile('ctl-vendor-bills.csv', csv, 'text/csv;charset=utf-8');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('vend.title')}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Manage suppliers, vendor bills, partial payments, dues, and printable payment vouchers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {t('exportCsv')}
          </button>
          <button
            type="button"
            onClick={() => (tab === 'vendors' ? openNewVendor() : openNewBill())}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            {tab === 'vendors' ? 'Add Vendor' : 'Add Bill'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
        <div className="rounded-2xl kpi-card-blue text-white p-5">
          <p className="text-xs text-white/80 font-medium">Total Billed</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums">{formatBDT(totalBilled)}</p>
        </div>
        <div className="rounded-2xl kpi-card-green text-white p-5">
          <p className="text-xs text-white/80 font-medium">Total Paid</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums">{formatBDT(totalPaid)}</p>
        </div>
        <div className="rounded-2xl kpi-card-orange text-white p-5">
          <p className="text-xs text-white/80 font-medium">Payable Due</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums">{formatBDT(totalDue)}</p>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('vendors')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'vendors'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            Vendors ({vendors.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('bills')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'bills'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Vendor Bills ({bills.length})
          </button>
          <button
            type="button"
            onClick={() => openPayBillTab()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'pay'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Pay Bill ({dueBills.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('receipt')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === 'receipt'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Pay Bill Receipt
          </button>
        </div>

        {(tab === 'vendors' || tab === 'bills') && (
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('search')}
              className={`${inputClass} pl-8 py-1.5 text-xs`}
            />
          </div>
        )}
      </div>

      {/* Vendors Table */}
      {tab === 'vendors' && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-print">
          {filteredVendors.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No vendors added yet"
                description="Register suppliers for hardware, printing, internet, rent, or office supplies."
                actionLabel="Add Vendor"
                onAction={openNewVendor}
              />
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">ID</th>
                  <th className="py-3 px-4 font-medium">Vendor Name</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Contact</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredVendors.map((v) => (
                  <tr key={v.rowIndex} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-mono text-slate-500">{v['Vendor ID'] || '—'}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{v['Vendor Name']}</p>
                      {v.Address && <p className="text-[11px] text-slate-400 truncate max-w-[200px]">{v.Address}</p>}
                    </td>
                    <td className="py-3 px-4">{v.Category || '—'}</td>
                    <td className="py-3 px-4">
                      <p className="font-mono">{v.Mobile || '—'}</p>
                      {v['Contact Person'] && <p className="text-[11px] text-slate-400">{v['Contact Person']}</p>}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          String(v.Status).toLowerCase() === 'active'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {v.Status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openNewBill(v)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[11px] font-semibold hover:bg-blue-100"
                        >
                          + Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditVendor(v)}
                          className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord('Vendors', v.rowIndex, `Vendor "${v['Vendor Name']}"`)}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Bills Table */}
      {tab === 'bills' && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-print">
          {filteredBills.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No vendor bills recorded"
                description="Track vendor invoices, partial payments, and remaining payable dues."
                actionLabel="Add Bill"
                onAction={() => openNewBill()}
              />
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">Date / Bill No</th>
                  <th className="py-3 px-4 font-medium">Vendor</th>
                  <th className="py-3 px-4 font-medium">Description</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium text-right">Paid</th>
                  <th className="py-3 px-4 font-medium text-right">Due</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredBills.map((b) => {
                  const due = Math.max(0, toNumber(b['Due Amount']));
                  return (
                    <tr key={b.rowIndex} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-5">
                        <p className="font-mono whitespace-nowrap">{formatReadableDate(b.Date)}</p>
                        <p className="font-mono text-[11px] text-slate-400">{b['Bill No'] || '—'}</p>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        {b['Vendor Name']}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                        {b.Description || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatBDT(toNumber(b.Amount))}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatBDT(toNumber(b['Paid Amount']))}
                      </td>
                      <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${due > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {formatBDT(due)}
                      </td>
                      <td className="py-3 px-4 font-semibold">
                        <span className={due <= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                          {b.Status || (due <= 0 ? 'Paid' : 'Due')}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {due > 0 && (
                            <button
                              type="button"
                              onClick={() => markBillPaid(b)}
                              className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-100"
                            >
                              Pay Due
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedReceiptRow(String(b.rowIndex));
                              setTab('receipt');
                            }}
                            className="p-1.5 rounded text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            title="Open Pay Bill Receipt"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditBill(b)}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecord('Vendor Bills', b.rowIndex, `Vendor Bill "${b['Bill No']}"`)}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Vendor Bill Pay Tab */}
      {tab === 'pay' && (
        <section className="max-w-2xl mx-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm no-print">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Pay Vendor Bill
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Record a full or partial payment and generate a Vendor Pay Bill Receipt immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNewBill()}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              + New Bill
            </button>
          </div>

          {sortedBills.length === 0 ? (
            <div className="py-8">
              <EmptyState
                title="No vendor bills found"
                description="Create a vendor bill first before recording a payment."
                actionLabel="Add Bill"
                onAction={() => openNewBill()}
              />
            </div>
          ) : (
            <form onSubmit={submitBillPayment} className="mt-5 space-y-4">
              <Field label="Select Vendor Bill" required>
                <select
                  value={selectedPayBill ? String(selectedPayBill.rowIndex) : ''}
                  onChange={(e) => {
                    const row = e.target.value;
                    setPayBillRow(row);
                    const found = sortedBills.find((b) => String(b.rowIndex) === row);
                    setPayAmount(
                      found ? String(Math.max(0, toNumber(found['Due Amount']))) : ''
                    );
                    if (found?.['Payment Method']) {
                      setPayMethod(found['Payment Method']);
                    }
                    setPayError('');
                  }}
                  className={inputClass}
                >
                  {sortedBills.map((b) => {
                    const d = Math.max(0, toNumber(b['Due Amount']));
                    return (
                      <option key={b.rowIndex} value={String(b.rowIndex)}>
                        {b['Bill No'] || `ROW-${b.rowIndex}`} · {b['Vendor Name']} · Due: {formatBDT(d)} ({b.Status || (d <= 0 ? 'Paid' : 'Due')})
                      </option>
                    );
                  })}
                </select>
              </Field>

              {selectedPayBill && (() => {
                const total = toNumber(selectedPayBill.Amount);
                const alreadyPaid = toNumber(selectedPayBill['Paid Amount']);
                const currentDue = Math.max(0, total - alreadyPaid);
                const payingNow = Math.max(0, toNumber(payAmount));
                const nextPaid = Math.min(total, alreadyPaid + payingNow);
                const nextDue = Math.max(0, total - nextPaid);
                const nextStatus = nextDue <= 0 ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Due';
                return (
                  <>
                    <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs">
                      <div>
                        <p className="text-slate-500">Total Bill</p>
                        <p className="mt-0.5 font-mono font-bold text-slate-900 dark:text-slate-100">
                          {formatBDT(total)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Already Paid</p>
                        <p className="mt-0.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {formatBDT(alreadyPaid)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Current Due</p>
                        <p className="mt-0.5 font-mono font-bold text-amber-600 dark:text-amber-400">
                          {formatBDT(currentDue)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Field label="Payment Amount (BDT)" required>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          placeholder="0"
                          required
                          className={`${inputClass} font-mono`}
                        />
                      </Field>
                      <Field label="Payment Date" required>
                        <input
                          type="date"
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          required
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Payment Method">
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value)}
                          className={inputClass}
                        >
                          <option value="Cash">Cash</option>
                          <option value="bKash">bKash</option>
                          <option value="Nagad">Nagad</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                        </select>
                      </Field>
                    </div>

                    <Field label="Payment Note">
                      <input
                        value={payNote}
                        onChange={(e) => setPayNote(e.target.value)}
                        placeholder="Transaction ID, check number, or remarks…"
                        className={inputClass}
                      />
                    </Field>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 px-4 py-3 text-xs">
                      <span className="font-medium text-blue-700 dark:text-blue-300">
                        After payment: Paid {formatBDT(nextPaid)} · Remaining Due {formatBDT(nextDue)}
                      </span>
                      <span className="font-bold text-blue-800 dark:text-blue-200">
                        Status: {nextStatus}
                      </span>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={paySyncExpense}
                        onChange={(e) => setPaySyncExpense(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      Also record this payment automatically in <strong>Expense Data</strong>
                    </label>

                    {payError && (
                      <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                        {payError}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedReceiptRow(String(selectedPayBill.rowIndex));
                          setTab('receipt');
                        }}
                        className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        View Current Receipt
                      </button>
                      <button
                        type="submit"
                        disabled={payingBill || currentDue <= 0}
                        className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                      >
                        {payingBill && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Record Payment &amp; Open Receipt
                      </button>
                    </div>
                  </>
                );
              })()}
            </form>
          )}
        </section>
      )}

      {/* Interactive Vendor Pay Bill Receipt Tab */}
      {tab === 'receipt' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <select
              value={activeReceiptBill ? String(activeReceiptBill.rowIndex) : ''}
              onChange={(e) => setSelectedReceiptRow(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 min-w-[260px]"
            >
              {sortedBills.map((b) => (
                <option key={b.rowIndex} value={String(b.rowIndex)}>
                  {b['Bill No'] || `ROW-${b.rowIndex}`} · {b['Vendor Name']} · {formatBDT(toNumber(b['Paid Amount']))} paid
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-2">
              <ExportPdfButton
                targetRef={vendorReceiptRef}
                filename={`Vendor-Receipt-${activeReceiptBill?.['Bill No'] || activeReceiptBill?.['Vendor Name'] || 'vendor'}-${todayISO()}.pdf`}
                disabled={!activeReceiptBill}
                orientation="portrait"
              />
              <button
                type="button"
                disabled={!activeReceiptBill}
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Bill Receipt
              </button>
            </div>
          </div>

          {activeReceiptBill && (
            <div className="no-print max-w-3xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <label
                htmlFor="vendor-receipt-custom-note"
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0"
              >
                Note for Bill {activeReceiptBill['Bill No'] || `#${activeReceiptBill.rowIndex}`}:
              </label>
              <input
                id="vendor-receipt-custom-note"
                type="text"
                value={customReceiptNote}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomReceiptNote(val);
                  saveReceiptCustomNoteForKey(activeVendorReceiptKey, val);
                  setHasCustomOverride(true);
                }}
                placeholder="Write a custom note for this vendor receipt…"
                className={`${inputClass} py-1.5 text-xs flex-1`}
              />
              <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                {customReceiptNote && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomReceiptNote('');
                      saveReceiptCustomNoteForKey(activeVendorReceiptKey, '');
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
                      clearReceiptCustomNoteForKey(activeVendorReceiptKey);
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

          {!activeReceiptBill ? (
            <EmptyState
              title="No vendor bills yet"
              description="Add a vendor bill to generate a printable Vendor Pay Bill Receipt."
              actionLabel="Add Bill"
              onAction={() => openNewBill()}
            />
          ) : (
            <article
              ref={vendorReceiptRef}
              className="print-sheet relative overflow-hidden max-w-3xl mx-auto rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-sm p-6 sm:p-10 space-y-6"
            >
              <ReceiptWatermark sizeClass="w-80 h-80 sm:w-96 sm:h-96" opacityClass="opacity-[0.08]" />

              {/* Header */}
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
                      Vendor Bill Payment Receipt &amp; Voucher
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <p className="font-semibold text-[#2186F5]">VENDOR BILL RECEIPT</p>
                  <p className="font-mono text-slate-600 mt-0.5">
                    Bill No: {activeReceiptBill['Bill No'] || '—'}
                  </p>
                  <p className="font-mono text-slate-600">
                    Date: {formatReadableDate(activeReceiptBill.Date)}
                  </p>
                </div>
              </div>

              {/* Vendor Details */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50/90 border border-slate-200 text-xs">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-slate-900">
                    {activeReceiptBill['Vendor Name']}
                  </p>
                  {activeReceiptBill['Vendor ID'] && (
                    <p className="font-mono text-slate-600">
                      Vendor ID: {activeReceiptBill['Vendor ID']}
                    </p>
                  )}
                  {activeReceiptVendor?.Category && (
                    <p className="text-slate-600">
                      Category: {activeReceiptVendor.Category}
                    </p>
                  )}
                  {activeReceiptVendor?.Mobile && (
                    <p className="font-mono text-slate-600">
                      Mobile: {activeReceiptVendor.Mobile}
                    </p>
                  )}
                  {activeReceiptVendor?.Address && (
                    <p className="text-slate-600">
                      Address: {activeReceiptVendor.Address}
                    </p>
                  )}
                </div>
                <div className="text-right space-y-1">
                  <p className="text-slate-500">Payment Method</p>
                  <p className="font-semibold text-slate-900">
                    {activeReceiptBill['Payment Method'] || 'Cash'}
                  </p>
                  <p
                    className={`font-bold ${
                      Math.max(0, toNumber(activeReceiptBill['Due Amount'])) <= 0
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    Status: {activeReceiptBill.Status || (Math.max(0, toNumber(activeReceiptBill['Due Amount'])) <= 0 ? 'Paid' : 'Due')}
                  </p>
                </div>
              </div>

              {/* Bill Summary Table */}
              <div className="relative z-10">
                <h4 className="text-xs font-bold text-slate-700 mb-2">
                  Bill Payment Summary
                </h4>
                <table className="w-full text-left border-collapse text-xs border border-slate-200">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600">
                      <th className="py-2.5 px-3 border-b border-slate-200">Description</th>
                      <th className="py-2.5 px-3 border-b border-slate-200 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-2.5 px-3">
                        {activeReceiptBill.Description || 'Vendor Supply / Service Bill'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">
                        {formatBDT(toNumber(activeReceiptBill.Amount))}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3">Paid Amount</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700">
                        {formatBDT(toNumber(activeReceiptBill['Paid Amount']))}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-bold text-sm">
                      <td className="py-3 px-3 text-slate-900">Remaining Payable Due</td>
                      <td className="py-3 px-3 text-right font-mono text-amber-700">
                        {formatBDT(Math.max(0, toNumber(activeReceiptBill['Due Amount'])))}
                      </td>
                    </tr>
                  </tbody>
                </table>
                {activeReceiptBill.Note && (
                  <p className="mt-2.5 text-xs text-slate-600">
                    <strong>Note / Payment Log:</strong> {activeReceiptBill.Note}
                  </p>
                )}
              </div>

              {/* Signatures */}
              <div className="relative z-10 pt-8 grid grid-cols-2 gap-10 items-end text-center text-xs text-slate-600">
                <div className="flex flex-col items-center justify-end">
                  <div className="h-16" />
                  <div className="w-full border-t border-slate-400 pt-1.5">
                    Vendor / Received By
                  </div>
                </div>
                <AuthorizedSignatureBlock label="Authorized Signature · Computer Training Land" />
              </div>

              <ReceiptCustomNote text={customReceiptNote} receiptKey={activeVendorReceiptKey} />
              <ReceiptFooterAddress />
            </article>
          )}
        </div>
      )}

      {/* Vendor Modal */}
      {vModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 no-print">
          <form
            onSubmit={submitVendor}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
          >
            <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h3 className="text-base font-semibold">{editingVendor ? 'Edit Vendor' : 'Add Vendor'}</h3>
              <button type="button" onClick={() => setVModal(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Vendor ID">
                <input value={vForm['Vendor ID']} onChange={(e) => setVForm({ ...vForm, 'Vendor ID': e.target.value })} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Vendor Name" required>
                <input value={vForm['Vendor Name']} onChange={(e) => setVForm({ ...vForm, 'Vendor Name': e.target.value })} required className={inputClass} />
              </Field>
              <Field label="Category">
                <input
                  list="ctl-vendor-cats"
                  value={vForm.Category}
                  onChange={(e) => setVForm({ ...vForm, Category: e.target.value })}
                  className={inputClass}
                />
                <datalist id="ctl-vendor-cats">
                  <option value="Hardware / Equipment" />
                  <option value="Printing & Stationery" />
                  <option value="Internet & Utility" />
                  <option value="Office Rent" />
                  <option value="Software & Hosting" />
                </datalist>
              </Field>
              <Field label="Contact Person">
                <input value={vForm['Contact Person']} onChange={(e) => setVForm({ ...vForm, 'Contact Person': e.target.value })} className={inputClass} />
              </Field>
              <Field label="Mobile">
                <input value={vForm.Mobile} onChange={(e) => setVForm({ ...vForm, Mobile: e.target.value })} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Email">
                <input type="email" value={vForm.Email} onChange={(e) => setVForm({ ...vForm, Email: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Address">
                <input value={vForm.Address} onChange={(e) => setVForm({ ...vForm, Address: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Status">
                <select value={vForm.Status} onChange={(e) => setVForm({ ...vForm, Status: e.target.value })} className={inputClass}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </Field>
              <div className="sm:col-span-2">
                <Field label="Note">
                  <textarea rows={2} value={vForm.Note} onChange={(e) => setVForm({ ...vForm, Note: e.target.value })} className={inputClass} />
                </Field>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" onClick={() => setVModal(false)} className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700">{t('cancel')}</button>
              <button type="submit" disabled={savingV} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60">
                {savingV && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bill Modal */}
      {bModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 no-print">
          <form
            onSubmit={submitBill}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
          >
            <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h3 className="text-base font-semibold">{editingBill ? 'Edit Vendor Bill' : 'Add Vendor Bill'}</h3>
              <button type="button" onClick={() => setBModal(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Bill No">
                <input value={bForm['Bill No']} onChange={(e) => setBForm({ ...bForm, 'Bill No': e.target.value })} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Date">
                <input type="date" value={bForm.Date} onChange={(e) => setBForm({ ...bForm, Date: e.target.value })} className={inputClass} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Vendor Name" required>
                  <input
                    list="ctl-vendors-list"
                    value={bForm['Vendor Name']}
                    onChange={(e) => handleSelectVendorForBill(e.target.value)}
                    required
                    className={inputClass}
                  />
                  <datalist id="ctl-vendors-list">
                    {vendors.map((v) => (
                      <option key={v.rowIndex} value={v['Vendor Name']} />
                    ))}
                  </datalist>
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Description">
                  <input value={bForm.Description} onChange={(e) => setBForm({ ...bForm, Description: e.target.value })} className={inputClass} />
                </Field>
              </div>
              <Field label="Bill Amount (BDT)" required>
                <input type="number" min="0" step="any" value={bForm.Amount} onChange={(e) => setBForm({ ...bForm, Amount: e.target.value })} required className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Paid Amount (BDT)">
                <input type="number" min="0" step="any" value={bForm['Paid Amount']} onChange={(e) => setBForm({ ...bForm, 'Paid Amount': e.target.value })} className={`${inputClass} font-mono`} />
              </Field>
              <Field label="Payment Method">
                <select value={bForm['Payment Method']} onChange={(e) => setBForm({ ...bForm, 'Payment Method': e.target.value })} className={inputClass}>
                  <option value="Cash">Cash</option>
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </Field>
              <div className="flex flex-col justify-center rounded-xl bg-slate-50 dark:bg-slate-800/60 px-4 py-2">
                <span className="text-[11px] text-slate-500">Due / Status</span>
                <span className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400">
                  {formatBDT(billDue)} ({billStatus})
                </span>
              </div>
              {!editingBill && (
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncToExpense}
                    onChange={(e) => setSyncToExpense(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Also record paid amount automatically in <strong>Expense Data</strong>
                </label>
              )}
              <div className="sm:col-span-2">
                <Field label="Note">
                  <input value={bForm.Note} onChange={(e) => setBForm({ ...bForm, Note: e.target.value })} className={inputClass} />
                </Field>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" onClick={() => setBModal(false)} className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700">{t('cancel')}</button>
              <button type="submit" disabled={savingB} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60">
                {savingB && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
