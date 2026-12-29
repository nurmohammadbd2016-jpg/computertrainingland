import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Download, FileSpreadsheet, Printer, Search } from 'lucide-react';
import type { InvoiceGroup, UnifiedTransaction, WorkspaceData } from '../types';
import {
  csvEscape,
  downloadTextFile,
  formatBDT,
  formatDateRangeLabel,
  formatMonthLabel,
  formatReadableDate,
  formatShortBDT,
  getMonthKey,
  isDateInRange,
  normalizeDateISO,
  toNumber,
} from '../utils/format';
import { BRAND_LOGO_URL } from '../utils/image';
import { exportRowsToXlsx } from '../utils/xlsx';
import { DateRangeFilter } from './DateRangeFilter';
import { EmptyState, inputClass } from './ui';

type ReportId =
  | 'fees'
  | 'student-payments'
  | 'student'
  | 'income-expense'
  | 'admission'
  | 'course'
  | 'due'
  | 'profit-loss'
  | 'attendance'
  | 'certificate'
  | 'certificate-taken'
  | 'govt-report'
  | 'contact-list'
  | 'monthly-admission';

const REPORT_TABS: Array<{ id: ReportId; label: string }> = [
  { id: 'income-expense', label: 'Income & Expense' },
  { id: 'student-payments', label: 'Student Payment History' },
  { id: 'fees', label: 'Fees Collection' },
  { id: 'student', label: 'Student Report' },
  { id: 'admission', label: 'Admission Report' },
  { id: 'course', label: 'Course Report' },
  { id: 'due', label: 'Due Report' },
  { id: 'profit-loss', label: 'Profit/Loss' },
  { id: 'attendance', label: 'Attendance Report' },
  { id: 'certificate', label: 'Certificate Report' },
  { id: 'certificate-taken', label: 'Certificate Taken Register' },
  { id: 'govt-report', label: 'Govt MS Office Report' },
  { id: 'contact-list', label: 'Name & Mobile List' },
  { id: 'monthly-admission', label: 'Monthly Admissions' },
];

export function ReportsView({
  data,
  transactions,
  invoiceGroups,
}: {
  data: WorkspaceData;
  transactions: UnifiedTransaction[];
  invoiceGroups: InvoiceGroup[];
}) {
  const [report, setReport] = useState<ReportId>('income-expense');
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedStudentKey, setSelectedStudentKey] = useState('');

  const inPeriod = (dateVal: unknown) => {
    if (fromDate || toDate) {
      return isDateInRange(dateVal, fromDate, toDate);
    }
    if (monthFilter !== 'ALL') {
      return getMonthKey(String(dateVal || '')) === monthFilter;
    }
    return true;
  };

  const allMonths = useMemo(() => {
    const s = new Set<string>();
    transactions.forEach((tx) => {
      const m = getMonthKey(tx.date);
      if (m) s.add(m);
    });
    data.students.forEach((st) => {
      const m = getMonthKey(st.Date);
      if (m) s.add(m);
    });
    data.attendance.forEach((a) => {
      const m = getMonthKey(a.Date);
      if (m) s.add(m);
    });
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [transactions, data.students, data.attendance]);

  const q = search.trim().toLowerCase();

  // 1. Month-wise Income / Expense / Profit & Loss
  const monthlyFinance = useMemo(() => {
    const map = new Map<
      string,
      {
        month: string;
        label: string;
        income: number;
        fees: number;
        expense: number;
        invoiced: number;
        net: number;
        margin: number;
        count: number;
      }
    >();
    transactions.forEach((tx) => {
      const m = getMonthKey(tx.date);
      if (!m || !inPeriod(tx.date)) return;
      if (!map.has(m)) {
        map.set(m, {
          month: m,
          label: formatMonthLabel(m),
          income: 0,
          fees: 0,
          expense: 0,
          invoiced: 0,
          net: 0,
          margin: 0,
          count: 0,
        });
      }
      const r = map.get(m)!;
      r.count += 1;
      if (tx.type === 'Income') r.income += tx.amount;
      if (tx.type === 'Receive Payment Students Fee Collection') {
        r.income += tx.amount;
        r.fees += tx.amount;
      }
      if (tx.type === 'Expense') r.expense += tx.amount;
      if (tx.type === 'Invoice') r.invoiced += tx.amount;
      r.net = r.income - r.expense;
      r.margin = r.income > 0 ? Math.round((r.net / r.income) * 100) : 0;
    });
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [transactions, monthFilter, fromDate, toDate]);

  // 2. Fees Collection rows
  const feeRows = useMemo(() => {
    return transactions.filter((tx) => {
      if (tx.type !== 'Receive Payment Students Fee Collection') return false;
      if (!inPeriod(tx.date)) return false;
      if (!q) return true;
      return (
        tx.party.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.recipientNo.toLowerCase().includes(q) ||
        (tx.invoiceRef || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, monthFilter, fromDate, toDate, q]);

  // 3. Students / Admissions / Contact List
  const studentRows = useMemo(() => {
    return data.students.filter((st) => {
      if (!inPeriod(st.Date)) return false;
      if (!q) return true;
      return (
        String(st['Student Name'] || '').toLowerCase().includes(q) ||
        String(st['Student ID'] || '').toLowerCase().includes(q) ||
        String(st['Mobile Number'] || '').toLowerCase().includes(q) ||
        String(st['Course Category'] || '').toLowerCase().includes(q)
      );
    });
  }, [data.students, monthFilter, fromDate, toDate, q]);

  // 4. Monthly Student Admissions
  const monthlyAdmissions = useMemo(() => {
    const map = new Map<string, { month: string; label: string; count: number; courses: Set<string> }>();
    data.students.forEach((st) => {
      const m = getMonthKey(st.Date);
      if (!m || !inPeriod(st.Date)) return;
      if (!map.has(m)) {
        map.set(m, { month: m, label: formatMonthLabel(m), count: 0, courses: new Set() });
      }
      const b = map.get(m)!;
      b.count += 1;
      if (st['Course Category']) b.courses.add(String(st['Course Category']));
    });
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [data.students, monthFilter, fromDate, toDate]);

  // 5. Course Report
  const courseRows = useMemo(() => {
    const names = new Set<string>();
    data.settings.courses.forEach((c) => names.add(c.name));
    data.students.forEach((s) => s['Course Category'] && names.add(String(s['Course Category'])));
    data.invoices.forEach((i) => i['Course Name'] && names.add(String(i['Course Name'])));

    return Array.from(names)
      .filter((name) => !q || name.toLowerCase().includes(q))
      .map((name) => {
        const lower = name.toLowerCase();
        const setting = data.settings.courses.find((c) => c.name.toLowerCase() === lower);
        const enrolled = data.students.filter(
          (s) => String(s['Course Category'] || '').toLowerCase() === lower
        ).length;
        const billed = data.invoices
          .filter((i) => String(i['Course Name'] || '').toLowerCase() === lower)
          .reduce((acc, i) => acc + toNumber(i.Amount), 0);
        const collected = transactions
          .filter(
            (t) =>
              t.type === 'Receive Payment Students Fee Collection' &&
              t.category.toLowerCase() === lower
          )
          .reduce((acc, t) => acc + t.amount, 0);
        return {
          name,
          description: setting?.description || '',
          price: setting?.price || '',
          enrolled,
          billed,
          collected,
          due: Math.max(0, billed - collected),
        };
      })
      .sort((a, b) => b.billed - a.billed || b.enrolled - a.enrolled);
  }, [data.settings.courses, data.students, data.invoices, transactions, q]);

  // 6. Due Report (from InvoiceGroups)
  const dueRows = useMemo(() => {
    return invoiceGroups.filter((g) => {
      if (!inPeriod(g.date)) return false;
      if (!q) return true;
      return (
        g.invoiceRef.toLowerCase().includes(q) ||
        g.studentName.toLowerCase().includes(q) ||
        g.mobileNumber.toLowerCase().includes(q) ||
        g.items.some((i) => i.courseName.toLowerCase().includes(q))
      );
    });
  }, [invoiceGroups, monthFilter, fromDate, toDate, q]);

  // 7. Attendance Report (per student summary)
  const attendanceRows = useMemo(() => {
    const map = new Map<
      string,
      { key: string; id: string; name: string; course: string; present: number; absent: number; late: number; total: number }
    >();
    data.attendance.forEach((a) => {
      if (!inPeriod(a.Date)) return;
      const key = String(a['Student ID'] || a['Student Name'] || '').trim();
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, {
          key,
          id: String(a['Student ID'] || ''),
          name: String(a['Student Name'] || key),
          course: String(a['Course Name'] || ''),
          present: 0,
          absent: 0,
          late: 0,
          total: 0,
        });
      }
      const b = map.get(key)!;
      b.total += 1;
      const st = String(a.Status || '').toLowerCase();
      if (st === 'present') b.present += 1;
      else if (st === 'absent') b.absent += 1;
      else b.late += 1;
    });
    return Array.from(map.values()).filter(
      (r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.course.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
    );
  }, [data.attendance, monthFilter, fromDate, toDate, q]);

  // 8. Certificate Report (reads schedule & status from Student Info + dues from invoices)
  const certificateRows = useMemo(() => {
    const dueById = new Map<string, number>();
    const dueByName = new Map<string, number>();
    invoiceGroups.forEach((g) => {
      if (g.studentId) {
        const k = g.studentId.toLowerCase();
        dueById.set(k, (dueById.get(k) || 0) + g.totalDue);
      }
      if (g.studentName) {
        const k = g.studentName.toLowerCase();
        dueByName.set(k, (dueByName.get(k) || 0) + g.totalDue);
      }
    });
    return data.students
      .map((st) => {
        const sid = String(st['Student ID'] || '').trim();
        const sname = String(st['Student Name'] || 'Unnamed Student').trim();
        const status = String(st['Student Status'] || 'Running');
        const due =
          (sid && dueById.has(sid.toLowerCase()) ? dueById.get(sid.toLowerCase()) : undefined) ??
          dueByName.get(sname.toLowerCase()) ??
          0;
        const end = normalizeDateISO(st['Course Ending Date']);
        const eligible = status.toLowerCase() === 'completed' && due <= 0;
        return {
          rowIndex: st.rowIndex,
          ref: sid || `ROW-${st.rowIndex}`,
          studentName: sname,
          studentId: sid,
          mobile: String(st['Mobile Number'] || ''),
          courseName: String(st['Course Category'] || ''),
          startDate: normalizeDateISO(st['Course Starting Date']),
          endDate: end,
          status,
          due,
          eligible,
        };
      })
      .filter((r) => {
        if (!inPeriod(r.endDate)) return false;
        if (!q) return true;
        return (
          r.studentName.toLowerCase().includes(q) ||
          r.courseName.toLowerCase().includes(q) ||
          r.mobile.toLowerCase().includes(q)
        );
      });
  }, [data.students, invoiceGroups, monthFilter, fromDate, toDate, q]);

  // 8b. Certificate Taken Register rows
  const certificateTakenRows = useMemo(() => {
    return data.students
      .map((st) => {
        const flag = String(st['Certificate Taken'] || '').trim().toLowerCase();
        const taken = flag === 'yes' || flag === 'true' || flag === '1' || flag === 'taken';
        const typeRaw = String(st.Type || '').trim().toUpperCase();
        const studentType = typeRaw === 'GOVT' || typeRaw === 'GOVERNMENT' ? 'GOVT' : 'NON-GOVT';
        return {
          rowIndex: st.rowIndex,
          studentId: String(st['Student ID'] || ''),
          studentName: String(st['Student Name'] || ''),
          type: studentType,
          course: String(st['Course Category'] || ''),
          mobile: String(st['Mobile Number'] || ''),
          certNo: String(st['Certificate No'] || ''),
          taken,
          takenDate: normalizeDateISO(st['Certificate Taken Date']),
          receiver: String(st['Certificate Receiver'] || ''),
          note: String(st['Certificate Handover Note'] || ''),
        };
      })
      .filter((r) => {
        if (r.taken && r.takenDate && !inPeriod(r.takenDate)) return false;
        if (!q) return true;
        return (
          r.studentName.toLowerCase().includes(q) ||
          r.studentId.toLowerCase().includes(q) ||
          r.mobile.toLowerCase().includes(q) ||
          r.certNo.toLowerCase().includes(q) ||
          r.receiver.toLowerCase().includes(q)
        );
      });
  }, [data.students, monthFilter, fromDate, toDate, q]);

  // 8c. Govt MS Office Report rows
  const govtReportRows = useMemo(() => {
    return (data.govtreg || []).filter((g) => {
      if (!inPeriod(g['Reg Date'])) return false;
      if (!q) return true;
      return (
        String(g['Student Name'] || '').toLowerCase().includes(q) ||
        String(g['Roll No'] || '').toLowerCase().includes(q) ||
        String(g['Registration No'] || '').toLowerCase().includes(q) ||
        String(g.Session || '').toLowerCase().includes(q) ||
        String(g['Mobile Number'] || '').toLowerCase().includes(q)
      );
    });
  }, [data.govtreg, monthFilter, fromDate, toDate, q]);

  // 9. Student Payment History (unified billed + received by student)
  const studentPaymentDirectory = useMemo(() => {
    type Entry = {
      id: string;
      date: string;
      type: 'Invoice' | 'Payment';
      invoiceRef: string;
      course: string;
      amount: number;
      note: string;
    };
    type Bucket = {
      key: string;
      name: string;
      studentId: string;
      mobile: string;
      totalBilled: number;
      totalPaid: number;
      entries: Entry[];
    };

    const map = new Map<string, Bucket>();
    const studentByName = new Map<string, { id: string; mobile: string }>();
    data.students.forEach((s) => {
      const nm = String(s['Student Name'] || '').trim().toLowerCase();
      if (nm) {
        studentByName.set(nm, {
          id: String(s['Student ID'] || '').trim(),
          mobile: String(s['Mobile Number'] || '').trim(),
        });
      }
    });

    const getBucket = (rawName: string, rawMobile: string, rawId = '') => {
      const name = rawName.trim() || 'Unknown Student';
      const lower = name.toLowerCase();
      const matched = studentByName.get(lower);
      const key = (rawId || matched?.id || lower).toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          key,
          name,
          studentId: rawId || matched?.id || '',
          mobile: rawMobile || matched?.mobile || '',
          totalBilled: 0,
          totalPaid: 0,
          entries: [],
        });
      }
      const b = map.get(key)!;
      if (!b.mobile && (rawMobile || matched?.mobile)) b.mobile = rawMobile || matched?.mobile || '';
      if (!b.studentId && (rawId || matched?.id)) b.studentId = rawId || matched?.id || '';
      return b;
    };

    invoiceGroups.forEach((g) => {
      const b = getBucket(g.studentName, g.mobileNumber, g.studentId);
      g.items.forEach((item) => {
        if (!inPeriod(g.date)) return;
        b.totalBilled += item.amount;
        b.entries.push({
          id: `inv-${item.rowIndex}`,
          date: g.date,
          type: 'Invoice',
          invoiceRef: g.invoiceRef,
          course: item.courseName,
          amount: item.amount,
          note: item.note,
        });
      });
    });

    transactions.forEach((tx) => {
      if (tx.type !== 'Receive Payment Students Fee Collection') return;
      if (!inPeriod(tx.date)) return;
      const b = getBucket(tx.party, tx.recipientNo);
      b.totalPaid += tx.amount;
      b.entries.push({
        id: tx.id,
        date: tx.date,
        type: 'Payment',
        invoiceRef: tx.invoiceRef || '',
        course: tx.category,
        amount: tx.amount,
        note: tx.note,
      });
    });

    return Array.from(map.values())
      .map((b) => ({
        ...b,
        due: Math.max(0, b.totalBilled - b.totalPaid),
        entries: b.entries.sort((a, c) => c.date.localeCompare(a.date)),
      }))
      .filter((b) => {
        if (!q) return true;
        return (
          b.name.toLowerCase().includes(q) ||
          b.studentId.toLowerCase().includes(q) ||
          b.mobile.toLowerCase().includes(q) ||
          b.entries.some(
            (e) =>
              e.invoiceRef.toLowerCase().includes(q) ||
              e.course.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data.students, invoiceGroups, transactions, monthFilter, fromDate, toDate, q]);

  const activePaymentStudent =
    studentPaymentDirectory.find((b) => b.key === selectedStudentKey) || null;

  function exportCurrentCsv() {
    let headers: string[] = [];
    let rows: Array<Array<unknown>> = [];

    switch (report) {
      case 'student-payments':
        headers = ['Student ID', 'Student Name', 'Mobile', 'Date', 'Type', 'Invoice Ref', 'Course', 'Amount (BDT)', 'Note'];
        rows = (activePaymentStudent ? [activePaymentStudent] : studentPaymentDirectory).flatMap((b) =>
          b.entries.map((e) => [
            b.studentId,
            b.name,
            b.mobile,
            e.date,
            e.type,
            e.invoiceRef,
            e.course,
            e.amount,
            e.note,
          ])
        );
        break;
      case 'fees':
        headers = ['Date', 'Invoice Ref', 'Student', 'Mobile', 'Course', 'Amount (BDT)', 'Note'];
        rows = feeRows.map((t) => [t.date, t.invoiceRef || '', t.party, t.recipientNo, t.category, t.amount, t.note]);
        break;
      case 'student':
        headers = ['Date', 'Student ID', 'Student Name', "Father's Name", 'Course', 'Mobile', 'Email', 'Address', 'NID'];
        rows = studentRows.map((s) => [s.Date, s['Student ID'], s['Student Name'], s["Father's Name"], s['Course Category'], s['Mobile Number'], s.Email, s.Address, s.NID]);
        break;
      case 'admission':
        headers = ['Admission Date', 'Student ID', 'Student Name', 'Course', 'Mobile', 'Gender', 'Note'];
        rows = studentRows.map((s) => [s.Date, s['Student ID'], s['Student Name'], s['Course Category'], s['Mobile Number'], s.Gender, s.Note]);
        break;
      case 'contact-list':
        headers = ['Student ID', 'Student Name', 'Course', 'Mobile Number', 'Other Contact', 'Email'];
        rows = studentRows.map((s) => [s['Student ID'], s['Student Name'], s['Course Category'], s['Mobile Number'], s['Other Contact'], s.Email]);
        break;
      case 'monthly-admission':
        headers = ['Month', 'New Admissions', 'Courses'];
        rows = monthlyAdmissions.map((m) => [m.label, m.count, Array.from(m.courses).join('; ')]);
        break;
      case 'course':
        headers = ['Course Name', 'Description', 'Default Price', 'Enrolled Students', 'Total Billed', 'Collected', 'Due'];
        rows = courseRows.map((c) => [c.name, c.description, c.price, c.enrolled, c.billed, c.collected, c.due]);
        break;
      case 'due':
        headers = ['Invoice Ref', 'Date', 'Student', 'Mobile', 'Courses', 'Billed', 'Paid', 'Due'];
        rows = dueRows.map((g) => [g.invoiceRef, g.date, g.studentName, g.mobileNumber, g.items.map((i) => i.courseName).join('; '), g.totalBilled, g.totalPaid, g.totalDue]);
        break;
      case 'attendance':
        headers = ['Student ID', 'Student Name', 'Course', 'Present', 'Late', 'Absent', 'Total Classes', 'Rate %'];
        rows = attendanceRows.map((a) => [a.id, a.name, a.course, a.present, a.late, a.absent, a.total, a.total ? Math.round(((a.present + a.late) / a.total) * 100) : 0]);
        break;
      case 'certificate':
        headers = ['Invoice Ref', 'Student Name', 'Course', 'Start Date', 'End Date', 'Status', 'Due (BDT)', 'Eligible'];
        rows = certificateRows.map((c) => [c.ref, c.studentName, c.courseName, c.startDate, c.endDate, c.status, c.due, c.eligible ? 'Yes' : 'No']);
        break;
      case 'certificate-taken':
        headers = ['Student ID', 'Student Name', 'Type', 'Course', 'Mobile', 'Certificate No', 'Status', 'Taken Date', 'Receiver', 'Note'];
        rows = certificateTakenRows.map((r) => [r.studentId, r.studentName, r.type, r.course, r.mobile, r.certNo, r.taken ? 'Taken' : 'Pending', r.takenDate, r.receiver, r.note]);
        break;
      case 'govt-report':
        headers = ['SSC Roll', 'SSC Reg No', 'Course Reg No', 'Institute', 'Student Name', "Father's Name", 'Session', 'Batch', 'Mobile', 'Course', 'Result', 'Grade Point', 'Certificate No', 'Status', 'Note', 'Certificate Taken', 'Taken Date'];
        rows = govtReportRows.map((g) => [g['Roll No'], g['Registration No'], g['Course Registration No'] || '', g['Registration Institute Name'] || '', g['Student Name'], g["Father's Name"], g.Session, g.Batch, g['Mobile Number'], g['Course Name'], g['Result / Grade'], g['Grade Point'] || '', g['Certificate No'], g.Status, g.Note || '', g['Certificate Taken'] || 'No', g['Certificate Taken Date'] || '']);
        break;
      case 'profit-loss':
      case 'income-expense':
      default:
        headers = ['Month', 'Entries', 'Total Income', 'Student Fees', 'Total Expense', 'Invoiced', 'Net Profit/Loss', 'Margin %'];
        rows = monthlyFinance.map((r) => [r.label, r.count, r.income, r.fees, r.expense, r.invoiced, r.net, r.margin]);
        break;
    }

    const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
    downloadTextFile(`hisabdesk-${report}-report.csv`, csv, 'text/csv;charset=utf-8');
  }

  function exportCurrentXlsx() {
    if (report === 'certificate-taken') {
      exportRowsToXlsx(
        'ctl-certificate-taken-register.xlsx',
        'Certificate Taken',
        certificateTakenRows.map((r, i) => ({
          '#': i + 1,
          'Student ID': r.studentId,
          'Student Name': r.studentName,
          Type: r.type,
          Course: r.course,
          Mobile: r.mobile,
          'Certificate No': r.certNo,
          Status: r.taken ? 'Taken' : 'Pending',
          'Taken Date': r.takenDate,
          Receiver: r.receiver,
          'Handover Note': r.note,
        }))
      );
      return;
    }
    if (report === 'govt-report') {
      exportRowsToXlsx(
        'CTL-Govt-MS-Office-Report.xlsx',
        'Govt MS Office',
        govtReportRows.map((g, i) => ({
          '#': i + 1,
          'SSC Roll': g['Roll No'] || '',
          'SSC Reg No': g['Registration No'] || '',
          'Course Reg No': g['Course Registration No'] || '',
          'Registration Institute Name': g['Registration Institute Name'] || '',
          'Student Name': g['Student Name'] || '',
          "Father's Name": g["Father's Name"] || '',
          Session: g.Session || '',
          Batch: g.Batch || '',
          Mobile: g['Mobile Number'] || '',
          Course: g['Course Name'] || '',
          Result: g['Result / Grade'] || '',
          'Grade Point': g['Grade Point'] || '',
          'Certificate No': g['Certificate No'] || '',
          Status: g.Status || '',
          Note: g.Note || '',
          'Certificate Taken': g['Certificate Taken'] || 'No',
          'Taken Date': g['Certificate Taken Date'] || '',
        }))
      );
      return;
    }
    if (report === 'certificate') {
      exportRowsToXlsx(
        'ctl-certificate-report.xlsx',
        'Certificates',
        certificateRows.map((c) => ({
          Ref: c.ref,
          'Student Name': c.studentName,
          Course: c.courseName,
          'Start Date': c.startDate,
          'End Date': c.endDate,
          Status: c.status,
          'Due (BDT)': c.due,
          Eligible: c.eligible ? 'Yes' : 'No',
        }))
      );
    }
  }

  const currentLabel = REPORT_TABS.find((t) => t.id === report)?.label || 'Report';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Reports Center
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            14 live reports generated directly from your Google Sheet in BDT (৳).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          {(report === 'govt-report' || report === 'certificate-taken' || report === 'certificate') && (
            <button
              type="button"
              onClick={exportCurrentXlsx}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export XLSX
            </button>
          )}
          <button
            type="button"
            onClick={exportCurrentCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-teal-700 hover:bg-teal-800 text-white whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-200/70 dark:bg-slate-900 rounded-xl no-print">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setReport(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              report === t.id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter current report…"
              className={`${inputClass} pl-8 py-1.5 text-xs`}
            />
          </div>
          <select
            aria-label="Filter report by month"
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value);
              if (e.target.value !== 'ALL') {
                setFromDate('');
                setToDate('');
              }
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Months</option>
            {allMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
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

      {/* Print Heading */}
      <div className="hidden print:flex items-center justify-between gap-4 pb-3 border-b border-slate-300">
        <div className="flex items-center gap-3">
          <img src={BRAND_LOGO_URL} alt="Computer Training Land" className="w-12 h-12 rounded-lg object-contain border border-slate-200 p-1" />
          <div>
            <h1 className="text-xl font-bold text-slate-900">Computer Training Land — {currentLabel}</h1>
            <p className="text-xs text-slate-600">
              Currency: Bangladeshi Taka (৳) · Date filter:{' '}
              {fromDate || toDate
                ? formatDateRangeLabel(fromDate, toDate)
                : monthFilter === 'ALL'
                ? 'All Months'
                : formatMonthLabel(monthFilter)}
            </p>
          </div>
        </div>
      </div>

      {/* INCOME & EXPENSE / PROFIT & LOSS */}
      {(report === 'income-expense' || report === 'profit-loss') && (
        monthlyFinance.length === 0 ? (
          <EmptyState title="No financial data yet" description="Add income, expense, fee collection, or invoice entries to generate this report." />
        ) : (
          <div className="space-y-6">
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
              <h3 className="text-sm font-semibold mb-4">
                {report === 'profit-loss' ? 'Month-wise Profit & Loss Trend' : 'Cash Flow Trend'}
              </h3>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyFinance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => formatShortBDT(Number(v))} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={62} />
                    <Tooltip
                      formatter={(val, name) => [formatBDT(Number(val ?? 0)), String(name ?? '')]}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#f8fafc', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Area type="monotone" dataKey="income" name="Income" stroke="#0F766E" fill="#0F766E" fillOpacity={0.14} strokeWidth={2} />
                    <Area type="monotone" dataKey="expense" name="Expense" stroke="#DC2626" fill="#DC2626" fillOpacity={0.1} strokeWidth={2} />
                    {report === 'profit-loss' && (
                      <Area type="monotone" dataKey="net" name="Net Profit/Loss" stroke="#0284C7" fill="#0284C7" fillOpacity={0.08} strokeWidth={2} />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                    <th className="py-3 px-6 font-medium">Month</th>
                    <th className="py-3 px-4 font-medium text-right">Income</th>
                    <th className="py-3 px-4 font-medium text-right">Student Fees</th>
                    <th className="py-3 px-4 font-medium text-right">Expense</th>
                    <th className="py-3 px-4 font-medium text-right">Invoiced</th>
                    <th className="py-3 px-4 font-medium text-right">Profit / Loss</th>
                    <th className="py-3 px-6 font-medium text-right">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {monthlyFinance.map((r) => (
                    <tr key={r.month}>
                      <td className="py-3 px-6 font-medium">{r.label}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-700 dark:text-teal-400">{formatBDT(r.income)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(r.fees)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-red-600 dark:text-red-400">{formatBDT(r.expense)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{formatBDT(r.invoiced)}</td>
                      <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${r.net < 0 ? 'text-red-600 dark:text-red-400' : 'text-teal-700 dark:text-teal-400'}`}>{formatBDT(r.net)}</td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums">{r.margin}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        )
      )}

      {/* STUDENT PAYMENT HISTORY */}
      {report === 'student-payments' && (
        <div className="space-y-5">
          {studentPaymentDirectory.length === 0 ? (
            <EmptyState
              title="No matching student payment history"
              description="Try searching by student name, ID, mobile number, course, or invoice reference."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <aside className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden no-print">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Students ({studentPaymentDirectory.length})
                  </h3>
                  {activePaymentStudent && (
                    <button
                      type="button"
                      onClick={() => setSelectedStudentKey('')}
                      className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Show all
                    </button>
                  )}
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
                  {studentPaymentDirectory.map((b) => {
                    const selected = b.key === selectedStudentKey;
                    return (
                      <li key={b.key}>
                        <button
                          type="button"
                          onClick={() => setSelectedStudentKey(b.key)}
                          className={`w-full text-left px-4 py-3 transition-colors ${
                            selected
                              ? 'bg-blue-50 dark:bg-blue-950/40'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {b.name}
                              </p>
                              <p className="text-[11px] font-mono text-slate-400 truncate">
                                {b.studentId || 'No ID'} · {b.mobile || 'No mobile'}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                                b.due > 0
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {b.due > 0 ? `Due ${formatBDT(b.due)}` : 'Paid'}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            <span>Billed: {formatBDT(b.totalBilled)}</span>
                            <span>Paid: {formatBDT(b.totalPaid)}</span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </aside>

              <section className="lg:col-span-8 space-y-4">
                {(activePaymentStudent ? [activePaymentStudent] : studentPaymentDirectory).map((b) => (
                  <div
                    key={b.key}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
                  >
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {b.name}
                        </h3>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          ID: {b.studentId || '—'} · Mobile: {b.mobile || '—'}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                        <div>
                          <span className="text-slate-400 block text-[10px]">Billed</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatBDT(b.totalBilled)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Paid</span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatBDT(b.totalPaid)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Due</span>
                          <span
                            className={`font-semibold ${
                              b.due > 0
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {formatBDT(b.due)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                            <th className="py-2.5 px-5 font-medium">Date</th>
                            <th className="py-2.5 px-4 font-medium">Type</th>
                            <th className="py-2.5 px-4 font-medium">Invoice Ref</th>
                            <th className="py-2.5 px-4 font-medium">Course</th>
                            <th className="py-2.5 px-4 font-medium">Note</th>
                            <th className="py-2.5 px-5 font-medium text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                          {b.entries.map((e) => (
                            <tr key={e.id}>
                              <td className="py-2.5 px-5 font-mono whitespace-nowrap">
                                {formatReadableDate(e.date)}
                              </td>
                              <td className="py-2.5 px-4 font-medium">
                                <span
                                  className={
                                    e.type === 'Payment'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-blue-600 dark:text-blue-400'
                                  }
                                >
                                  {e.type}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 font-mono text-slate-500">
                                {e.invoiceRef || '—'}
                              </td>
                              <td className="py-2.5 px-4">{e.course || '—'}</td>
                              <td className="py-2.5 px-4 text-slate-500 max-w-[180px] truncate">
                                {e.note || '—'}
                              </td>
                              <td
                                className={`py-2.5 px-5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                                  e.type === 'Payment'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {e.type === 'Payment' ? '+' : ''}{formatBDT(e.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </section>
            </div>
          )}
        </div>
      )}

      {/* FEES COLLECTION */}
      {report === 'fees' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {feeRows.length === 0 ? (
            <div className="p-8"><EmptyState title="No fee collections found" description="Record student fee payments to populate this report." /></div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Invoice Ref</th>
                  <th className="py-3 px-4 font-medium">Student</th>
                  <th className="py-3 px-4 font-medium">Mobile</th>
                  <th className="py-3 px-4 font-medium">Course</th>
                  <th className="py-3 px-5 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {feeRows.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-5 font-mono">{formatReadableDate(t.date)}</td>
                    <td className="py-3 px-4 font-mono text-slate-500">{t.invoiceRef || '—'}</td>
                    <td className="py-3 px-4 font-medium">{t.party}</td>
                    <td className="py-3 px-4 font-mono">{t.recipientNo || '—'}</td>
                    <td className="py-3 px-4">{t.category}</td>
                    <td className="py-3 px-5 text-right font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400">{formatBDT(t.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* STUDENT REPORT / ADMISSION REPORT / CONTACT LIST */}
      {(report === 'student' || report === 'admission' || report === 'contact-list') && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {studentRows.length === 0 ? (
            <div className="p-8"><EmptyState title="No student records found" description="Add students in Student Management to view this report." /></div>
          ) : report === 'contact-list' ? (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">#</th>
                  <th className="py-3 px-4 font-medium">Student ID</th>
                  <th className="py-3 px-4 font-medium">Student Name</th>
                  <th className="py-3 px-4 font-medium">Course</th>
                  <th className="py-3 px-4 font-medium">Mobile Number</th>
                  <th className="py-3 px-5 font-medium">Other Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {studentRows.map((s, idx) => (
                  <tr key={s.rowIndex}>
                    <td className="py-3 px-5 font-mono text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-4 font-mono">{s['Student ID'] || '—'}</td>
                    <td className="py-3 px-4 font-semibold">{s['Student Name']}</td>
                    <td className="py-3 px-4">{s['Course Category'] || '—'}</td>
                    <td className="py-3 px-4 font-mono font-medium">{s['Mobile Number'] || '—'}</td>
                    <td className="py-3 px-5 font-mono text-slate-500">{s['Other Contact'] || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Student ID</th>
                  <th className="py-3 px-4 font-medium">Student Name</th>
                  <th className="py-3 px-4 font-medium">Course</th>
                  <th className="py-3 px-4 font-medium">Mobile</th>
                  <th className="py-3 px-5 font-medium">{report === 'admission' ? 'Gender / Note' : 'Guardian & Address'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {studentRows.map((s) => (
                  <tr key={s.rowIndex}>
                    <td className="py-3 px-5 font-mono">{formatReadableDate(s.Date)}</td>
                    <td className="py-3 px-4 font-mono">{s['Student ID'] || '—'}</td>
                    <td className="py-3 px-4 font-semibold">{s['Student Name']}</td>
                    <td className="py-3 px-4">{s['Course Category'] || '—'}</td>
                    <td className="py-3 px-4 font-mono">{s['Mobile Number'] || '—'}</td>
                    <td className="py-3 px-5 text-slate-500">
                      {report === 'admission'
                        ? `${s.Gender || '—'}${s.Note ? ` · ${s.Note}` : ''}`
                        : `${s["Father's Name"] || '—'} · ${s.Address || '—'}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* MONTHLY STUDENT ADMISSION REPORT */}
      {report === 'monthly-admission' && (
        monthlyAdmissions.length === 0 ? (
          <EmptyState title="No admissions recorded" description="Register students to see month-wise admission counts." />
        ) : (
          <div className="space-y-6">
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
              <h3 className="text-sm font-semibold mb-4">Monthly Student Admissions</h3>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyAdmissions}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#f8fafc', fontSize: '12px' }} />
                    <Bar dataKey="count" name="Admissions" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                    <th className="py-3 px-6 font-medium">Month</th>
                    <th className="py-3 px-4 font-medium text-right">Admissions</th>
                    <th className="py-3 px-6 font-medium">Courses Admitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {monthlyAdmissions.map((m) => (
                    <tr key={m.month}>
                      <td className="py-3 px-6 font-medium">{m.label}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{m.count}</td>
                      <td className="py-3 px-6 text-slate-500">{Array.from(m.courses).join(', ') || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        )
      )}

      {/* COURSE REPORT */}
      {report === 'course' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {courseRows.length === 0 ? (
            <div className="p-8"><EmptyState title="No courses found" description="Add courses in Courses & Settings to populate this report." /></div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-6 font-medium">Course Name</th>
                  <th className="py-3 px-4 font-medium text-right">Price (Col E)</th>
                  <th className="py-3 px-4 font-medium text-right">Enrolled</th>
                  <th className="py-3 px-4 font-medium text-right">Billed</th>
                  <th className="py-3 px-4 font-medium text-right">Collected</th>
                  <th className="py-3 px-6 font-medium text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {courseRows.map((c) => (
                  <tr key={c.name}>
                    <td className="py-3 px-6">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</p>
                      {c.description && <p className="text-slate-400">{c.description}</p>}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.price ? formatBDT(c.price) : 'Blank'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.enrolled}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(c.billed)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-700 dark:text-teal-400">{formatBDT(c.collected)}</td>
                    <td className="py-3 px-6 text-right font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-400">{formatBDT(c.due)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* DUE REPORT */}
      {report === 'due' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {dueRows.length === 0 ? (
            <div className="p-8"><EmptyState title="No invoice dues found" description="Create invoices to track billed, paid, and remaining due balances." /></div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">Invoice Ref</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Student &amp; Mobile</th>
                  <th className="py-3 px-4 font-medium">Courses</th>
                  <th className="py-3 px-4 font-medium text-right">Billed</th>
                  <th className="py-3 px-4 font-medium text-right">Paid</th>
                  <th className="py-3 px-5 font-medium text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {dueRows.map((g) => (
                  <tr key={g.invoiceRef}>
                    <td className="py-3 px-5 font-mono">{g.invoiceRef}</td>
                    <td className="py-3 px-4 font-mono">{formatReadableDate(g.date)}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium">{g.studentName}</p>
                      <p className="font-mono text-slate-400">{g.mobileNumber || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {g.items.map((i) => i.courseName).join(', ')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(g.totalBilled)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-700 dark:text-teal-400">{formatBDT(g.totalPaid)}</td>
                    <td className={`py-3 px-5 text-right font-mono font-semibold tabular-nums ${g.totalDue > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-teal-700 dark:text-teal-400'}`}>
                      {g.totalDue > 0 ? formatBDT(g.totalDue) : 'Cleared'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* ATTENDANCE REPORT */}
      {report === 'attendance' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {attendanceRows.length === 0 ? (
            <div className="p-8"><EmptyState title="No attendance records found" description="Record daily attendance in the Attendance section." /></div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">Student</th>
                  <th className="py-3 px-4 font-medium">Course</th>
                  <th className="py-3 px-4 font-medium text-right">Present</th>
                  <th className="py-3 px-4 font-medium text-right">Late</th>
                  <th className="py-3 px-4 font-medium text-right">Absent</th>
                  <th className="py-3 px-4 font-medium text-right">Total</th>
                  <th className="py-3 px-5 font-medium text-right">Attendance %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {attendanceRows.map((a) => {
                  const pct = a.total > 0 ? Math.round(((a.present + a.late) / a.total) * 100) : 0;
                  return (
                    <tr key={a.key}>
                      <td className="py-3 px-5">
                        <p className="font-semibold">{a.name}</p>
                        {a.id && <p className="font-mono text-slate-400">{a.id}</p>}
                      </td>
                      <td className="py-3 px-4">{a.course || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono text-teal-700 dark:text-teal-400">{a.present}</td>
                      <td className="py-3 px-4 text-right font-mono text-amber-700 dark:text-amber-400">{a.late}</td>
                      <td className="py-3 px-4 text-right font-mono text-red-600 dark:text-red-400">{a.absent}</td>
                      <td className="py-3 px-4 text-right font-mono">{a.total}</td>
                      <td className="py-3 px-5 text-right font-mono font-semibold">{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* CERTIFICATE REPORT */}
      {report === 'certificate' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {certificateRows.length === 0 ? (
            <div className="p-8"><EmptyState title="No certificate records found" description="Create course invoices with completion status to check certificate eligibility." /></div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-5 font-medium">Student &amp; Mobile</th>
                  <th className="py-3 px-4 font-medium">Course</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Start – End</th>
                  <th className="py-3 px-4 font-medium">Course Status</th>
                  <th className="py-3 px-4 font-medium text-right">Due</th>
                  <th className="py-3 px-5 font-medium text-right">Certificate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {certificateRows.map((c) => (
                  <tr key={c.rowIndex}>
                    <td className="py-3 px-5">
                      <p className="font-semibold">{c.studentName}</p>
                      <p className="font-mono text-slate-400">{c.mobile || '—'}</p>
                    </td>
                    <td className="py-3 px-4">{c.courseName}</td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      {c.startDate ? formatReadableDate(c.startDate) : '—'} – {c.endDate ? formatReadableDate(c.endDate) : '—'}
                    </td>
                    <td className="py-3 px-4">{c.status}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(c.due)}</td>
                    <td className={`py-3 px-5 text-right font-medium ${c.eligible ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500'}`}>
                      {c.eligible ? 'Eligible' : c.due > 0 ? 'Fee Pending' : 'In Progress'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* CERTIFICATE TAKEN REGISTER REPORT */}
      {report === 'certificate-taken' && (() => {
        const takenCount = certificateTakenRows.filter((r) => r.taken).length;
        const pendingCount = certificateTakenRows.length - takenCount;
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500">Total Students</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{certificateTakenRows.length}</p>
              </div>
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 p-4">
                <p className="text-xs text-emerald-700 dark:text-emerald-400">Certificates Taken</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600">{takenCount}</p>
              </div>
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 p-4">
                <p className="text-xs text-amber-700 dark:text-amber-400">Pending Handover</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-amber-600">{pendingCount}</p>
              </div>
            </div>
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              {certificateTakenRows.length === 0 ? (
                <div className="p-8"><EmptyState title="No certificate register entries" description="Mark certificates as taken inside Students → Taken Register." /></div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                      <th className="py-3 px-4 font-medium">Student &amp; ID</th>
                      <th className="py-3 px-3 font-medium">Type</th>
                      <th className="py-3 px-3 font-medium">Course</th>
                      <th className="py-3 px-3 font-medium">Cert No</th>
                      <th className="py-3 px-3 font-medium">Status</th>
                      <th className="py-3 px-3 font-medium">Taken Date</th>
                      <th className="py-3 px-3 font-medium">Receiver</th>
                      <th className="py-3 px-4 font-medium">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {certificateTakenRows.map((r) => (
                      <tr key={r.rowIndex}>
                        <td className="py-3 px-4">
                          <p className="font-semibold">{r.studentName}</p>
                          <p className="font-mono text-slate-400">{r.studentId || '—'} · {r.mobile || '—'}</p>
                        </td>
                        <td className="py-3 px-3 font-semibold">{r.type}</td>
                        <td className="py-3 px-3">{r.course || '—'}</td>
                        <td className="py-3 px-3 font-mono">{r.certNo || '—'}</td>
                        <td className={`py-3 px-3 font-bold ${r.taken ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {r.taken ? 'Taken' : 'Pending'}
                        </td>
                        <td className="py-3 px-3 font-mono whitespace-nowrap">
                          {r.takenDate ? formatReadableDate(r.takenDate) : '—'}
                        </td>
                        <td className="py-3 px-3">{r.receiver || '—'}</td>
                        <td className="py-3 px-4 text-slate-500">{r.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        );
      })()}

      {/* GOVT MS OFFICE REPORT */}
      {report === 'govt-report' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {govtReportRows.length === 0 ? (
            <div className="p-8"><EmptyState title="No Govt MS Office records found" description="Add registrations in the Govt MS Office section to generate and export this report." /></div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500">
                  <th className="py-3 px-4 font-medium">SSC Roll / Reg</th>
                  <th className="py-3 px-3 font-medium">Student</th>
                  <th className="py-3 px-3 font-medium">Course Reg / Inst.</th>
                  <th className="py-3 px-3 font-medium">Session / Batch</th>
                  <th className="py-3 px-3 font-medium">Result</th>
                  <th className="py-3 px-3 font-medium">Grade Point</th>
                  <th className="py-3 px-3 font-medium">Cert No</th>
                  <th className="py-3 px-4 font-medium">Cert Taken</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {govtReportRows.map((g) => {
                  const taken = String(g['Certificate Taken'] || '').trim().toLowerCase() === 'yes';
                  return (
                    <tr key={g.rowIndex}>
                      <td className="py-3 px-4 font-mono">
                        <p className="font-semibold">{g['Roll No'] || '—'}</p>
                        <p className="text-[11px] text-slate-400">{g['Registration No'] || '—'}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold">{g['Student Name']}</p>
                        <p className="text-[11px] text-slate-400">{g["Father's Name"] || '—'}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-mono">{g['Course Registration No'] || '—'}</p>
                        <p className="text-[11px] text-slate-400">{g['Registration Institute Name'] || ''}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p>{g.Session || '—'}</p>
                        <p className="text-[11px] text-slate-400">{g.Batch || ''}</p>
                      </td>
                      <td className={`py-3 px-3 font-bold ${String(g['Result / Grade'] || '').toUpperCase() === 'F' ? 'text-red-600' : 'text-emerald-600'}`}>
                        {g['Result / Grade'] || g.Status || '—'}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold">{g['Grade Point'] || '—'}</td>
                      <td className="py-3 px-3 font-mono">{g['Certificate No'] || '—'}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${taken ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {taken ? 'Taken' : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
