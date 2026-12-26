import React, { useState } from 'react';
import {
  Copy,
  Check,
  Download,
  ExternalLink,
  RefreshCw,
  FileCode2,
  Link2,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { APPS_SCRIPT_CODE, SHEET_ID } from '../data/appsScriptSource';
import { verifyDeletePasswordInGas } from '../services/gasApi';
import { downloadTextFile } from '../utils/format';
import { inputClass, labelClass } from './ui';

const TAB_SCHEMAS = [
  {
    name: 'Login',
    columns: 'Username, Password, Role (Admin / User / Teacher / Student)',
    purpose: 'User accounts and role-based rights verified during sign-in',
  },
  {
    name: 'Income Data',
    columns:
      'Timestamp, Date, Type, Received From, Received By Item, Amount, Recipient No, Note',
    purpose: 'General income and student fee payments',
  },
  {
    name: 'Expense Data',
    columns: 'Timestamp, Date, Type, Category, Amount, Recipient No, Note',
    purpose: 'All expense entries and outgoing payments',
  },
  {
    name: 'Student Info',
    columns:
      "Timestamp, Date, Type, Course Category, Student ID, Student Name, Father's Name, Mother's Name, Address, Mobile Number, Other Contact, Email, NID, Date of Birth, Marital Status, Religion, Gender, Course Starting Date, Course Ending Date, Student Status, Note, Batch Start Time, Batch End Time, Batch Days, Student Photo, Certificate No, Certificate Issue Date, Certificate Grade",
    purpose: 'Student profiles, custom batch schedules, photos, Course Calendar, and certificates',
  },
  {
    name: 'Invoice Data',
    columns:
      'Timestamp, Date, Type, Course Name, Course Description, Course Price, Quantity, Discount, Amount, Note, Student Photo',
    purpose: 'Single and multi-entry course invoices',
  },
  {
    name: 'Settings',
    columns:
      'Income Category (A), Expenses Category (B), Course List (C), Course Description (D), Course Price (E), Course Color (F), Delete Password (G)',
    purpose: 'Categories, course catalog, prices, calendar colors, and G2 delete password',
  },
  {
    name: 'Attendance',
    columns:
      'Timestamp, Date, Course Name, Student ID, Student Name, Status, Note',
    purpose: 'Auto-created by script to persist attendance logs',
  },
  {
    name: 'Teachers',
    columns:
      'Timestamp, Teacher ID, Teacher Name, Phone, Email, Assigned Course, Monthly Salary, Joining Date, Status, Note, Teacher Photo, Starting Date, Ending Date, Batch Start Time, Batch End Time, Batch Days, Room / Lab',
    purpose: 'Teacher profiles, photos, batch timing calendar, and monthly salary base',
  },
  {
    name: 'Teacher Payroll',
    columns:
      'Timestamp, Date, Month, Teacher ID, Teacher Name, Base Salary, Bonus, Deduction, Net Paid, Payment Method, Status, Note',
    purpose: 'Monthly salary payments and slips',
  },
  {
    name: 'CRM Customers',
    columns:
      'Timestamp, Date, Customer ID, Customer Name, Customer Type, Mobile, Email, Company, Address, Source, Stage, Follow-Up Date, Estimated Value, Note, Customer Photo',
    purpose: 'Lead tracking, customer photos, and customer management',
  },
  {
    name: 'Vendors',
    columns:
      'Timestamp, Vendor ID, Vendor Name, Category, Contact Person, Mobile, Email, Address, Status, Note',
    purpose: 'Supplier directory and contact info',
  },
  {
    name: 'Vendor Bills',
    columns:
      'Timestamp, Date, Bill No, Vendor ID, Vendor Name, Description, Amount, Paid Amount, Due Amount, Payment Method, Status, Note',
    purpose: 'Vendor billing and due tracking',
  },
  {
    name: 'Govtreg',
    columns:
      "Timestamp, Reg Date, Roll No, Registration No, Session, Batch, Student Name, Father's Name, Mother's Name, Date of Birth, Gender, Mobile Number, NID / Birth Reg, Address, Course Name, Written Marks, Practical Marks, Viva Marks, Total Marks, Result / Grade, Certificate No, Status, Student Photo, Note",
    purpose: 'Govt MS Office registration, exam marks, grades, certificates, and printable reports',
  },
  {
    name: 'Notices',
    columns: 'Timestamp, Date, Title, Message, Audience, Priority, Status, Posted By',
    purpose: 'Front-dashboard notices shown to students in the Student Portal',
  },
  {
    name: 'Quizzes',
    columns: 'Timestamp, Quiz ID, Title, Course, Duration Min, Pass Score, Status, Questions JSON, Created By',
    purpose: 'Course quizzes taken by students in the Student Portal',
  },
  {
    name: 'Quiz Results',
    columns: 'Timestamp, Date, Quiz ID, Quiz Title, Student ID, Student Name, Mobile Number, Course, Score, Total, Percentage, Grade, Status, Answers JSON',
    purpose: 'Server-graded student quiz attempts (MCQ & short answer)',
  },
  {
    name: 'Classroom Notes',
    columns: 'Timestamp, Note ID, Date, Course, Topic, Title, Content, Attachment Label, Attachment URL, Posted By, Pinned, Status',
    purpose: 'Google Classroom–style notes and materials shown inside the Student Portal',
  },
  {
    name: 'Messages',
    columns: 'Timestamp, Message ID, Student Row, Student ID, Student Name, Mobile Number, Sender Role, Sender Name, Message, Read Status',
    purpose: 'Direct student-to-institute chat threads inside Student Portal and Admin Portal',
  },
];

export function SetupGuideView({
  webAppUrl,
  sessionToken = '',
  isAuthenticated,
  onOpenConnection,
  onRunSetupSheets,
  onNotify,
}: {
  webAppUrl: string;
  sessionToken?: string;
  isAuthenticated: boolean;
  onOpenConnection: () => void;
  onRunSetupSheets?: () => Promise<void>;
  onNotify: (kind: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [runningSetup, setRunningSetup] = useState(false);
  const [unlocked, setUnlocked] = useState<boolean>(() => !webAppUrl);
  const [lockPassword, setLockPassword] = useState('');
  const [showLockPassword, setShowLockPassword] = useState(false);
  const [verifyingLock, setVerifyingLock] = useState(false);
  const [lockError, setLockError] = useState('');

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = lockPassword.trim();
    if (!cleaned) {
      setLockError('Please enter your Delete Password.');
      return;
    }
    setLockError('');
    setVerifyingLock(true);
    try {
      await verifyDeletePasswordInGas(webAppUrl, sessionToken, cleaned);
      setUnlocked(true);
      setLockPassword('');
      onNotify('success', 'Apps Script Guide unlocked.');
    } catch (err) {
      setLockError(
        err instanceof Error
          ? err.message
          : 'Incorrect delete password. Please try again.'
      );
    } finally {
      setVerifyingLock(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopied(true);
      onNotify('success', 'Code.gs copied to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('error', 'Clipboard blocked. Use the Download Code.gs button instead.');
    }
  }

  async function handleRunSetup() {
    if (!onRunSetupSheets) return;
    setRunningSetup(true);
    try {
      await onRunSetupSheets();
      onNotify('success', 'All required Google Sheet tabs and headers verified.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Could not verify sheet tabs.'
      );
    } finally {
      setRunningSetup(false);
    }
  }

  if (webAppUrl && !unlocked) {
    return (
      <div className="max-w-md mx-auto py-12 px-2">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Apps Script Guide Locked
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              For security, enter the <strong>Delete Password</strong> (from Settings tab cell <strong>G2</strong>) to view the Apps Script guide, Sheet URL, <span className="font-mono">Code.gs</span>, and final download files.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <label htmlFor="setup-guide-pw" className={labelClass}>
                Delete Password
              </label>
              <div className="relative">
                <input
                  id="setup-guide-pw"
                  type={showLockPassword ? 'text' : 'password'}
                  value={lockPassword}
                  onChange={(e) => {
                    setLockPassword(e.target.value);
                    setLockError('');
                  }}
                  placeholder="Enter delete password"
                  className={`${inputClass} pr-10`}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowLockPassword((v) => !v)}
                  aria-label={showLockPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showLockPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {lockError && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 leading-relaxed">
                {lockError}
              </div>
            )}

            <button
              type="submit"
              disabled={verifyingLock}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold disabled:opacity-60 transition-colors"
            >
              {verifyingLock ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Unlock className="w-4 h-4" />
              )}
              {verifyingLock ? 'Verifying…' : 'Unlock Apps Script Guide'}
            </button>
          </form>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
            <span>Protected by your Google Sheet Delete Password</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Google Apps Script &amp; Deployment Guide
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sheet ID:{' '}
            <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
              {SHEET_ID}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenConnection}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Link2 className="w-3.5 h-3.5" />
            {webAppUrl ? 'Update Web App URL' : 'Connect Web App URL'}
          </button>

          <a
            href="/standalone-tracker.html"
            download="hisabdesk-standalone.html"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download Single HTML
          </a>

          {isAuthenticated && onRunSetupSheets && (
            <button
              type="button"
              onClick={handleRunSetup}
              disabled={runningSetup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-teal-700 hover:bg-teal-800 text-white disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${runningSetup ? 'animate-spin' : ''}`}
              />
              Verify Sheet Tabs
            </button>
          )}

          {webAppUrl && (
            <button
              type="button"
              onClick={() => {
                setUnlocked(false);
                setLockPassword('');
                setLockError('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock
            </button>
          )}
        </div>
      </div>

      {/* Deployment steps */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Deployment steps
        </h3>
        <ol className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
          <li>
            <p className="font-mono text-xs text-teal-700 dark:text-teal-400">01</p>
            <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              Open Apps Script
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              In your Google Sheet, go to Extensions &rarr; Apps Script and paste the code below into <span className="font-mono">Code.gs</span>.
            </p>
          </li>
          <li>
            <p className="font-mono text-xs text-teal-700 dark:text-teal-400">02</p>
            <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              Create missing tabs
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Select <span className="font-mono">setupSheets</span> and click Run once to ensure headers exist without overwriting data.
            </p>
          </li>
          <li>
            <p className="font-mono text-xs text-teal-700 dark:text-teal-400">03</p>
            <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              Deploy as Web App
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Deploy &rarr; New deployment &rarr; Web app. Set Execute as: <strong>Me</strong> and Who has access: <strong>Anyone</strong>.
            </p>
          </li>
          <li>
            <p className="font-mono text-xs text-teal-700 dark:text-teal-400">04</p>
            <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              Connect URL &amp; Sign in
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Copy the <span className="font-mono">/exec</span> URL into the connection popup, then sign in with your Login tab credentials.
            </p>
          </li>
        </ol>
      </section>

      {/* Sheet schemas */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Expected Google Sheet tabs &amp; columns
          </h3>
          <a
            href={`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
          >
            Open Sheet
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-6 font-medium whitespace-nowrap">Tab Name</th>
                <th className="py-2.5 px-6 font-medium">Columns</th>
                <th className="py-2.5 px-6 font-medium whitespace-nowrap">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {TAB_SCHEMAS.map((tab) => (
                <tr key={tab.name} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-6 font-mono text-xs font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {tab.name}
                  </td>
                  <td className="py-3 px-6 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {tab.columns}
                  </td>
                  <td className="py-3 px-6 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {tab.purpose}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Code.gs Viewer */}
      <section className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-300 font-mono">
            <FileCode2 className="w-4 h-4 text-teal-400" />
            <span>Code.gs</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Code.gs
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile('Code.gs', APPS_SCRIPT_CODE)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-teal-700 hover:bg-teal-600 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Code.gs
            </button>
            <a
              href="/computer-training-land-final.zip"
              download="computer-training-land-final.zip"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2186F5] hover:bg-blue-600 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Final HTML/JS (.zip)
            </a>
          </div>
        </div>
        <pre className="p-5 overflow-x-auto max-h-[520px] text-xs leading-relaxed font-mono text-slate-200">
          <code>{APPS_SCRIPT_CODE}</code>
        </pre>
      </section>
    </div>
  );
}
