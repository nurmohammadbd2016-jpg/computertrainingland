import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Download,
  Search,
  X,
  Loader2,
  Camera,
  User,
} from 'lucide-react';
import type { CrmCustomerRecord, SheetTabName } from '../types';
import {
  csvEscape,
  downloadTextFile,
  formatBDT,
  formatReadableDate,
  todayISO,
  toNumber,
} from '../utils/format';
import { compressImageToDataUrl } from '../utils/image';
import { useLanguage } from '../i18n/LanguageContext';
import { EmptyState, Field, inputClass } from './ui';

const CUSTOMER_TYPES = [
  'Prospective Student',
  'Corporate Client',
  'Service Client',
  'Alumni',
  'Referral Partner',
];

const PIPELINE_STAGES = ['Lead', 'Contacted', 'Follow-Up', 'Converted', 'Lost'];

const STAGE_STYLE: Record<string, string> = {
  Lead: 'text-blue-600 dark:text-blue-400',
  Contacted: 'text-indigo-600 dark:text-indigo-400',
  'Follow-Up': 'text-amber-600 dark:text-amber-400',
  Converted: 'text-emerald-600 dark:text-emerald-400',
  Lost: 'text-slate-400',
};

export function CrmView({
  customers,
  onSaveRecord,
  onDeleteRecord,
}: {
  customers: CrmCustomerRecord[];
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
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmCustomerRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    Date: todayISO(),
    'Customer ID': '',
    'Customer Name': '',
    'Customer Type': 'Prospective Student',
    Mobile: '',
    Email: '',
    Company: '',
    Address: '',
    Source: 'Walk-in',
    Stage: 'Lead',
    'Follow-Up Date': '',
    'Estimated Value': '',
    Note: '',
    'Customer Photo': '',
  });

  const q = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    return customers
      .filter((c) => {
        if (stageFilter !== 'ALL' && c.Stage !== stageFilter) return false;
        if (typeFilter !== 'ALL' && c['Customer Type'] !== typeFilter) return false;
        if (!q) return true;
        return (
          String(c['Customer Name'] || '').toLowerCase().includes(q) ||
          String(c.Mobile || '').toLowerCase().includes(q) ||
          String(c.Company || '').toLowerCase().includes(q) ||
          String(c['Customer Type'] || '').toLowerCase().includes(q) ||
          String(c.Source || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.Date || '').localeCompare(String(a.Date || '')));
  }, [customers, stageFilter, typeFilter, q]);

  const pipelineValue = useMemo(
    () =>
      customers
        .filter((c) => c.Stage !== 'Lost')
        .reduce((acc, c) => acc + toNumber(c['Estimated Value']), 0),
    [customers]
  );

  const convertedCount = useMemo(
    () => customers.filter((c) => c.Stage === 'Converted').length,
    [customers]
  );

  function openNew() {
    setEditing(null);
    setForm({
      Date: todayISO(),
      'Customer ID': `CRM-${String(customers.length + 1).padStart(3, '0')}`,
      'Customer Name': '',
      'Customer Type': 'Prospective Student',
      Mobile: '',
      Email: '',
      Company: '',
      Address: '',
      Source: 'Walk-in',
      Stage: 'Lead',
      'Follow-Up Date': '',
      'Estimated Value': '',
      Note: '',
      'Customer Photo': '',
    });
    setPhotoError('');
    setModalOpen(true);
  }

  function openEdit(c: CrmCustomerRecord) {
    setEditing(c);
    setForm({
      Date: String(c.Date || todayISO()).slice(0, 10),
      'Customer ID': String(c['Customer ID'] || ''),
      'Customer Name': String(c['Customer Name'] || ''),
      'Customer Type': String(c['Customer Type'] || 'Prospective Student'),
      Mobile: String(c.Mobile || ''),
      Email: String(c.Email || ''),
      Company: String(c.Company || ''),
      Address: String(c.Address || ''),
      Source: String(c.Source || 'Walk-in'),
      Stage: String(c.Stage || 'Lead'),
      'Follow-Up Date': String(c['Follow-Up Date'] || '').slice(0, 10),
      'Estimated Value': String(c['Estimated Value'] ?? ''),
      Note: String(c.Note || ''),
      'Customer Photo': String(c['Customer Photo'] || ''),
    });
    setPhotoError('');
    setModalOpen(true);
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setPhotoError('');
    try {
      const dataUrl = await compressImageToDataUrl(file, 180, 0.72);
      setForm((prev) => ({ ...prev, 'Customer Photo': dataUrl }));
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Failed to process customer photo.'
      );
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form['Customer Name'].trim()) return;
    setSaving(true);
    try {
      await onSaveRecord('CRM Customers', form, editing?.rowIndex);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  function exportCsv() {
    const headers = [
      'Date',
      'Customer ID',
      'Customer Name',
      'Customer Type',
      'Mobile',
      'Email',
      'Company',
      'Address',
      'Source',
      'Stage',
      'Follow-Up Date',
      'Estimated Value',
      'Note',
    ];
    const rows = filtered.map((c) =>
      headers.map((h) => (c as unknown as Record<string, unknown>)[h] ?? '')
    );
    const csv = [
      headers.map(csvEscape).join(','),
      ...rows.map((r) => r.map(csvEscape).join(',')),
    ].join('\n');
    downloadTextFile('ctl-crm-customers.csv', csv, 'text/csv;charset=utf-8');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('crm.title')}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Track prospective students, corporate clients, referrals, follow-ups, and conversions.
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
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Customer
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl kpi-card-blue text-white p-5">
          <p className="text-xs text-white/80 font-medium">Total Customers</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{customers.length}</p>
        </div>
        <div className="rounded-2xl kpi-card-green text-white p-5">
          <p className="text-xs text-white/80 font-medium">Converted</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{convertedCount}</p>
        </div>
        <div className="rounded-2xl kpi-card-pink text-white p-5">
          <p className="text-xs text-white/80 font-medium">Pipeline Value</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums">
            {formatBDT(pipelineValue)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
          >
            <option value="ALL">All Types</option>
            {CUSTOMER_TYPES.map((ct) => (
              <option key={ct} value={ct}>
                {ct}
              </option>
            ))}
          </select>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
          >
            <option value="ALL">All Stages</option>
            {PIPELINE_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No CRM records found"
              description="Add prospective students, corporate clients, or referral partners to start tracking follow-ups."
              actionLabel="Add Customer"
              onAction={openNew}
            />
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                <th className="py-3 px-5 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Type &amp; Source</th>
                <th className="py-3 px-4 font-medium">Contact</th>
                <th className="py-3 px-4 font-medium">Stage</th>
                <th className="py-3 px-4 font-medium">Follow-Up</th>
                <th className="py-3 px-4 font-medium text-right">Est. Value</th>
                <th className="py-3 px-5 font-medium text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filtered.map((c) => (
                <tr key={c.rowIndex} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-5">
                    <div className="flex items-center gap-2.5">
                      {c['Customer Photo'] ? (
                        <img
                          src={String(c['Customer Photo'])}
                          alt={c['Customer Name']}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-slate-800 flex items-center justify-center text-blue-500 dark:text-slate-400 shrink-0">
                          <User className="w-4 h-4" />
                        </div>
                      )}
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {c['Customer Name']}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {c['Customer ID'] || '—'}{c.Company ? ` · ${c.Company}` : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-700 dark:text-slate-300">
                      {c['Customer Type'] || '—'}
                    </p>
                    <p className="text-[11px] text-slate-400">{c.Source || '—'}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-mono">{c.Mobile || '—'}</p>
                    {c.Email && <p className="text-[11px] text-slate-400">{c.Email}</p>}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`font-semibold ${STAGE_STYLE[c.Stage] || 'text-slate-600'}`}>
                      {c.Stage || 'Lead'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono whitespace-nowrap">
                    {c['Follow-Up Date'] ? formatReadableDate(c['Follow-Up Date']) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                    {toNumber(c['Estimated Value']) > 0
                      ? formatBDT(toNumber(c['Estimated Value']))
                      : '—'}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        aria-label={`Edit ${c['Customer Name']}`}
                        className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onDeleteRecord(
                            'CRM Customers',
                            c.rowIndex,
                            `CRM Customer "${c['Customer Name']}"`
                          )
                        }
                        aria-label={`Delete ${c['Customer Name']}`}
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

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
          >
            <div className="sticky top-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h3 className="text-base font-semibold">
                {editing ? 'Edit CRM Customer' : 'Add CRM Customer'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Customer Photo Upload Block */}
              <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                {form['Customer Photo'] ? (
                  <img
                    src={form['Customer Photo']}
                    alt="Customer preview"
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                )}
                <div className="flex-1 min-w-[180px] space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoPick}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-medium disabled:opacity-60"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      Upload Photo
                    </button>
                    {form['Customer Photo'] && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, 'Customer Photo': '' }))
                        }
                        className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Saved directly to the Customer Photo column in CRM Customers sheet.
                  </p>
                  {photoError && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">{photoError}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Customer ID">
                <input
                  value={form['Customer ID']}
                  onChange={(e) => setForm({ ...form, 'Customer ID': e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Date">
                <input
                  type="date"
                  value={form.Date}
                  onChange={(e) => setForm({ ...form, Date: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Customer Name" required>
                <input
                  value={form['Customer Name']}
                  onChange={(e) => setForm({ ...form, 'Customer Name': e.target.value })}
                  required
                  className={inputClass}
                />
              </Field>
              <Field label="Customer Type">
                <select
                  value={form['Customer Type']}
                  onChange={(e) => setForm({ ...form, 'Customer Type': e.target.value })}
                  className={inputClass}
                >
                  {CUSTOMER_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Mobile">
                <input
                  value={form.Mobile}
                  onChange={(e) => setForm({ ...form, Mobile: e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  value={form.Email}
                  onChange={(e) => setForm({ ...form, Email: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Company / Organization">
                <input
                  value={form.Company}
                  onChange={(e) => setForm({ ...form, Company: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Lead Source">
                <input
                  list="ctl-crm-sources"
                  value={form.Source}
                  onChange={(e) => setForm({ ...form, Source: e.target.value })}
                  className={inputClass}
                />
                <datalist id="ctl-crm-sources">
                  <option value="Walk-in" />
                  <option value="Facebook" />
                  <option value="Phone Call" />
                  <option value="Referral" />
                  <option value="Website" />
                </datalist>
              </Field>
              <Field label="Pipeline Stage">
                <select
                  value={form.Stage}
                  onChange={(e) => setForm({ ...form, Stage: e.target.value })}
                  className={inputClass}
                >
                  {PIPELINE_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Follow-Up Date">
                <input
                  type="date"
                  value={form['Follow-Up Date']}
                  onChange={(e) => setForm({ ...form, 'Follow-Up Date': e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Estimated Value (BDT)">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={form['Estimated Value']}
                  onChange={(e) => setForm({ ...form, 'Estimated Value': e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Address">
                <input
                  value={form.Address}
                  onChange={(e) => setForm({ ...form, Address: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Note">
                  <textarea
                    rows={2}
                    value={form.Note}
                    onChange={(e) => setForm({ ...form, Note: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
