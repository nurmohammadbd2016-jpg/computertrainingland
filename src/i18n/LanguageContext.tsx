import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'bn';

const LANG_KEY = 'ctl_language';

const TRANSLATIONS: Record<string, { en: string; bn: string }> = {
  // Brand
  brandName: { en: 'Computer Training Land', bn: 'কম্পিউটার ট্রেনিং ল্যান্ড' },
  brandSub: { en: 'Student Managment Full System', bn: 'সম্পূর্ণ স্টুডেন্ট ম্যানেজমেন্ট সিস্টেম' },
  copyright: { en: 'All Rights Reserved By Nur Mohammad', bn: 'সর্বস্বত্ব সংরক্ষিত — নূর মোহাম্মদ' },

  // Nav
  'nav.dashboard': { en: 'Overview', bn: 'ড্যাশবোর্ড' },
  'nav.transactions': { en: 'Transactions', bn: 'লেনদেন' },
  'nav.fees': { en: 'Fee Receipts', bn: 'ফি রসিদ ও বকেয়া' },
  'nav.calendar': { en: 'Course Calendar', bn: 'কোর্স ক্যালেন্ডার' },
  'nav.students': { en: 'Students', bn: 'শিক্ষার্থী' },
  'nav.govtreg': { en: 'Govt MS Office', bn: 'সরকারি এমএস অফিস' },
  'nav.teachers': { en: 'Teachers & Payroll', bn: 'শিক্ষক ও বেতন' },
  'nav.crm': { en: 'CRM Customers', bn: 'সিআরএম কাস্টমার' },
  'nav.vendors': { en: 'Vendors & Billing', bn: 'ভেন্ডর ও বিলিং' },
  'nav.courses': { en: 'Courses & Settings', bn: 'কোর্স ও সেটিংস' },
  'nav.attendance': { en: 'Attendance', bn: 'উপস্থিতি' },
  'nav.reports': { en: 'Reports', bn: 'রিপোর্ট' },
  'nav.setup': { en: 'Apps Script Guide', bn: 'অ্যাপস স্ক্রিপ্ট গাইড' },

  // Header & Common
  sync: { en: 'Sync', bn: 'সিঙ্ক' },
  addEntry: { en: 'Add Entry', bn: 'নতুন এন্ট্রি' },
  addExpense: { en: 'Add Expense', bn: 'খরচ যোগ করুন' },
  signOut: { en: 'Logout', bn: 'লগআউট' },
  signedIn: { en: 'Admin', bn: 'অ্যাডমিন' },
  webAppUrl: { en: 'Sheet URL', bn: 'শিট লিংক' },
  installApp: { en: 'Install App', bn: 'অ্যাপ ইনস্টল' },
  save: { en: 'Save', bn: 'সংরক্ষণ করুন' },
  cancel: { en: 'Cancel', bn: 'বাতিল' },
  edit: { en: 'Edit', bn: 'সম্পাদনা' },
  delete: { en: 'Delete', bn: 'মুছুন' },
  print: { en: 'Print', bn: 'প্রিন্ট' },
  exportCsv: { en: 'Export CSV', bn: 'সিএসভি ডাউনলোড' },
  search: { en: 'Search…', bn: 'খুঁজুন…' },
  allMonths: { en: 'All Time', bn: 'সব সময়' },
  today: { en: 'Today', bn: 'আজ' },
  thisMonth: { en: 'This Month', bn: 'এই মাস' },
  last30: { en: 'Last 30 days', bn: 'গত ৩০ দিন' },
  'date.custom': { en: 'Custom Date', bn: 'কাস্টম তারিখ' },
  'date.from': { en: 'From', bn: 'শুরু' },
  'date.to': { en: 'To', bn: 'শেষ' },
  'date.clear': { en: 'Clear', bn: 'মুছুন' },
  'date.last7': { en: 'Last 7d', bn: 'গত ৭ দিন' },
  actions: { en: 'Actions', bn: 'অ্যাকশন' },
  close: { en: 'Close', bn: 'বন্ধ করুন' },

  // Login
  'login.title': { en: 'Login', bn: 'লগইন' },
  'login.subtitle': { en: 'Enter The Correct Username and Password', bn: 'সঠিক ইউজারনেম ও পাসওয়ার্ড দিন' },
  'login.username': { en: 'Username', bn: 'ইউজারনেম' },
  'login.password': { en: 'Password', bn: 'পাসওয়ার্ড' },
  'login.remember': { en: 'Remember me', bn: 'মনে রাখুন' },
  'login.submit': { en: 'LOGIN', bn: 'লগইন করুন' },
  'login.signingIn': { en: 'Signing in…', bn: 'লগইন হচ্ছে…' },
  'login.updateUrl': { en: 'Sheet URL Settings', bn: 'শিট ইউআরএল সেটিংস' },
  'login.setupGuide': { en: 'Apps Script Guide', bn: 'অ্যাপস স্ক্রিপ্ট গাইড' },

  // Dashboard
  'dash.overallData': { en: 'Overall Data', bn: 'সামগ্রিক তথ্য' },
  'dash.totalIncome': { en: 'Total Income', bn: 'মোট আয়' },
  'dash.studentFees': { en: 'Student Fees', bn: 'শিক্ষার্থী ফি' },
  'dash.totalExpense': { en: 'Total Expense', bn: 'মোট ব্যয়' },
  'dash.activeStudents': { en: 'Students', bn: 'মোট শিক্ষার্থী' },
  'dash.monthlyChart': { en: 'Income & Expense Overview', bn: 'মাসিক আয় ও ব্যয়' },
  'dash.incomeBreakdown': { en: 'Income', bn: 'আয়ের উৎস' },
  'dash.expenseBreakdown': { en: 'Expense', bn: 'ব্যয়ের খাত' },
  'dash.recentOverview': { en: 'Overview of Transactions', bn: 'সাম্প্রতিক লেনদেন' },
  'dash.upcomingCourses': { en: 'Active Course Schedule', bn: 'চলমান কোর্সের সময়সূচি' },
  'dash.netBalance': { en: 'Net Balance', bn: 'নিট ব্যালেন্স' },
  'dash.viewAll': { en: 'View all', bn: 'সব দেখুন' },
  'dash.fullReport': { en: 'Full report', bn: 'সম্পূর্ণ রিপোর্ট' },

  // Delete Password Modal
  'del.title': { en: 'Confirm Deletion', bn: 'মুছে ফেলার নিশ্চিতকরণ' },
  'del.passwordLabel': { en: 'Delete Password (Settings cell G2)', bn: 'ডিলিট পাসওয়ার্ড (Settings শিট G2)' },
  'del.passwordPlaceholder': { en: 'Enter delete password from G2', bn: 'G2 সেলের পাসওয়ার্ড লিখুন' },
  'del.required': { en: 'Delete password is required to confirm.', bn: 'মুছে ফেলার জন্য পাসওয়ার্ড আবশ্যক।' },
  'del.confirmBtn': { en: 'Confirm Delete', bn: 'নিশ্চিত করে মুছুন' },
  'del.deleting': { en: 'Verifying & deleting…', bn: 'যাচাই ও মুছে ফেলা হচ্ছে…' },

  // Students
  'stu.title': { en: 'Student Management', bn: 'শিক্ষার্থী ব্যবস্থাপনা' },
  'stu.add': { en: 'Add Student', bn: 'নতুন শিক্ষার্থী' },
  'stu.uploadPhoto': { en: 'Upload Photo', bn: 'ছবি আপলোড করুন' },
  'stu.removePhoto': { en: 'Remove Photo', bn: 'ছবি সরান' },
  'stu.photoHint': { en: 'JPG/PNG auto-resized for Google Sheet', bn: 'JPG/PNG ছবি স্বয়ংক্রিয়ভাবে রিসাইজ হবে' },

  // Fees / Receipts
  'fee.title': { en: 'Fee Collection & Printable Receipts', bn: 'ফি আদায় ও প্রিন্টযোগ্য রসিদ' },
  'fee.printReceipt': { en: 'Print Receipt', bn: 'রসিদ প্রিন্ট করুন' },
  'fee.studentReceipt': { en: 'Student Receipt', bn: 'শিক্ষার্থী রসিদ' },
  'fee.invoicesDues': { en: 'Invoices & Dues', bn: 'ইনভয়েস ও বকেয়া' },
  'fee.receiptsList': { en: 'All Receipts', bn: 'সকল রসিদ' },
  'fee.lineItems': { en: 'Invoice Items', bn: 'ইনভয়েস আইটেম' },

  // Reports
  'rep.title': { en: 'Reports Center', bn: 'রিপোর্ট সেন্টার' },
  'rep.studentPayments': { en: 'Student Payment History', bn: 'শিক্ষার্থীর পেমেন্ট ইতিহাস' },

  // New Sections
  'teach.title': { en: 'Teachers & Salary Payroll', bn: 'শিক্ষক ও বেতন ব্যবস্থাপনা' },
  'crm.title': { en: 'CRM Customers & Leads', bn: 'সিআরএম কাস্টমার ও লিডস' },
  'vend.title': { en: 'Vendors & Billing Management', bn: 'ভেন্ডর ও বিল ব্যবস্থাপনা' },
  'govt.title': { en: 'Govt Microsoft Office Application', bn: 'সরকারি মাইক্রোসফট অফিস অ্যাপ্লিকেশন' },
};

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: (key: string, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: (k, fb) => fb || k,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return localStorage.getItem(LANG_KEY) === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  }, [lang]);

  const setLang = (l: Lang) => setLangState(l);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'bn' : 'en'));
  const t = (key: string, fallback?: string) => {
    const entry = TRANSLATIONS[key];
    if (!entry) return fallback || key;
    return entry[lang] || entry.en;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageToggle({
  variant = 'light',
}: {
  variant?: 'light' | 'sidebar' | 'purple';
}) {
  const { lang, setLang } = useLanguage();
  const baseClass =
    variant === 'sidebar'
      ? 'bg-white/20 text-white'
      : variant === 'purple'
      ? 'bg-white/20 text-white backdrop-blur-sm'
      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
  const activeClass =
    variant === 'sidebar' || variant === 'purple'
      ? 'bg-white text-slate-900 shadow-sm'
      : 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm';

  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-lg text-[11px] font-semibold shrink-0 ${baseClass}`}
      role="group"
      aria-label="Language switch"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
          lang === 'en' ? activeClass : 'opacity-80 hover:opacity-100'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('bn')}
        className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
          lang === 'bn' ? activeClass : 'opacity-80 hover:opacity-100'
        }`}
      >
        বাংলা
      </button>
    </div>
  );
}
