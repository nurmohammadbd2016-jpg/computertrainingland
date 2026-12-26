import React, { useState } from 'react';
import { Plus, Trash2, Loader2, Pencil, Check, X } from 'lucide-react';
import type { CourseItem, InvoiceRecord, SettingsData, StudentRecord } from '../types';
import { formatBDT, toNumber } from '../utils/format';
import { inputClass } from './ui';

export function CoursesView({
  settings,
  students,
  invoices,
  onAddSetting,
  onUpdateSetting,
  onDeleteSetting,
}: {
  settings: SettingsData;
  students: StudentRecord[];
  invoices: InvoiceRecord[];
  onAddSetting: (
    column: 'incomeCategory' | 'expenseCategory' | 'course',
    value: string,
    description?: string,
    price?: string
  ) => Promise<void>;
  onUpdateSetting: (
    column: 'incomeCategory' | 'expenseCategory' | 'course',
    rowIndex: number,
    value: string,
    description?: string,
    price?: string
  ) => Promise<void>;
  onDeleteSetting: (
    column: 'incomeCategory' | 'expenseCategory' | 'course',
    rowIndex: number
  ) => Promise<void>;
}) {
  const [courseName, setCourseName] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [coursePrice, setCoursePrice] = useState('');
  const [incomeCat, setIncomeCat] = useState('');
  const [expenseCat, setExpenseCat] = useState('');
  const [busyKey, setBusyKey] = useState('');

  // Inline course edit state
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');

  async function handleAdd(
    e: React.FormEvent,
    col: 'incomeCategory' | 'expenseCategory' | 'course',
    val: string,
    desc?: string,
    price?: string,
    clear?: () => void
  ) {
    e.preventDefault();
    if (!val.trim()) return;
    setBusyKey(col);
    try {
      await onAddSetting(col, val.trim(), desc?.trim(), price?.trim() ?? '');
      if (clear) clear();
    } finally {
      setBusyKey('');
    }
  }

  function startEditCourse(c: CourseItem) {
    setEditingCourse(c);
    setEditName(c.name);
    setEditDesc(c.description);
    setEditPrice(c.price || '');
  }

  async function saveEditCourse() {
    if (!editingCourse || !editName.trim()) return;
    setBusyKey(`edit-${editingCourse.rowIndex}`);
    try {
      await onUpdateSetting(
        'course',
        editingCourse.rowIndex,
        editName.trim(),
        editDesc.trim(),
        editPrice.trim()
      );
      setEditingCourse(null);
    } finally {
      setBusyKey('');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Courses &amp; Settings
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Synced directly with the Settings tab (Columns A–G: Col E Course Price, Col F Course Color, Col G Cell G2 Delete Password).
        </p>
        {settings.hasPriceColumn === false && (
          <p className="mt-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
            Your live Google Apps Script deployment is still running an older version that does not read Column E (Course Price). Copy the latest script from <strong>Apps Script Guide</strong> and click <strong>Deploy → Manage deployments → Edit → New version → Deploy</strong>.
          </p>
        )}
        {settings.deletePasswordSupported === false ? (
          <p className="mt-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
            Redeploy the latest Google Apps Script to enable server-side delete password verification from <strong>Settings!G2</strong> and the new tabs (Teachers, Payroll, CRM, Vendors, Govtreg).
          </p>
        ) : settings.hasDeletePassword === false ? (
          <p className="mt-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
            No delete password is set yet in your Google Sheet. Open the <strong>Settings</strong> tab and enter your secret delete confirmation password in cell <strong>G2</strong>.
          </p>
        ) : null}
        {settings.settingsTabFound === false && (
          <p className="mt-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
            Could not find a tab named <strong>Settings</strong> (or <strong>Setting</strong>) in your Google Sheet. Check the tab name and click Sync.
          </p>
        )}
      </div>

      {/* Course Management */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Course Catalog (Settings Columns C, D &amp; E)
          </h3>
        </div>

        <form
          onSubmit={(e) =>
            handleAdd(e, 'course', courseName, courseDesc, coursePrice, () => {
              setCourseName('');
              setCourseDesc('');
              setCoursePrice('');
            })
          }
          className="p-5 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <input
            type="text"
            value={courseName}
            onChange={(e) => setCourseName(e.target.value)}
            placeholder="Course name (Col C)"
            className={`${inputClass} sm:col-span-3`}
            required
          />
          <input
            type="text"
            value={courseDesc}
            onChange={(e) => setCourseDesc(e.target.value)}
            placeholder="Course description (Col D)"
            className={`${inputClass} sm:col-span-5`}
          />
          <input
            type="number"
            step="any"
            min="0"
            value={coursePrice}
            onChange={(e) => setCoursePrice(e.target.value)}
            placeholder="Price ৳ (Col E, optional)"
            className={`${inputClass} sm:col-span-2 font-mono tabular-nums`}
          />
          <button
            type="submit"
            disabled={busyKey === 'course'}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium disabled:opacity-60 whitespace-nowrap"
          >
            {busyKey === 'course' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            Add Course
          </button>
        </form>

        {settings.courses.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No courses listed in the Settings tab yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-6 font-medium">Course Name (C)</th>
                  <th className="py-2.5 px-4 font-medium">Description (D)</th>
                  <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">
                    Default Price (E)
                  </th>
                  <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">
                    Enrolled
                  </th>
                  <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">
                    Invoiced
                  </th>
                  <th className="py-2.5 px-6 font-medium text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {settings.courses.map((c) => {
                  const isEditing = editingCourse?.rowIndex === c.rowIndex;
                  const enrolled = students.filter(
                    (s) =>
                      String(s['Course Category'] || '').toLowerCase() ===
                      c.name.toLowerCase()
                  ).length;
                  const invoiced = invoices
                    .filter(
                      (i) =>
                        String(i['Course Name'] || '').toLowerCase() ===
                        c.name.toLowerCase()
                    )
                    .reduce((acc, i) => acc + toNumber(i.Amount), 0);

                  return (
                    <tr
                      key={`${c.rowIndex}-${c.name}`}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-6 text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className={`${inputClass} py-1 text-xs`}
                          />
                        ) : (
                          c.name
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            className={`${inputClass} py-1 text-xs`}
                          />
                        ) : (
                          c.description || '—'
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value)}
                            placeholder="Blank"
                            className={`${inputClass} py-1 text-xs font-mono text-right w-28 ml-auto`}
                          />
                        ) : c.price ? (
                          formatBDT(c.price)
                        ) : (
                          <span className="text-slate-400 italic">Blank</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {enrolled}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                        {formatBDT(invoiced)}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={saveEditCourse}
                              disabled={busyKey === `edit-${c.rowIndex}`}
                              className="p-1.5 rounded text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                              aria-label="Save course"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCourse(null)}
                              className="p-1.5 rounded text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                              aria-label="Cancel edit"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditCourse(c)}
                              aria-label={`Edit ${c.name}`}
                              className="p-1.5 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSetting('course', c.rowIndex)}
                              aria-label={`Delete ${c.name}`}
                              className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Income & Expense Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Income Categories (Column A)
            </h3>
          </div>
          <form
            onSubmit={(e) =>
              handleAdd(e, 'incomeCategory', incomeCat, '', '', () =>
                setIncomeCat('')
              )
            }
            className="p-4 flex gap-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40"
          >
            <input
              type="text"
              value={incomeCat}
              onChange={(e) => setIncomeCat(e.target.value)}
              placeholder="New income category"
              className={inputClass}
              required
            />
            <button
              type="submit"
              disabled={busyKey === 'incomeCategory'}
              className="px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              Add
            </button>
          </form>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {settings.incomeCategories.length === 0 ? (
              <li className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No income categories yet.
              </li>
            ) : (
              settings.incomeCategories.map((item) => (
                <li
                  key={`${item.rowIndex}-${item.value}`}
                  className="flex items-center justify-between gap-3 px-6 py-2.5 text-xs text-slate-800 dark:text-slate-200"
                >
                  <span>{item.value}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteSetting('incomeCategory', item.rowIndex)}
                    aria-label={`Remove ${item.value}`}
                    className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Expense Categories (Column B)
            </h3>
          </div>
          <form
            onSubmit={(e) =>
              handleAdd(e, 'expenseCategory', expenseCat, '', '', () =>
                setExpenseCat('')
              )
            }
            className="p-4 flex gap-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40"
          >
            <input
              type="text"
              value={expenseCat}
              onChange={(e) => setExpenseCat(e.target.value)}
              placeholder="New expense category"
              className={inputClass}
              required
            />
            <button
              type="submit"
              disabled={busyKey === 'expenseCategory'}
              className="px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              Add
            </button>
          </form>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {settings.expenseCategories.length === 0 ? (
              <li className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No expense categories yet.
              </li>
            ) : (
              settings.expenseCategories.map((item) => (
                <li
                  key={`${item.rowIndex}-${item.value}`}
                  className="flex items-center justify-between gap-3 px-6 py-2.5 text-xs text-slate-800 dark:text-slate-200"
                >
                  <span>{item.value}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteSetting('expenseCategory', item.rowIndex)}
                    aria-label={`Remove ${item.value}`}
                    className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}
