import type { Lang } from '../i18n/LanguageContext';
import { DEFAULT_LANDING_CONFIG, type LandingPageConfig } from './landingConfig';

/**
 * Exact Bangla translations for default homepage copy & UI chrome.
 * When Admin customizes a field in English, the custom text is preserved unless
 * the field still holds the default English string.
 */
const DEFAULT_BN_STRINGS: Record<string, string> = {
  [DEFAULT_LANDING_CONFIG.brandName]: 'কম্পিউটার ট্রেনিং ল্যান্ড',
  [DEFAULT_LANDING_CONFIG.loginButtonLabel]: 'লগইন',
  'Courses': 'কোর্সসমূহ',
  'Why Us': 'কেন আমরা',
  'Reviews': 'মতামত',
  'Contact': 'যোগাযোগ',
  'Verify Certificate': 'সার্টিফিকেট যাচাই',
  'Verify': 'যাচাই',

  [DEFAULT_LANDING_CONFIG.heroKicker]: 'শিখুন · অনুশীলন করুন · সনদ অর্জন করুন',
  [DEFAULT_LANDING_CONFIG.heroTitleStart]: 'আপনার দক্ষতা গড়ে তুলুন',
  [DEFAULT_LANDING_CONFIG.heroTitleHighlight]: 'বাস্তবমুখী ও আধুনিক',
  [DEFAULT_LANDING_CONFIG.heroTitleEnd]: 'পদ্ধতিতে',
  [DEFAULT_LANDING_CONFIG.heroSubtitle]:
    'দিনাজপুরে অভিজ্ঞ প্রশিক্ষকদের তত্ত্বাবধানে হাতে-কলমে কম্পিউটার প্রশিক্ষণ, সরকারি নিবন্ধিত এমএস অফিস ব্যাচ, গ্রাফিক ডিজাইন ও আইটি স্কিল ডেভেলপমেন্ট।',
  [DEFAULT_LANDING_CONFIG.heroPrimaryCtaLabel]: 'কোর্সগুলো দেখুন',
  [DEFAULT_LANDING_CONFIG.heroSecondaryCtaLabel]: 'শিক্ষার্থী ও স্টাফ লগইন',
  'Verified Certificates': 'যাচাইযোগ্য সার্টিফিকেট',
  'Hands-on Lab Practice': 'হাতে-কলমে ল্যাব প্র্যাকটিস',
  'Flexible Morning & Evening Batches': 'সকাল ও সন্ধ্যার নমনীয় ব্যাচ',
  'Practical Courses': 'ব্যবহারিক কোর্স',
  'Happy Students': 'সফল শিক্ষার্থী',
  'Trained Students': 'প্রশিক্ষিত শিক্ষার্থী',
  [DEFAULT_LANDING_CONFIG.heroRatingLabel]: 'সকল ব্যাচের শিক্ষার্থী রেটিং',

  [DEFAULT_LANDING_CONFIG.partnersLabel]: 'যেসব সফটওয়্যার ও দক্ষতা শিখবেন',
  [DEFAULT_LANDING_CONFIG.searchSectionTitle]: 'আপনার পছন্দের কোর্স খুঁজুন',
  [DEFAULT_LANDING_CONFIG.searchPlaceholder]: 'কোর্স, স্কিল বা বিষয় লিখে খুঁজুন…',
  [DEFAULT_LANDING_CONFIG.searchButtonLabel]: 'খুঁজুন',
  'All Courses': 'সকল কোর্স',
  'Office Apps': 'অফিস অ্যাপস',
  'Graphic Design': 'গ্রাফিক ডিজাইন',
  'Web & Coding': 'ওয়েব ও কোডিং',
  'Digital Marketing': 'ডিজিটাল মার্কেটিং',
  'Hardware & IT': 'হার্ডওয়্যার ও আইটি',

  [DEFAULT_LANDING_CONFIG.featuresTitle]: 'কেন কম্পিউটার ট্রেনিং ল্যান্ড বেছে নেবেন',
  'Experienced Instructors': 'অভিজ্ঞ প্রশিক্ষক',
  'Learn step-by-step from dedicated trainers with real lab and project experience.':
    'বাস্তব ল্যাব ও প্রজেক্ট অভিজ্ঞতাসম্পন্ন প্রশিক্ষকদের কাছ থেকে ধাপে ধাপে শিখুন।',
  'Flexible Batch Schedules': 'সুবিধাজনক ব্যাচ সময়সূচি',
  'Morning, afternoon, and evening class slots designed for students and professionals.':
    'শিক্ষার্থী ও চাকরিজীবীদের জন্য সকাল, বিকেল ও সন্ধ্যার আলাদা ব্যাচ সুবিধা।',
  'Hands-on Lab Projects': 'হাতে-কলমে প্রজেক্ট',
  'Practice on individual workstations with real documents, designs, and assignments.':
    'নিজস্ব কম্পিউটারে বাস্তব ডকুমেন্ট, ডিজাইন ও অ্যাসাইনমেন্ট নিয়ে অনুশীলন করুন।',
  'Certificate of Completion': 'কোর্স সমাপ্তি সার্টিফিকেট',
  'Receive verified individual certificates per completed course directly through your portal.':
    'প্রতিটি সম্পন্ন কোর্সের জন্য আলাদা যাচাইযোগ্য সার্টিফিকেট সরাসরি পোর্টালে পান।',

  [DEFAULT_LANDING_CONFIG.coursesTitle]: 'জনপ্রিয় কোর্সসমূহ',
  [DEFAULT_LANDING_CONFIG.coursesViewAllLabel]: 'সব কোর্স দেখুন',
  'Popular': 'জনপ্রিয়',
  'Trending': 'ট্রেন্ডিং',
  'New Batch': 'নতুন ব্যাচ',
  'MS Office Application (Govt & Non-Govt)': 'এমএস অফিস অ্যাপ্লিকেশন (সরকারি ও বেসরকারি)',
  'Graphic Design Masterclass': 'গ্রাফিক ডিজাইন মাস্টারক্লাস',
  'Web Design & Fundamentals': 'ওয়েব ডিজাইন ও ফান্ডামেন্টালস',
  'Digital Marketing & Freelancing': 'ডিজিটাল মার্কেটিং ও ফ্রিল্যান্সিং',
  '3 Months': '৩ মাস',
  '4 Months': '৪ মাস',
  '2 Months': '২ মাস',
  '6 Months': '৬ মাস',

  [DEFAULT_LANDING_CONFIG.packagesTitle]: 'বিশেষ প্যাকেজ অফার',
  [DEFAULT_LANDING_CONFIG.packagesSubtitle]:
    'একাধিক কোর্স একসাথে প্যাকেজ হিসেবে ভর্তি হয়ে বিশেষ ছাড় পান এবং প্রতিটি সম্পন্ন কোর্সের জন্য আলাদা যাচাইযোগ্য সার্টিফিকেট অর্জন করুন।',
  'Packages': 'প্যাকেজ',
  'Starter': 'স্টার্টার',
  'Most Popular': 'সবচেয়ে জনপ্রিয়',
  'Best Value': 'সেরা ভ্যালু',
  'Office Starter Package': 'অফিস স্টার্টার প্যাকেজ',
  'Complete Career Combo': 'কমপ্লিট ক্যারিয়ার কম্বো',
  'Digital Freelancer Pack': 'ডিজিটাল ফ্রিল্যান্সার প্যাক',
  'BASIC': 'বেসিক',
  'STANDARD': 'স্ট্যান্ডার্ড',
  'PRO': 'প্রো',
  'ENROLL': 'ভর্তি হোন',
  'Office Starter Package · MS Office Basics': 'অফিস স্টার্টার প্যাকেজ · এমএস অফিস বেসিক',
  'Complete Career Combo · Most Popular': 'কমপ্লিট ক্যারিয়ার কম্বো · সবচেয়ে জনপ্রিয়',
  'Digital Freelancer Pack · Complete Career': 'ডিজিটাল ফ্রিল্যান্সার প্যাক · সম্পূর্ণ ক্যারিয়ার',
  'Book This Package': 'প্যাকেজটি বুক করুন',
  'Claim Offer Now': 'অফারটি নিন',
  'Save ৳1,000': '৳১,০০০ সাশ্রয়',
  'Save ৳3,000': '৳৩,০০০ সাশ্রয়',
  'Save ৳3,500': '৳৩,৫০০ সাশ্রয়',

  [DEFAULT_LANDING_CONFIG.bannerTitle]: 'আপনার পরবর্তী কোর্স শুরু করতে প্রস্তুত?',
  [DEFAULT_LANDING_CONFIG.bannerSubtitle]:
    'আগামী ব্যাচে ভর্তি হোন অথবা উপস্থিতি, ফি রসিদ, কুইজ ও সার্টিফিকেট দেখতে শিক্ষার্থী ও শিক্ষক পোর্টালে লগইন করুন।',
  [DEFAULT_LANDING_CONFIG.bannerCtaLabel]: 'লগইন পোর্টাল খুলুন',

  [DEFAULT_LANDING_CONFIG.testimonialsTitle]: 'আমাদের শিক্ষার্থীদের মতামত',
  [DEFAULT_LANDING_CONFIG.newsletterTitle]: 'নতুন ব্যাচের আপডেট পান',
  [DEFAULT_LANDING_CONFIG.newsletterSubtitle]:
    'নতুন ব্যাচের সময়সূচি, ভর্তি বিজ্ঞপ্তি ও সেমিনারের খবর পেতে আপনার ইমেইল দিন।',
  [DEFAULT_LANDING_CONFIG.newsletterPlaceholder]: 'আপনার ইমেইল লিখুন',
  [DEFAULT_LANDING_CONFIG.newsletterButtonLabel]: 'সাবস্ক্রাইব',
  [DEFAULT_LANDING_CONFIG.newsletterSuccessText]:
    'ধন্যবাদ! আগামী ব্যাচের আপডেটের জন্য আপনার ইমেইল সংরক্ষিত হয়েছে।',

  [DEFAULT_LANDING_CONFIG.certVerifyTitle]: 'সার্টিফিকেট যাচাই করুন',
  [DEFAULT_LANDING_CONFIG.certVerifySubtitle]:
    'কম্পিউটার ট্রেনিং ল্যান্ড থেকে প্রাপ্ত যেকোনো সার্টিফিকেটের সত্যতা যাচাই করতে সার্টিফিকেট নম্বর লিখুন।',
  [DEFAULT_LANDING_CONFIG.certVerifyPlaceholder]: 'যেমন: CTL-2026-001',
  [DEFAULT_LANDING_CONFIG.certVerifyStudentIdPlaceholder]: 'স্টুডেন্ট আইডি (ঐচ্ছিক)',
  [DEFAULT_LANDING_CONFIG.certVerifyButtonLabel]: 'যাচাই করুন',

  [DEFAULT_LANDING_CONFIG.footerDescription]:
    'দিনাজপুরে ব্যবহারিক কম্পিউটার শিক্ষা, সরকারি নিবন্ধিত প্রশিক্ষণ ও যাচাইযোগ্য সার্টিফিকেট।',
  'Explore': 'এক্সপ্লোর',
  'Portals': 'পোর্টালসমূহ',
  'Institute': 'প্রতিষ্ঠান',
  'Why Choose Us': 'কেন আমরা',
  'Student Reviews': 'শিক্ষার্থীদের মতামত',
  'Student Portal': 'শিক্ষার্থী পোর্টাল',
  'Teacher Portal': 'শিক্ষক পোর্টাল',
  'Admin Login': 'অ্যাডমিন লগইন',
  'Admission Updates': 'ভর্তি আপডেট',
  [DEFAULT_LANDING_CONFIG.contactPageSubtitle]:
    'দক্ষতা উন্নয়ন ও আইটি প্রশিক্ষণ প্রতিষ্ঠান · দিনাজপুর',
  [DEFAULT_LANDING_CONFIG.contactPageHours]:
    'শনিবার – বৃহস্পতিবার · সকাল ৯:০০ – রাত ৮:০০',
  [DEFAULT_LANDING_CONFIG.contactPageNote]:
    'ভর্তি, ব্যাচের সময়সূচি অথবা প্যাকেজ অফার সম্পর্কে জানতে সরাসরি কল করুন অথবা হোয়াটসঅ্যাপে মেসেজ পাঠান।',
};

export function trLanding(text: string, lang: Lang): string {
  if (lang !== 'bn' || !text) return text;
  const trimmed = text.trim();
  return DEFAULT_BN_STRINGS[trimmed] || text;
}

export function uiLabel(
  lang: Lang,
  key:
    | 'details'
    | 'showFewer'
    | 'learners'
    | 'clearFilter'
    | 'noMatch'
    | 'resetFilter'
    | 'lightMode'
    | 'darkMode'
    | 'verified'
    | 'studentName'
    | 'studentId'
    | 'course'
    | 'certNo'
    | 'grade'
    | 'issueDate'
    | 'period'
    | 'checking'
    | 'notFoundTitle'
    | 'connectFirst'
    | 'enterCertNo'
    | 'portalTitle'
    | 'portalDesc'
    | 'enroll'
    | 'whatsapp'
    | 'instructor'
    | 'courseFee'
    | 'contactForFee'
    | 'showing'
    | 'coursesWord'
    | 'invalidEmail'
    | 'disabledByAdmin'
    | 'backToHome'
    | 'callNow'
    | 'officeHours'
    | 'emailUs'
    | 'openMap'
    | 'contactCtl'
    | 'enrollNowShort'
    | 'enrollmentInquiry'
    | 'enrollViaWhatsapp'
    | 'sendEmailInquiry'
    | 'packageLabel'
    | 'courseLabel'
): string {
  const dict: Record<string, { en: string; bn: string }> = {
    details: { en: 'Details', bn: 'বিস্তারিত' },
    showFewer: { en: 'Show fewer', bn: 'কম দেখুন' },
    learners: { en: 'learners', bn: 'শিক্ষার্থী' },
    clearFilter: { en: 'Clear filter', bn: 'ফিল্টার মুছুন' },
    noMatch: { en: 'No courses matched your search.', bn: 'আপনার খোঁজের সাথে কোনো কোর্স মেলেনি।' },
    resetFilter: { en: 'Reset course filter', bn: 'ফিল্টার রিসেট করুন' },
    lightMode: { en: 'Light Mode', bn: 'লাইট মোড' },
    darkMode: { en: 'Dark Mode', bn: 'ডার্ক মোড' },
    verified: { en: 'Verified Authentic Certificate', bn: 'যাচাইকৃত আসল সার্টিফিকেট' },
    studentName: { en: 'Student Name', bn: 'শিক্ষার্থীর নাম' },
    studentId: { en: 'Student ID', bn: 'স্টুডেন্ট আইডি' },
    course: { en: 'Course Name', bn: 'কোর্সের নাম' },
    certNo: { en: 'Certificate No', bn: 'সার্টিফিকেট নম্বর' },
    grade: { en: 'Grade / Result', bn: 'গ্রেড / ফলাফল' },
    issueDate: { en: 'Issue Date', bn: 'ইস্যু তারিখ' },
    period: { en: 'Course Period', bn: 'কোর্সের মেয়াদ' },
    checking: { en: 'Checking…', bn: 'যাচাই হচ্ছে…' },
    notFoundTitle: { en: 'Certificate Not Found', bn: 'সার্টিফিকেট পাওয়া যায়নি' },
    connectFirst: {
      en: 'Institute sheet connection is not configured yet.',
      bn: 'প্রতিষ্ঠানের শিট সংযোগ এখনো সেট করা হয়নি।',
    },
    enterCertNo: {
      en: 'Please enter a Certificate Number.',
      bn: 'অনুগ্রহ করে একটি সার্টিফিকেট নম্বর লিখুন।',
    },
    portalTitle: {
      en: 'Student & Teacher Portal Included',
      bn: 'শিক্ষার্থী ও শিক্ষক পোর্টাল সুবিধা',
    },
    portalDesc: {
      en: 'Attendance, fee receipts, classroom notes, quizzes, live chat, and verified course certificates in one place.',
      bn: 'উপস্থিতি, ফি রসিদ, ক্লাস নোট, কুইজ, চ্যাট এবং যাচাইযোগ্য সার্টিফিকেট এক জায়গায়।',
    },
    enroll: { en: 'Enroll / Contact', bn: 'ভর্তি / যোগাযোগ' },
    whatsapp: { en: 'Ask on WhatsApp', bn: 'হোয়াটসঅ্যাপে জিজ্ঞাসা করুন' },
    instructor: { en: 'Instructor', bn: 'প্রশিক্ষক' },
    courseFee: { en: 'Course Fee', bn: 'কোর্স ফি' },
    contactForFee: { en: 'Contact for fee', bn: 'ফির জন্য যোগাযোগ করুন' },
    showing: { en: 'Showing', bn: 'দেখানো হচ্ছে' },
    coursesWord: { en: 'matching course(s)', bn: 'টি কোর্স' },
    invalidEmail: {
      en: 'Please enter a valid email address.',
      bn: 'অনুগ্রহ করে একটি সঠিক ইমেইল লিখুন।',
    },
    disabledByAdmin: {
      en: 'Online certificate verification is currently disabled by Admin.',
      bn: 'অনলাইন সার্টিফিকেট যাচাই বর্তমানে অ্যাডমিন কর্তৃক বন্ধ রয়েছে।',
    },
    backToHome: { en: 'Back to Home', bn: 'হোম পেজে ফিরুন' },
    callNow: { en: 'Call Now', bn: 'কল করুন' },
    officeHours: { en: 'Office Hours', bn: 'অফিস সময়' },
    emailUs: { en: 'Email', bn: 'ইমেইল' },
    openMap: { en: 'Open in Google Maps', bn: 'গুগল ম্যাপে দেখুন' },
    contactCtl: { en: 'Contact CTL', bn: 'যোগাযোগ করুন' },
    enrollNowShort: { en: 'Enroll', bn: 'ভর্তি হোন' },
    enrollmentInquiry: { en: 'Enrollment Inquiry', bn: 'ভর্তি সংক্রান্ত তথ্য' },
    enrollViaWhatsapp: { en: 'Enroll on WhatsApp', bn: 'হোয়াটসঅ্যাপে ভর্তি' },
    sendEmailInquiry: { en: 'Send Email', bn: 'ইমেইল পাঠান' },
    packageLabel: { en: 'Package Offer', bn: 'প্যাকেজ অফার' },
    courseLabel: { en: 'Course', bn: 'কোর্স' },
  };
  const entry = dict[key];
  return entry ? entry[lang] : key;
}

export function getTranslatedConfig(config: LandingPageConfig, lang: Lang): LandingPageConfig {
  if (lang !== 'bn') return config;
  return {
    ...config,
    brandName: trLanding(config.brandName, lang),
    loginButtonLabel: trLanding(config.loginButtonLabel, lang),
    navLinks: config.navLinks.map((l) => ({ ...l, label: trLanding(l.label, lang) })),
    heroKicker: trLanding(config.heroKicker, lang),
    heroTitleStart: trLanding(config.heroTitleStart, lang),
    heroTitleHighlight: trLanding(config.heroTitleHighlight, lang),
    heroTitleEnd: trLanding(config.heroTitleEnd, lang),
    heroSubtitle: trLanding(config.heroSubtitle, lang),
    heroPrimaryCtaLabel: trLanding(config.heroPrimaryCtaLabel, lang),
    heroSecondaryCtaLabel: trLanding(config.heroSecondaryCtaLabel, lang),
    heroTrustPoints: config.heroTrustPoints.map((p) => trLanding(p, lang)),
    heroStats: config.heroStats.map((s) => ({ ...s, label: trLanding(s.label, lang) })),
    heroRatingLabel: trLanding(config.heroRatingLabel, lang),
    partnersLabel: trLanding(config.partnersLabel, lang),
    searchSectionTitle: trLanding(config.searchSectionTitle, lang),
    searchPlaceholder: trLanding(config.searchPlaceholder, lang),
    searchButtonLabel: trLanding(config.searchButtonLabel, lang),
    categories: config.categories.map((c) => ({ ...c, label: trLanding(c.label, lang) })),
    featuresTitle: trLanding(config.featuresTitle, lang),
    features: config.features.map((f) => ({
      ...f,
      title: trLanding(f.title, lang),
      description: trLanding(f.description, lang),
    })),
    coursesTitle: trLanding(config.coursesTitle, lang),
    coursesViewAllLabel: trLanding(config.coursesViewAllLabel, lang),
    courses: config.courses.map((c) => ({
      ...c,
      title: trLanding(c.title, lang),
      category: trLanding(c.category, lang),
      tag: trLanding(c.tag, lang),
      duration: trLanding(c.duration, lang),
    })),
    packagesTitle: trLanding(config.packagesTitle, lang),
    packagesSubtitle: trLanding(config.packagesSubtitle, lang),
    packages: config.packages.map((p) => ({
      ...p,
      title: trLanding(p.title, lang),
      subtitle: trLanding(p.subtitle, lang),
      badge: trLanding(p.badge, lang),
      duration: trLanding(p.duration, lang),
      saveLabel: trLanding(p.saveLabel, lang),
      ctaLabel: trLanding(p.ctaLabel, lang),
    })),
    bannerTitle: trLanding(config.bannerTitle, lang),
    bannerSubtitle: trLanding(config.bannerSubtitle, lang),
    bannerCtaLabel: trLanding(config.bannerCtaLabel, lang),
    testimonialsTitle: trLanding(config.testimonialsTitle, lang),
    newsletterTitle: trLanding(config.newsletterTitle, lang),
    newsletterSubtitle: trLanding(config.newsletterSubtitle, lang),
    newsletterPlaceholder: trLanding(config.newsletterPlaceholder, lang),
    newsletterButtonLabel: trLanding(config.newsletterButtonLabel, lang),
    newsletterSuccessText: trLanding(config.newsletterSuccessText, lang),
    certVerifyTitle: trLanding(config.certVerifyTitle, lang),
    certVerifySubtitle: trLanding(config.certVerifySubtitle, lang),
    certVerifyPlaceholder: trLanding(config.certVerifyPlaceholder, lang),
    certVerifyStudentIdPlaceholder: trLanding(config.certVerifyStudentIdPlaceholder, lang),
    certVerifyButtonLabel: trLanding(config.certVerifyButtonLabel, lang),
    contactPageTitle: trLanding(config.contactPageTitle, lang),
    contactPageSubtitle: trLanding(config.contactPageSubtitle, lang),
    contactPageHours: trLanding(config.contactPageHours, lang),
    contactPageNote: trLanding(config.contactPageNote, lang),
    footerDescription: trLanding(config.footerDescription, lang),
    footerColumns: config.footerColumns.map((col) => ({
      ...col,
      title: trLanding(col.title, lang),
      links: col.links.map((lk) => ({ ...lk, label: trLanding(lk.label, lang) })),
    })),
  };
}
