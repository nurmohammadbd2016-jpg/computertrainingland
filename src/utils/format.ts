import type {
  CalendarCourseEvent,
  IncomeRecord,
  InvoiceGroup,
  InvoiceRecord,
  StudentRecord,
  UnifiedTransaction,
  WorkspaceData,
} from '../types';

export function toNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^0-9.-]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/**
 * Formats a mobile/contact/ID value strictly as plain text so leading zeros
 * are preserved and scientific notation or number formatting is avoided.
 */
export function formatPlainTextPhone(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return value.toLocaleString('fullwide', { useGrouping: false });
  }
  const str = String(value).replace(/\u00A0/g, ' ').trim().replace(/^'+/, '');
  if (!str) return '';
  // Convert scientific notation string (e.g. 1.71235E+09) back to digits if encountered
  if (/^\d+(?:\.\d+)?[eE][+-]?\d+$/.test(str)) {
    const num = Number(str);
    if (Number.isFinite(num)) {
      return num.toLocaleString('fullwide', { useGrouping: false });
    }
  }
  return str;
}

export function formatBDT(amount: unknown, decimals = 0): string {
  const num = toNumber(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(num));
  return `${num < 0 ? '-' : ''}৳ ${formatted}`;
}

export function formatShortBDT(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}৳${(abs / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `${sign}৳${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}৳${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${sign}৳${abs.toFixed(0)}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function generateInvoiceRef(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `INV-${y}${m}${day}-${rand}`;
}

export function normalizeDateISO(value: unknown): string {
  if (!value) return '';
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

export function formatReadableDate(dateStr: string): string {
  const iso = normalizeDateISO(dateStr);
  if (!iso) return dateStr || '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getMonthKey(dateStr: string): string {
  const iso = normalizeDateISO(dateStr);
  return iso ? iso.slice(0, 7) : '';
}

export function formatMonthLabel(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export function isDateInRange(
  dateStr: unknown,
  fromDate: string,
  toDate: string
): boolean {
  if (!fromDate && !toDate) return true;
  const iso = normalizeDateISO(dateStr);
  if (!iso) return false;
  if (fromDate && iso < fromDate) return false;
  if (toDate && iso > toDate) return false;
  return true;
}

export function formatDateRangeLabel(fromDate: string, toDate: string): string {
  if (fromDate && toDate) {
    return `${formatReadableDate(fromDate)} – ${formatReadableDate(toDate)}`;
  }
  if (fromDate) return `From ${formatReadableDate(fromDate)}`;
  if (toDate) return `Up to ${formatReadableDate(toDate)}`;
  return 'All dates';
}

const WEEKDAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/**
 * Normalizes times like "9:30", "09:30", "9:30 AM", "2:15 PM", or
 * Google Sheets Date serials ("1899-12-30T09:30:00") into 24-hour "HH:mm".
 */
export function normalizeTimeHHMM(value: unknown): string {
  if (!value) return '';
  const str = String(value).replace(/\u00A0/g, ' ').trim().replace(/^'+/, '');
  if (!str) return '';

  // Match 12-hour format e.g. "9:30 AM", "12:00 pm", "2 PM"
  const ampmMatch = str.match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(AM|PM)$/i);
  if (ampmMatch) {
    let hr = Number(ampmMatch[1]);
    const min = Number(ampmMatch[2] || '0');
    const mer = ampmMatch[3].toUpperCase();
    if (hr < 1 || hr > 12 || min < 0 || min > 59) return '';
    if (mer === 'AM' && hr === 12) hr = 0;
    if (mer === 'PM' && hr !== 12) hr += 12;
    return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  }

  // Match 24-hour "HH:mm" or "HH:mm:ss"
  const h24Match = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (h24Match) {
    const hr = Number(h24Match[1]);
    const min = Number(h24Match[2]);
    if (hr >= 0 && hr <= 23 && min >= 0 && min <= 59) {
      return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  }

  // Match ISO timestamp e.g. "1899-12-30T09:30:00.000Z"
  const isoTime = str.match(/T(\d{2}):(\d{2})/);
  if (isoTime) {
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
      return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
    }
  }

  return '';
}

export function timeHHMMToMinutes(hhmm: string): number | null {
  const norm = normalizeTimeHHMM(hhmm);
  if (!norm) return null;
  const [h, m] = norm.split(':').map(Number);
  return h * 60 + m;
}

export function addMinutesToHHMM(hhmm: string, minsToAdd: number): string {
  const base = timeHHMMToMinutes(hhmm);
  if (base === null) return '';
  const clamped = Math.min(23 * 60 + 59, Math.max(0, base + minsToAdd));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

export function formatTime12h(value: unknown): string {
  const norm = normalizeTimeHHMM(value);
  if (!norm) return '';
  const [h, m] = norm.split(':').map(Number);
  const mer = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${mer}`;
}

export function formatBatchTimeRange(
  startTime: unknown,
  endTime: unknown
): string {
  const s = formatTime12h(startTime);
  const e = formatTime12h(endTime);
  if (s && e) return `${s} – ${e}`;
  if (s) return s;
  return '';
}

export function parseBatchDaysList(batchDays: unknown): string[] {
  const str = String(batchDays || '').trim();
  if (!str) return [];
  const lower = str.toLowerCase();
  if (lower === 'daily' || lower === 'every day' || lower === 'everyday') {
    return [];
  }
  const map: Record<string, string> = {
    sun: 'Sun',
    sunday: 'Sun',
    mon: 'Mon',
    monday: 'Mon',
    tue: 'Tue',
    tues: 'Tue',
    tuesday: 'Tue',
    wed: 'Wed',
    wednesday: 'Wed',
    thu: 'Thu',
    thur: 'Thu',
    thurs: 'Thu',
    thursday: 'Thu',
    fri: 'Fri',
    friday: 'Fri',
    sat: 'Sat',
    saturday: 'Sat',
  };
  const out = new Set<string>();
  str.split(/[,/|\s]+/).forEach((tok) => {
    const k = tok.trim().toLowerCase();
    if (map[k]) out.add(map[k]);
  });
  return Array.from(out);
}

/**
 * Returns true when a calendar event is active on the given YYYY-MM-DD date,
 * respecting both its course date span and optional batch weekdays.
 */
export function eventRunsOnDate(
  ev: Pick<CalendarCourseEvent, 'startDate' | 'endDate' | 'batchDays'>,
  iso: string
): boolean {
  if (!iso || ev.startDate > iso || ev.endDate < iso) return false;
  const days = parseBatchDaysList(ev.batchDays);
  if (days.length === 0) return true;
  const [y, m, d] = iso.split('-').map(Number);
  const wd = WEEKDAY_ABBR[new Date(y, (m || 1) - 1, d || 1).getDay()];
  return days.includes(wd);
}

export function isValidGasUrl(url: string): boolean {
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'script.google.com' ||
        parsed.hostname === 'script.googleusercontent.com') &&
      parsed.pathname.includes('/macros/')
    );
  } catch {
    return false;
  }
}

export function isFeeCollectionType(rawType: string): boolean {
  const lower = String(rawType || '').toLowerCase();
  return lower.includes('fee');
}

export interface ParsedNoteMeta {
  invoiceRef: string;
  studentName: string;
  studentId: string;
  mobileNumber: string;
  customNote: string;
}

/**
 * Encodes optional Invoice Ref & Student metadata inside Note without changing
 * the user's exact Google Sheet column layout.
 */
export function buildNoteMeta(meta: Partial<ParsedNoteMeta>): string {
  const parts: string[] = [];
  if (meta.invoiceRef?.trim()) parts.push(`Ref: ${meta.invoiceRef.trim()}`);
  if (meta.studentName?.trim()) parts.push(`Student: ${meta.studentName.trim()}`);
  if (meta.studentId?.trim()) parts.push(`ID: ${meta.studentId.trim()}`);
  if (meta.mobileNumber?.trim()) parts.push(`Mobile: ${meta.mobileNumber.trim()}`);
  if (meta.customNote?.trim()) parts.push(meta.customNote.trim());
  return parts.join(' | ');
}

export function buildInvoiceNote(meta: {
  invoiceRef?: string;
  studentName: string;
  studentId: string;
  mobileNumber: string;
  customNote: string;
}): string {
  return buildNoteMeta(meta);
}

export function parseInvoiceNote(note: string): ParsedNoteMeta {
  const raw = String(note || '').trim();
  let invoiceRef = '';
  let studentName = '';
  let studentId = '';
  let mobileNumber = '';
  const remaining: string[] = [];

  if (!raw) {
    return { invoiceRef, studentName, studentId, mobileNumber, customNote: '' };
  }

  raw.split('|').forEach((segment) => {
    const s = segment.trim();
    if (!s) return;
    const refMatch = s.match(/^(?:Ref|InvoiceRef|INV):\s*(.+)$/i);
    const stuMatch = s.match(/^Student:\s*(.+)$/i);
    const idMatch = s.match(/^ID:\s*(.+)$/i);
    const mobMatch = s.match(/^(?:Mobile|Phone|Tel):\s*(.+)$/i);
    if (refMatch && !invoiceRef) {
      invoiceRef = refMatch[1].trim();
    } else if (stuMatch && !studentName) {
      studentName = stuMatch[1].trim();
    } else if (idMatch && !studentId) {
      studentId = idMatch[1].trim();
    } else if (mobMatch && !mobileNumber) {
      mobileNumber = mobMatch[1].trim();
    } else {
      remaining.push(s);
    }
  });

  return {
    invoiceRef,
    studentName,
    studentId,
    mobileNumber,
    customNote: remaining.join(' | '),
  };
}

export function buildUnifiedTransactions(data: WorkspaceData): UnifiedTransaction[] {
  const items: UnifiedTransaction[] = [];

  data.income.forEach((row) => {
    const isFee = isFeeCollectionType(row.Type);
    const meta = parseInvoiceNote(row.Note);
    items.push({
      id: `inc-${row.rowIndex}`,
      sheetName: 'Income Data',
      rowIndex: row.rowIndex,
      date: normalizeDateISO(row.Date) || normalizeDateISO(row.Timestamp),
      type: isFee ? 'Receive Payment Students Fee Collection' : 'Income',
      category: String(row['Received By Item'] || 'General Income'),
      party: String(row['Received From'] || meta.studentName || '—'),
      recipientNo: formatPlainTextPhone(row['Recipient No'] || meta.mobileNumber || ''),
      amount: toNumber(row.Amount),
      note: meta.customNote || String(row.Note || ''),
      invoiceRef: meta.invoiceRef || undefined,
      raw: row,
    });
  });

  data.expense.forEach((row) => {
    items.push({
      id: `exp-${row.rowIndex}`,
      sheetName: 'Expense Data',
      rowIndex: row.rowIndex,
      date: normalizeDateISO(row.Date) || normalizeDateISO(row.Timestamp),
      type: 'Expense',
      category: String(row.Category || 'General Expense'),
      party: formatPlainTextPhone(row['Recipient No']) || 'Expense Entry',
      recipientNo: formatPlainTextPhone(row['Recipient No']),
      amount: toNumber(row.Amount),
      note: String(row.Note || ''),
      raw: row,
    });
  });

  data.invoices.forEach((row) => {
    const meta = parseInvoiceNote(row.Note);
    items.push({
      id: `inv-${row.rowIndex}`,
      sheetName: 'Invoice Data',
      rowIndex: row.rowIndex,
      date: normalizeDateISO(row.Date) || normalizeDateISO(row.Timestamp),
      type: 'Invoice',
      category: String(row['Course Name'] || 'Course Invoice'),
      party: meta.studentName || meta.studentId || 'Invoice Record',
      recipientNo: formatPlainTextPhone(meta.mobileNumber || ''),
      amount: toNumber(row.Amount),
      note: meta.customNote || String(row.Note || ''),
      invoiceRef: meta.invoiceRef || undefined,
      raw: row,
    });
  });

  return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

/**
 * Groups multi-entry Invoice Data rows by shared Invoice Ref (or row fallback)
 * and calculates paid vs due amounts against Income Data fee collections.
 */
export function buildInvoiceGroups(
  invoices: InvoiceRecord[],
  income: IncomeRecord[],
  students: StudentRecord[]
): InvoiceGroup[] {
  const byId = new Map<string, StudentRecord>();
  const byName = new Map<string, StudentRecord>();
  students.forEach((s) => {
    const sid = String(s['Student ID'] || '').trim().toLowerCase();
    const sname = String(s['Student Name'] || '').trim().toLowerCase();
    if (sid) byId.set(sid, s);
    if (sname) byName.set(sname, s);
  });

  // Sum collected fees keyed by `ref|course` and by `ref`
  const paidByRefCourse = new Map<string, number>();
  const paidByRefUnallocated = new Map<string, number>();
  income.forEach((inc) => {
    if (!isFeeCollectionType(inc.Type)) return;
    const meta = parseInvoiceNote(inc.Note);
    const amt = toNumber(inc.Amount);
    if (!meta.invoiceRef) return;
    const course = String(inc['Received By Item'] || '').trim().toLowerCase();
    if (course) {
      const k = `${meta.invoiceRef.toLowerCase()}|${course}`;
      paidByRefCourse.set(k, (paidByRefCourse.get(k) || 0) + amt);
    } else {
      const rk = meta.invoiceRef.toLowerCase();
      paidByRefUnallocated.set(rk, (paidByRefUnallocated.get(rk) || 0) + amt);
    }
  });

  const groupMap = new Map<string, InvoiceGroup>();

  invoices.forEach((inv) => {
    const meta = parseInvoiceNote(inv.Note);
    const ref = meta.invoiceRef || `INV-ROW-${inv.rowIndex}`;
    const matchedStudent =
      (meta.studentId && byId.get(meta.studentId.toLowerCase())) ||
      (meta.studentName && byName.get(meta.studentName.toLowerCase())) ||
      null;

    if (!groupMap.has(ref)) {
      groupMap.set(ref, {
        invoiceRef: ref,
        date: normalizeDateISO(inv.Date) || normalizeDateISO(inv.Timestamp),
        studentName:
          meta.studentName ||
          (matchedStudent ? String(matchedStudent['Student Name'] || '') : '') ||
          'Unnamed Student',
        studentId:
          meta.studentId ||
          (matchedStudent ? String(matchedStudent['Student ID'] || '') : ''),
        mobileNumber: formatPlainTextPhone(
          meta.mobileNumber ||
            (matchedStudent ? matchedStudent['Mobile Number'] : '')
        ),
        items: [],
        totalBilled: 0,
        totalPaid: 0,
        totalDue: 0,
      });
    }

    const grp = groupMap.get(ref)!;
    const courseName = String(inv['Course Name'] || '').trim();
    const billed = toNumber(inv.Amount);
    const rawPrice = inv['Course Price'];
    const key = `${ref.toLowerCase()}|${courseName.toLowerCase()}`;
    const paidForCourse = paidByRefCourse.get(key) || 0;
    // Consume matched paid once if multiple rows share same course name
    paidByRefCourse.set(key, Math.max(0, paidForCourse - billed));
    const allocatedPaid = Math.min(billed, paidForCourse);

    grp.items.push({
      rowIndex: inv.rowIndex,
      courseName: courseName || 'Course',
      courseDescription: String(inv['Course Description'] || ''),
      coursePrice:
        rawPrice === '' || rawPrice === null || rawPrice === undefined
          ? ''
          : String(rawPrice),
      quantity: Math.max(1, toNumber(inv.Quantity || 1)),
      discount: toNumber(inv.Discount),
      amount: billed,
      paidAmount: allocatedPaid,
      dueAmount: Math.max(0, billed - allocatedPaid),
      note: meta.customNote,
    });
    grp.totalBilled += billed;
  });

  // Add any remaining course-level overpayment or unallocated ref payments
  groupMap.forEach((grp) => {
    const refLower = grp.invoiceRef.toLowerCase();
    let extra = paidByRefUnallocated.get(refLower) || 0;
    // Include any leftover paidByRefCourse amounts for this ref
    paidByRefCourse.forEach((leftover, k) => {
      if (leftover > 0 && k.startsWith(`${refLower}|`)) {
        extra += leftover;
      }
    });

    if (extra > 0) {
      grp.items.forEach((item) => {
        if (extra <= 0 || item.dueAmount <= 0) return;
        const apply = Math.min(item.dueAmount, extra);
        item.paidAmount += apply;
        item.dueAmount -= apply;
        extra -= apply;
      });
    }

    grp.totalPaid = grp.items.reduce((s, i) => s + i.paidAmount, 0);
    grp.totalDue = Math.max(0, grp.totalBilled - grp.totalPaid);
  });

  return Array.from(groupMap.values()).sort((a, b) =>
    (b.date || '').localeCompare(a.date || '')
  );
}

export function buildCalendarCourseEvents(
  students: StudentRecord[],
  courses: Array<{ name: string; description: string }> = []
): CalendarCourseEvent[] {
  const descMap = new Map<string, string>();
  courses.forEach((c) => {
    descMap.set(c.name.toLowerCase(), c.description || '');
  });

  const events: CalendarCourseEvent[] = [];

  students.forEach((s, idx) => {
    const start = normalizeDateISO(s['Course Starting Date']);
    const end = normalizeDateISO(s['Course Ending Date']) || start;
    if (!start) return;

    const courseName = String(s['Course Category'] || 'Course');
    const batchStartTime = normalizeTimeHHMM(s['Batch Start Time']);
    const batchEndTimeRaw = normalizeTimeHHMM(s['Batch End Time']);
    const batchEndTime =
      batchStartTime && !batchEndTimeRaw
        ? addMinutesToHHMM(batchStartTime, 60)
        : batchEndTimeRaw;
    const batchDays = String(s['Batch Days'] || '').trim();

    events.push({
      id: `cal-stu-${s.rowIndex}`,
      studentRowIndex: s.rowIndex,
      studentName: String(s['Student Name'] || 'Unnamed Student'),
      studentId: String(s['Student ID'] || ''),
      mobileNumber:
        formatPlainTextPhone(s['Mobile Number']) || 'No mobile recorded',
      courseName,
      courseDescription: descMap.get(courseName.toLowerCase()) || '',
      startDate: start,
      endDate: end >= start ? end : start,
      status: String(s['Student Status'] || 'Running'),
      note: String(s.Note || ''),
      colorIndex: idx % 5,
      batchStartTime,
      batchEndTime,
      batchDays,
    });
  });

  return events.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8'
) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
