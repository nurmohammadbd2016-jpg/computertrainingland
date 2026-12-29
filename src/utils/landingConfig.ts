import heroStudentAnimatedImg from '../assets/images/hero_student_animated_1798294479766.jpg';
import heroGirlAnimatedImg from '../assets/images/hero_girl_animated_1798294641909.jpg';

export interface LandingNavLink {
  id: string;
  label: string;
  href: string; // e.g. "#courses", "#why", "#testimonials", "#contact", or "https://..."
}

export interface LandingStatItem {
  id: string;
  value: string;
  label: string;
}

export interface LandingCategoryItem {
  id: string;
  label: string;
  icon: 'monitor' | 'palette' | 'code' | 'megaphone' | 'cpu' | 'award' | 'book' | 'briefcase';
}

export interface LandingFeatureItem {
  id: string;
  title: string;
  description: string;
  icon: 'users' | 'clock' | 'layers' | 'award' | 'shield' | 'laptop' | 'check' | 'globe';
}

export interface LandingCourseItem {
  id: string;
  title: string;
  category: string;
  tag: string; // e.g. "Bestseller", "Trending", "Popular", ""
  instructor: string;
  rating: string;
  studentsCount: string;
  duration: string;
  price: string;
  oldPrice: string;
  imageUrl: string;
  description: string;
  enrollHref: string; // "#contact", "login", "tel:...", or URL
}

export interface LandingTestimonialItem {
  id: string;
  name: string;
  role: string;
  quote: string;
  rating: number;
  avatarUrl: string;
}

export interface LandingFooterLink {
  id: string;
  label: string;
  href: string;
}

export interface LandingFooterColumn {
  id: string;
  title: string;
  links: LandingFooterLink[];
}

export type HeroImageStyle = 'blob' | 'card' | 'circle' | 'plain' | 'none';

export interface LandingPackageItem {
  id: string;
  title: string;
  badge: string; // e.g. "Best Value", "Most Popular", ""
  subtitle: string;
  duration: string;
  price: string;
  oldPrice: string;
  saveLabel: string; // e.g. "Save ৳3,000"
  features: string[];
  imageUrl: string;
  featured: boolean;
  headerColorStart?: string;
  headerColorEnd?: string;
  buttonColorStart?: string;
  buttonColorEnd?: string;
  ctaLabel: string;
  ctaAction: 'contact' | 'login' | 'whatsapp' | 'url';
  ctaUrl: string;
}

export interface LandingSectionStyle {
  bgColor: string; // hex e.g. "#FFFFFF", "" = default
  bgGradientEnd?: string; // optional gradient end hex
  textColor: string; // hex e.g. "#0F172A", "" = default/auto
}

export interface LandingSectionStyles {
  header: LandingSectionStyle;
  hero: LandingSectionStyle;
  partners: LandingSectionStyle;
  search: LandingSectionStyle;
  features: LandingSectionStyle;
  courses: LandingSectionStyle;
  packages: LandingSectionStyle;
  banner: LandingSectionStyle;
  testimonials: LandingSectionStyle;
  newsletter: LandingSectionStyle;
  certVerify: LandingSectionStyle;
  contactPage: LandingSectionStyle;
  footer: LandingSectionStyle;
}

export interface LandingFontSizes {
  overall: number; // 75 - 140 (%)
  brand: number; // 75 - 150 (%)
  nav: number; // 75 - 150 (%)
  heroTitle: number; // 70 - 150 (%)
  heroSubtitle: number; // 75 - 150 (%)
  sectionTitle: number; // 70 - 150 (%)
  cardTitle: number; // 75 - 150 (%)
  body: number; // 75 - 150 (%)
  button: number; // 75 - 140 (%)
  footer: number; // 75 - 150 (%)
}

export const DEFAULT_LANDING_FONT_SIZES: LandingFontSizes = {
  overall: 100,
  brand: 100,
  nav: 100,
  heroTitle: 100,
  heroSubtitle: 100,
  sectionTitle: 100,
  cardTitle: 100,
  body: 100,
  button: 100,
  footer: 100,
};

function clampFontPct(val: unknown, min = 70, max = 150): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 100;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function normalizeFontSizes(raw?: Partial<LandingFontSizes> | null): LandingFontSizes {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_LANDING_FONT_SIZES };
  return {
    overall: clampFontPct(raw.overall, 75, 140),
    brand: clampFontPct(raw.brand, 75, 150),
    nav: clampFontPct(raw.nav, 75, 150),
    heroTitle: clampFontPct(raw.heroTitle, 70, 150),
    heroSubtitle: clampFontPct(raw.heroSubtitle, 75, 150),
    sectionTitle: clampFontPct(raw.sectionTitle, 70, 150),
    cardTitle: clampFontPct(raw.cardTitle, 75, 150),
    body: clampFontPct(raw.body, 75, 150),
    button: clampFontPct(raw.button, 75, 140),
    footer: clampFontPct(raw.footer, 75, 150),
  };
}

export function getLandingFontSizeAttrs(raw?: Partial<LandingFontSizes> | null): {
  'data-fs-active': '0' | '1';
  style: Record<string, string>;
} {
  const fs = normalizeFontSizes(raw);
  const active =
    fs.overall !== 100 ||
    fs.brand !== 100 ||
    fs.nav !== 100 ||
    fs.heroTitle !== 100 ||
    fs.heroSubtitle !== 100 ||
    fs.sectionTitle !== 100 ||
    fs.cardTitle !== 100 ||
    fs.body !== 100 ||
    fs.button !== 100 ||
    fs.footer !== 100;

  return {
    'data-fs-active': active ? '1' : '0',
    style: {
      '--ctl-fs-overall': String(fs.overall / 100),
      '--ctl-fs-brand': String(fs.brand / 100),
      '--ctl-fs-nav': String(fs.nav / 100),
      '--ctl-fs-hero-title': String(fs.heroTitle / 100),
      '--ctl-fs-hero-sub': String(fs.heroSubtitle / 100),
      '--ctl-fs-section-title': String(fs.sectionTitle / 100),
      '--ctl-fs-card-title': String(fs.cardTitle / 100),
      '--ctl-fs-body': String(fs.body / 100),
      '--ctl-fs-btn': String(fs.button / 100),
      '--ctl-fs-footer': String(fs.footer / 100),
    },
  };
}

export interface LandingBnOverrides {
  brandName?: string;
  loginButtonLabel?: string;
  heroKicker?: string;
  heroTitleStart?: string;
  heroTitleHighlight?: string;
  heroTitleEnd?: string;
  heroSubtitle?: string;
  heroPrimaryCtaLabel?: string;
  heroSecondaryCtaLabel?: string;
  heroRatingLabel?: string;
  partnersLabel?: string;
  searchSectionTitle?: string;
  searchPlaceholder?: string;
  searchButtonLabel?: string;
  featuresTitle?: string;
  coursesTitle?: string;
  coursesViewAllLabel?: string;
  bannerTitle?: string;
  bannerSubtitle?: string;
  bannerCtaLabel?: string;
  testimonialsTitle?: string;
  newsletterTitle?: string;
  newsletterSubtitle?: string;
  newsletterPlaceholder?: string;
  newsletterButtonLabel?: string;
  newsletterSuccessText?: string;
  footerDescription?: string;
  footerAddress?: string;
  footerCopyright?: string;
}

export interface LandingPageConfig {
  // Brand & Theme
  brandName: string;
  brandLogoUrl: string; // empty = default CTL logo
  accentColor: string; // hex e.g. #5B3DF5
  loginButtonLabel: string;
  navLinks: LandingNavLink[];

  // Hero Section
  showHero: boolean;
  heroKicker: string;
  heroTitleStart: string;
  heroTitleHighlight: string;
  heroTitleEnd: string;
  heroSubtitle: string;
  heroPrimaryCtaLabel: string;
  heroPrimaryCtaAction: 'courses' | 'login' | 'contact' | 'url';
  heroPrimaryCtaUrl: string;
  heroSecondaryCtaLabel: string;
  heroSecondaryCtaAction: 'courses' | 'login' | 'contact' | 'url';
  heroSecondaryCtaUrl: string;
  heroTrustPoints: string[];
  heroImageUrl: string;
  heroImageStyle: HeroImageStyle;
  heroImageFit: 'contain' | 'cover';
  heroAnimationEnabled: boolean;
  heroStats: LandingStatItem[];
  heroRatingValue: string;
  heroRatingLabel: string;

  // Optional Bangla custom overrides edited in Admin
  bnOverrides?: LandingBnOverrides;

  // Partners / Accreditation Strip
  showPartners: boolean;
  partnersLabel: string;
  partners: string[];

  // Search & Categories
  showSearchSection: boolean;
  searchSectionTitle: string;
  searchPlaceholder: string;
  searchButtonLabel: string;
  categories: LandingCategoryItem[];

  // Why Choose Us
  showFeatures: boolean;
  featuresTitle: string;
  features: LandingFeatureItem[];

  // Popular Courses
  showCourses: boolean;
  coursesTitle: string;
  coursesViewAllLabel: string;
  courses: LandingCourseItem[];

  // Package Offers
  showPackages: boolean;
  packagesTitle: string;
  packagesSubtitle: string;
  packagesHoverZoom: boolean;
  packages: LandingPackageItem[];

  // Section Background & Font Colors
  sectionStyles: LandingSectionStyles;

  // Adjustable Font Sizes (% scale per element role)
  fontSizes: LandingFontSizes;

  // Instructor / Admission CTA Banner
  showBanner: boolean;
  bannerTitle: string;
  bannerSubtitle: string;
  bannerCtaLabel: string;
  bannerCtaAction: 'login' | 'contact' | 'courses' | 'url';
  bannerCtaUrl: string;
  bannerImageUrl: string;

  // Testimonials
  showTestimonials: boolean;
  testimonialsTitle: string;
  testimonials: LandingTestimonialItem[];

  // Newsletter / Updates
  showNewsletter: boolean;
  newsletterTitle: string;
  newsletterSubtitle: string;
  newsletterPlaceholder: string;
  newsletterButtonLabel: string;
  newsletterSuccessText: string;

  // Verify Certificate (after Contact)
  showCertVerify: boolean;
  certVerifyEnabled: boolean;
  certVerifyTitle: string;
  certVerifySubtitle: string;
  certVerifyPlaceholder: string;
  certVerifyStudentIdPlaceholder: string;
  certVerifyButtonLabel: string;
  certVerifyShowGrade: boolean;
  certVerifyShowDates: boolean;
  certVerifyShowPhoto: boolean;

  // Dedicated Contact CTL Page (linked from Contact & Enroll buttons)
  contactPageEnabled: boolean;
  contactPageTitle: string;
  contactPageSubtitle: string;
  contactPageAddress: string;
  contactPageHours: string;
  contactPageEmail: string;
  contactPagePhones: string[];
  contactPageMapUrl: string;
  contactPageNote: string;
  contactPageShowInquiryBanner: boolean;

  // Footer
  footerDescription: string;
  footerAddress: string;
  footerPhone: string;
  footerEmail: string;
  footerCopyright: string;
  facebookUrl: string;
  youtubeUrl: string;
  whatsappNumber: string;
  footerColumns: LandingFooterColumn[];

  updatedAt: string;
}

export const LANDING_CONFIG_STORAGE_KEY = 'ctl_landing_page_config_v1';

export const DEFAULT_LANDING_CONFIG: LandingPageConfig = {
  brandName: 'Computer Training Land',
  brandLogoUrl: '',
  accentColor: '#5B3DF5',
  loginButtonLabel: 'Login',
  navLinks: [
    { id: 'nav-courses', label: 'Courses', href: '#courses' },
    { id: 'nav-why', label: 'Why Us', href: '#why' },
    { id: 'nav-reviews', label: 'Reviews', href: '#testimonials' },
    { id: 'nav-contact', label: 'Contact', href: '#contact' },
    { id: 'nav-verify', label: 'Verify Certificate', href: '#verify-certificate' },
  ],

  showHero: true,
  heroKicker: 'Learn · Practice · Get Certified',
  heroTitleStart: 'Develop Your Skills In A',
  heroTitleHighlight: 'Practical & Career-Ready',
  heroTitleEnd: 'Way',
  heroSubtitle:
    'Hands-on computer training, government-registered MS Office batches, graphic design, and IT skill development taught by experienced instructors in Dinajpur.',
  heroPrimaryCtaLabel: 'Explore Courses',
  heroPrimaryCtaAction: 'courses',
  heroPrimaryCtaUrl: '',
  heroSecondaryCtaLabel: 'Student & Staff Login',
  heroSecondaryCtaAction: 'login',
  heroSecondaryCtaUrl: '',
  heroTrustPoints: [
    'Verified Certificates',
    'Hands-on Lab Practice',
    'Flexible Morning & Evening Batches',
  ],
  heroImageUrl: heroStudentAnimatedImg,
  heroImageStyle: 'blob',
  heroImageFit: 'contain',
  heroAnimationEnabled: true,
  heroStats: [
    { id: 'stat-1', value: '12+', label: 'Practical Courses' },
    { id: 'stat-2', value: '1,500+', label: 'Trained Students' },
  ],
  heroRatingValue: '4.9/5',
  heroRatingLabel: 'Student reviews',

  showPartners: true,
  partnersLabel: 'Skills & tools you master here',
  partners: [
    'Microsoft Office',
    'Adobe Photoshop',
    'Illustrator',
    'Google Workspace',
    'Web Design',
    'BTEB Ready',
  ],

  showSearchSection: true,
  searchSectionTitle: 'Find The Right Course For You',
  searchPlaceholder: 'Search for courses, skills or topics…',
  searchButtonLabel: 'Search',
  categories: [
    { id: 'cat-all', label: 'All Courses', icon: 'book' },
    { id: 'cat-office', label: 'Office Apps', icon: 'monitor' },
    { id: 'cat-design', label: 'Graphic Design', icon: 'palette' },
    { id: 'cat-dev', label: 'Web & Coding', icon: 'code' },
    { id: 'cat-mkt', label: 'Digital Marketing', icon: 'megaphone' },
    { id: 'cat-hw', label: 'Hardware & IT', icon: 'cpu' },
  ],

  showFeatures: true,
  featuresTitle: 'Why Learners Choose Computer Training Land',
  features: [
    {
      id: 'feat-1',
      title: 'Experienced Instructors',
      description: 'Learn step-by-step from dedicated trainers with real lab and project experience.',
      icon: 'users',
    },
    {
      id: 'feat-2',
      title: 'Flexible Batch Schedules',
      description: 'Morning, afternoon, and evening class slots designed for students and professionals.',
      icon: 'clock',
    },
    {
      id: 'feat-3',
      title: 'Hands-on Lab Projects',
      description: 'Practice on individual workstations with real documents, designs, and assignments.',
      icon: 'layers',
    },
    {
      id: 'feat-4',
      title: 'Certificate of Completion',
      description: 'Receive verified individual certificates per completed course directly through your portal.',
      icon: 'award',
    },
  ],

  showCourses: true,
  coursesTitle: 'Popular Courses',
  coursesViewAllLabel: 'View all courses',
  courses: [
    {
      id: 'course-1',
      title: 'MS Office Application (Govt & Non-Govt)',
      category: 'Office Apps',
      tag: 'Popular',
      instructor: 'Nur Mohammad',
      rating: '4.9',
      studentsCount: '620+',
      duration: '3 Months',
      price: '৳3,500',
      oldPrice: '৳4,500',
      imageUrl: '',
      description: 'Complete Word, Excel, PowerPoint, Access, Bangla/English typing, and internet skills.',
      enrollHref: '#contact',
    },
    {
      id: 'course-2',
      title: 'Graphic Design Masterclass',
      category: 'Graphic Design',
      tag: 'Trending',
      instructor: 'Senior Design Trainer',
      rating: '4.9',
      studentsCount: '380+',
      duration: '3 Months',
      price: '৳5,000',
      oldPrice: '৳6,500',
      imageUrl: '',
      description: 'Logo, banner, social media post, print design, and freelancing portfolio in Photoshop & Illustrator.',
      enrollHref: '#contact',
    },
    {
      id: 'course-3',
      title: 'Web Design & Fundamentals',
      category: 'Web & Coding',
      tag: 'New Batch',
      instructor: 'IT Faculty Team',
      rating: '4.8',
      studentsCount: '240+',
      duration: '4 Months',
      price: '৳6,000',
      oldPrice: '৳7,500',
      imageUrl: '',
      description: 'Responsive HTML, CSS, JavaScript, and modern website building projects from scratch.',
      enrollHref: '#contact',
    },
    {
      id: 'course-4',
      title: 'Digital Marketing & Freelancing',
      category: 'Digital Marketing',
      tag: '',
      instructor: 'Marketing Mentor',
      rating: '4.8',
      studentsCount: '290+',
      duration: '2 Months',
      price: '৳4,500',
      oldPrice: '৳5,500',
      imageUrl: '',
      description: 'Social media marketing, ads management, SEO basics, and client project workflows.',
      enrollHref: '#contact',
    },
  ],

  showPackages: true,
  packagesTitle: 'Special Package Offers',
  packagesSubtitle:
    'Combine multiple courses in one value bundle and save more on your training fee with individual verified certificates for every completed course.',
  packagesHoverZoom: true,
  packages: [
    {
      id: 'pkg-starter',
      title: 'BASIC',
      badge: 'Starter',
      subtitle: 'Office Starter Package · MS Office Basics',
      duration: '3 Months',
      price: '৳3,500',
      oldPrice: '৳4,500',
      saveLabel: 'Save ৳1,000',
      features: [
        'MS Word, Excel, PowerPoint & Access',
        'Bangla & English Typing Practice',
        'Internet, Email & Printing Skills',
        'x: Graphic Design Masterclass',
        'x: Freelancing Portfolio Setup',
      ],
      imageUrl: '',
      featured: false,
      headerColorStart: '#00B4DB',
      headerColorEnd: '#0052D4',
      buttonColorStart: '#FF8A00',
      buttonColorEnd: '#E52E04',
      ctaLabel: 'ENROLL',
      ctaAction: 'contact',
      ctaUrl: '',
    },
    {
      id: 'pkg-combo',
      title: 'STANDARD',
      badge: 'Most Popular',
      subtitle: 'Complete Career Combo · Most Popular',
      duration: '6 Months',
      price: '৳7,500',
      oldPrice: '৳10,500',
      saveLabel: 'Save ৳3,000',
      features: [
        'Govt & Non-Govt MS Office Application',
        'Graphic Design (Photoshop & Illustrator)',
        'Real Lab Portfolio & Exam Preparation',
        'Individual Verified Certificates',
        'x: Live Client Project Mentorship',
      ],
      imageUrl: '',
      featured: true,
      headerColorStart: '#FF8A00',
      headerColorEnd: '#E52E04',
      buttonColorStart: '#FF8A00',
      buttonColorEnd: '#E52E04',
      ctaLabel: 'ENROLL',
      ctaAction: 'contact',
      ctaUrl: '',
    },
    {
      id: 'pkg-freelance',
      title: 'PRO',
      badge: 'Best Value',
      subtitle: 'Digital Freelancer Pack · Complete Career',
      duration: '6 Months',
      price: '৳8,500',
      oldPrice: '৳12,000',
      saveLabel: 'Save ৳3,500',
      features: [
        'Graphic Design Masterclass',
        'Digital Marketing & Social Media Ads',
        'Basic Web Design & Portfolio Setup',
        'Individual Verified Certificates',
        'Live Client Project Mentorship',
      ],
      imageUrl: '',
      featured: false,
      headerColorStart: '#C84B9E',
      headerColorEnd: '#6A0572',
      buttonColorStart: '#FF8A00',
      buttonColorEnd: '#E52E04',
      ctaLabel: 'ENROLL',
      ctaAction: 'contact',
      ctaUrl: '',
    },
  ],

  sectionStyles: {
    header: { bgColor: '', textColor: '' },
    hero: { bgColor: '', bgGradientEnd: '', textColor: '' },
    partners: { bgColor: '', textColor: '' },
    search: { bgColor: '', textColor: '' },
    features: { bgColor: '', textColor: '' },
    courses: { bgColor: '', textColor: '' },
    packages: { bgColor: '', textColor: '' },
    banner: { bgColor: '', bgGradientEnd: '', textColor: '' },
    testimonials: { bgColor: '', textColor: '' },
    newsletter: { bgColor: '', textColor: '' },
    certVerify: { bgColor: '', textColor: '' },
    contactPage: { bgColor: '', textColor: '' },
    footer: { bgColor: '', textColor: '' },
  },

  fontSizes: { ...DEFAULT_LANDING_FONT_SIZES },

  showBanner: true,
  bannerTitle: 'Ready to Start Your Next Course?',
  bannerSubtitle:
    'Join our upcoming batch or sign in to the Student & Teacher Portal to track attendance, receipts, quizzes, and certificates.',
  bannerCtaLabel: 'Open Login Portal',
  bannerCtaAction: 'login',
  bannerCtaUrl: '',
  bannerImageUrl: '',

  showTestimonials: true,
  testimonialsTitle: 'What Our Learners Say',
  testimonials: [
    {
      id: 'test-1',
      name: 'Mehedi Hasan',
      role: 'MS Office Graduate',
      quote:
        'Every class had full practical lab time. I passed my office typing and Excel test comfortably and received my certificate right in the portal.',
      rating: 5,
      avatarUrl: '',
    },
    {
      id: 'test-2',
      name: 'Sadia Afrin',
      role: 'Graphic Design Student',
      quote:
        'The instructors explain Photoshop and Illustrator clearly with real client-style assignments. My portfolio helped me land my first freelance work.',
      rating: 5,
      avatarUrl: '',
    },
    {
      id: 'test-3',
      name: 'Rakibul Islam',
      role: 'Govt MS Office Batch',
      quote:
        'Tracking attendance, payment receipts, quizzes, and downloading my verified certificate online makes Computer Training Land very organized.',
      rating: 5,
      avatarUrl: '',
    },
  ],

  showNewsletter: true,
  newsletterTitle: 'Stay Ahead. Get Batch Updates.',
  newsletterSubtitle:
    'Leave your email to receive new batch schedules, admission notices, and seminar updates.',
  newsletterPlaceholder: 'Enter your email address',
  newsletterButtonLabel: 'Notify Me',
  newsletterSuccessText: 'Thank you! We have noted your email for upcoming batch updates.',

  showCertVerify: true,
  certVerifyEnabled: true,
  certVerifyTitle: 'Verify a Certificate',
  certVerifySubtitle:
    'Enter the Certificate Number printed on any Computer Training Land certificate to confirm its authenticity.',
  certVerifyPlaceholder: 'e.g. CTL-2026-001',
  certVerifyStudentIdPlaceholder: 'Student ID (optional)',
  certVerifyButtonLabel: 'Verify Certificate',
  certVerifyShowGrade: true,
  certVerifyShowDates: true,
  certVerifyShowPhoto: true,

  contactPageEnabled: true,
  contactPageTitle: 'Computer Training Land',
  contactPageSubtitle: 'Skill Development & IT Training Institute · Dinajpur',
  contactPageAddress:
    'ঠিকানা: নিমনগর ফুলবাড়ী বাস স্ট্যান্ড (ডাচ্ বাংলা ব্যাংক এটিএম বুথের পিছনে), সদর, দিনাজপুর।',
  contactPageHours: 'Saturday – Thursday · 9:00 AM – 8:00 PM',
  contactPageEmail: 'nurmohammadbd2016@gmail.com',
  contactPagePhones: ['01762794404', '01521551330'],
  contactPageMapUrl: '',
  contactPageNote:
    'For admission, batch timing, or package enrollment details, call us directly or send a message on WhatsApp.',
  contactPageShowInquiryBanner: true,

  footerDescription:
    'Practical computer education, government-registered training, and verified skill certification in Dinajpur.',
  footerAddress: 'Computer Training Land, Dinajpur, Bangladesh',
  footerPhone: '+880 1XXX-XXXXXX',
  footerEmail: 'nurmohammadbd2016@gmail.com',
  footerCopyright: `© ${new Date().getFullYear()} Computer Training Land. All rights reserved.`,
  facebookUrl: '',
  youtubeUrl: '',
  whatsappNumber: '',
  footerColumns: [
    {
      id: 'col-explore',
      title: 'Explore',
      links: [
        { id: 'f-1', label: 'All Courses', href: '#courses' },
        { id: 'f-2', label: 'Why Choose Us', href: '#why' },
        { id: 'f-3', label: 'Student Reviews', href: '#testimonials' },
      ],
    },
    {
      id: 'col-portals',
      title: 'Portals',
      links: [
        { id: 'f-4', label: 'Student Portal', href: 'login' },
        { id: 'f-5', label: 'Teacher Portal', href: 'login' },
        { id: 'f-6', label: 'Admin Login', href: 'login' },
      ],
    },
    {
      id: 'col-contact',
      title: 'Institute',
      links: [
        { id: 'f-7', label: 'Admission Updates', href: '#contact' },
        { id: 'f-8', label: 'Verify Certificate', href: 'login' },
      ],
    },
  ],

  updatedAt: '',
};

export const DEFAULT_HERO_GIRL_IMAGE = heroStudentAnimatedImg;

export const ALT_HERO_GIRL_IMAGE = heroGirlAnimatedImg;

const LEGACY_HERO_PATHS = new Set([
  '/src/assets/images/login_desk_illustration_1797912326567.jpg',
  '/src/assets/images/hero_student_animated_1798294479766.jpg',
]);

const LEGACY_ALT_HERO_PATH = '/src/assets/images/hero_girl_animated_1798294641909.jpg';

export const LANDING_BN_TEXT_MAP: Record<string, string> = {
  // Nav & common
  'Computer Training Land': 'কম্পিউটার ট্রেনিং ল্যান্ড',
  'Login': 'লগইন',
  'Courses': 'কোর্সসমূহ',
  'Why Us': 'কেন আমরা',
  'Reviews': 'মতামত',
  'Contact': 'যোগাযোগ',
  // Hero
  'Learn · Practice · Get Certified': 'শিখুন · চর্চা করুন · সনদ অর্জন করুন',
  'Develop Your Skills In A': 'নতুন ও কার্যকর উপায়ে আপনার',
  'Practical & Career-Ready': 'দক্ষতা ও ক্যারিয়ার',
  'Way': 'গড়ে তুলুন',
  'Hands-on computer training, government-registered MS Office batches, graphic design, and IT skill development taught by experienced instructors in Dinajpur.':
    'দিনাজপুরে অভিজ্ঞ প্রশিক্ষকদের তত্ত্বাবধানে হাতে-কলমে কম্পিউটার প্রশিক্ষণ, সরকারি নিবন্ধিত এমএস অফিস ব্যাচ, গ্রাফিক ডিজাইন ও আধুনিক আইটি স্কিল ডেভেলপমেন্ট।',
  'Explore Courses': 'কোর্স দেখুন',
  'Student & Staff Login': 'শিক্ষার্থী ও স্টাফ লগইন',
  'Verified Certificates': 'যাচাইকৃত সনদপত্র',
  'Hands-on Lab Practice': 'হাতে-কলমে ল্যাব প্র্যাকটিস',
  'Flexible Morning & Evening Batches': 'সকাল ও সন্ধ্যার সুবিধা মতো ব্যাচ',
  'Practical Courses': 'ব্যবহারিক কোর্স',
  'Trained Students': 'প্রশিক্ষিত শিক্ষার্থী',
  'Student reviews': 'শিক্ষার্থীদের রিভিউ',
  'Student feedback across batches': 'শিক্ষার্থীদের মতামত',
  // Partners & Search
  'Skills & tools you master here': 'যেসব দক্ষতা ও টুলস এখানে শিখবেন',
  'Find The Right Course For You': 'আপনার জন্য সঠিক কোর্সটি খুঁজুন',
  'Search for courses, skills or topics…': 'কোর্স, স্কিল বা বিষয় খুঁজুন…',
  'Search': 'খুঁজুন',
  'All Courses': 'সব কোর্স',
  'Office Apps': 'অফিস অ্যাপস',
  'Graphic Design': 'গ্রাফিক ডিজাইন',
  'Web & Coding': 'ওয়েব ও কোডিং',
  'Digital Marketing': 'ডিজিটাল মার্কেটিং',
  'Hardware & IT': 'হার্ডওয়্যার ও আইটি',
  // Why Choose Us
  'Why Learners Choose Computer Training Land': 'কেন শিক্ষার্থীরা কম্পিউটার ট্রেনিং ল্যান্ড বেছে নেন',
  'Experienced Instructors': 'অভিজ্ঞ প্রশিক্ষক',
  'Learn step-by-step from dedicated trainers with real lab and project experience.':
    'বাস্তব ল্যাব ও প্রজেক্ট অভিজ্ঞতাসম্পন্ন প্রশিক্ষকদের কাছ থেকে ধাপে ধাপে শিখুন।',
  'Flexible Batch Schedules': 'সুবিধাজনক ব্যাচ সময়সূচি',
  'Morning, afternoon, and evening class slots designed for students and professionals.':
    'শিক্ষার্থী ও চাকরিজীবীদের জন্য সকাল, দুপুর ও সন্ধ্যার সুবিধাজনক ক্লাস সময়সূচি।',
  'Hands-on Lab Projects': 'হাতে-কলমে ল্যাব প্রজেক্ট',
  'Practice on individual workstations with real documents, designs, and assignments.':
    'আলাদা কম্পিউটারে বাস্তব ডকুমেন্ট, ডিজাইন ও অ্যাসাইনমেন্ট নিয়ে চর্চা করুন।',
  'Certificate of Completion': 'কোর্স সমাপ্তির সনদপত্র',
  'Receive verified individual certificates per completed course directly through your portal.':
    'সম্পন্ন প্রতিটি কোর্সের জন্য পোর্টাল থেকে আলাদা যাচাইকৃত সনদপত্র সংগ্রহ করুন।',
  // Courses
  'Popular Courses': 'জনপ্রিয় কোর্সসমূহ',
  'View all courses': 'সব কোর্স দেখুন',
  'Popular': 'জনপ্রিয়',
  'Trending': 'ট্রেন্ডিং',
  'New Batch': 'নতুন ব্যাচ',
  'MS Office Application (Govt & Non-Govt)': 'এমএস অফিস অ্যাপ্লিকেশন (সরকারি ও বেসরকারি)',
  'Complete Word, Excel, PowerPoint, Access, Bangla/English typing, and internet skills.':
    'ওয়ার্ড, এক্সেল, পাওয়ারপয়েন্ট, অ্যাক্সেস, বাংলা ও ইংরেজি টাইপিং এবং ইন্টারনেটের পূর্ণাঙ্গ প্রশিক্ষণ।',
  'Graphic Design Masterclass': 'গ্রাফিক ডিজাইন মাস্টারক্লাস',
  'Logo, banner, social media post, print design, and freelancing portfolio in Photoshop & Illustrator.':
    'ফটোশপ ও ইলাস্ট্রেটরে লোগো, ব্যানার, সোশ্যাল মিডিয়া পোস্ট, প্রিন্ট ডিজাইন ও ফ্রিল্যান্সিং পোর্টফোলিও।',
  'Web Design & Fundamentals': 'ওয়েব ডিজাইন ও ফান্ডামেন্টালস',
  'Responsive HTML, CSS, JavaScript, and modern website building projects from scratch.':
    'শুরু থেকে রেসপনসিভ এইচটিএমএল, সিএসএস, জাভাস্ক্রিপ্ট ও আধুনিক ওয়েবসাইট তৈরির প্রজেক্ট।',
  'Digital Marketing & Freelancing': 'ডিজিটাল মার্কেটিং ও ফ্রিল্যান্সিং',
  'Social media marketing, ads management, SEO basics, and client project workflows.':
    'সোশ্যাল মিডিয়া মার্কেটিং, অ্যাডস ম্যানেজমেন্ট, এসইও বেসিক এবং ক্লায়েন্ট প্রজেক্ট ওয়ার্কফ্লো।',
  '2 Months': '২ মাস',
  '3 Months': '৩ মাস',
  '4 Months': '৪ মাস',
  'Senior Design Trainer': 'সিনিয়র ডিজাইন প্রশিক্ষক',
  'IT Faculty Team': 'আইটি ফ্যাকাল্টি টিম',
  'Marketing Mentor': 'মার্কেটিং মেন্টর',
  // Banner
  'Ready to Start Your Next Course?': 'আপনার পরবর্তী কোর্স শুরু করতে প্রস্তুত?',
  'Join our upcoming batch or sign in to the Student & Teacher Portal to track attendance, receipts, quizzes, and certificates.':
    'আগামী ব্যাচে ভর্তি হোন অথবা উপস্থিতি, ফি রসিদ, কুইজ ও সনদপত্র দেখতে শিক্ষার্থী ও শিক্ষক পোর্টালে লগইন করুন।',
  'Open Login Portal': 'লগইন পোর্টালে যান',
  // Testimonials
  'What Our Learners Say': 'আমাদের শিক্ষার্থীরা যা বলেন',
  'MS Office Graduate': 'এমএস অফিস গ্র্যাজুয়েট',
  'Every class had full practical lab time. I passed my office typing and Excel test comfortably and received my certificate right in the portal.':
    'প্রতিটি ক্লাসেই হাতে-কলমে ল্যাব প্র্যাকটিসের সুযোগ ছিল। আমি সহজেই টাইপিং ও এক্সেল পরীক্ষায় উত্তীর্ণ হয়েছি এবং পোর্টাল থেকেই সনদপত্র পেয়েছি।',
  'Graphic Design Student': 'গ্রাফিক ডিজাইন শিক্ষার্থী',
  'The instructors explain Photoshop and Illustrator clearly with real client-style assignments. My portfolio helped me land my first freelance work.':
    'প্রশিক্ষকেরা বাস্তব ক্লায়েন্ট অ্যাসাইনমেন্টের মাধ্যমে ফটোশপ ও ইলাস্ট্রেটর খুব সহজে বোঝান। আমার পোর্টফোলিও দিয়েই প্রথম ফ্রিল্যান্স কাজ পেয়েছি।',
  'Govt MS Office Batch': 'সরকারি এমএস অফিস ব্যাচ',
  'Tracking attendance, payment receipts, quizzes, and downloading my verified certificate online makes Computer Training Land very organized.':
    'অনলাইনে উপস্থিতি, ফি রসিদ, কুইজ এবং যাচাইকৃত সনদপত্র ডাউনলোডের সুবিধা কম্পিউটার ট্রেনিং ল্যান্ডকে অত্যন্ত সুশৃঙ্খল করেছে।',
  // Newsletter & Footer
  'Stay Ahead. Get Batch Updates.': 'এগিয়ে থাকুন। নতুন ব্যাচের তথ্য পান।',
  'Leave your email to receive new batch schedules, admission notices, and seminar updates.':
    'নতুন ব্যাচের সময়সূচি, ভর্তি বিজ্ঞপ্তি ও সেমিনারের আপডেট পেতে আপনার ইমেইল লিখুন।',
  'Enter your email address': 'আপনার ইমেইল ঠিকানা লিখুন',
  'Notify Me': 'আপডেট নিন',
  'Thank you! We have noted your email for upcoming batch updates.':
    'ধন্যবাদ! আগামী ব্যাচের আপডেটের জন্য আপনার ইমেইল সংরক্ষণ করা হয়েছে।',
  'Practical computer education, government-registered training, and verified skill certification in Dinajpur.':
    'দিনাজপুরে ব্যবহারিক কম্পিউটার শিক্ষা, সরকারি নিবন্ধিত প্রশিক্ষণ এবং যাচাইকৃত দক্ষতা সনদপত্র।',
  'Computer Training Land, Dinajpur, Bangladesh': 'কম্পিউটার ট্রেনিং ল্যান্ড, দিনাজপুর, বাংলাদেশ',
  'Explore': 'অন্বেষণ করুন',
  'Why Choose Us': 'কেন আমাদের বেছে নেবেন',
  'Student Reviews': 'শিক্ষার্থীদের মতামত',
  'Portals': 'পোর্টালসমূহ',
  'Student Portal': 'শিক্ষার্থী পোর্টাল',
  'Teacher Portal': 'শিক্ষক পোর্টাল',
  'Admin Login': 'অ্যাডমিন লগইন',
  'Institute': 'প্রতিষ্ঠান',
  'Admission Updates': 'ভর্তি আপডেট',
  'Verify Certificate': 'সনদ যাচাই',
};

export function translateLandingText(
  text: string,
  lang: 'en' | 'bn',
  bnOverride?: string
): string {
  if (lang !== 'bn') return text;
  if (bnOverride && bnOverride.trim()) return bnOverride.trim();
  const key = String(text || '').trim();
  return LANDING_BN_TEXT_MAP[key] || text;
}

/**
 * Safely merges a partial/untrusted config object with DEFAULT_LANDING_CONFIG.
 */
export function normalizeLandingConfig(raw: unknown): LandingPageConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_LANDING_CONFIG;
  }
  const obj = raw as Partial<LandingPageConfig>;
  const rawHeroUrl = typeof obj.heroImageUrl === 'string' ? obj.heroImageUrl : '';
  const heroImageUrl =
    !rawHeroUrl || LEGACY_HERO_PATHS.has(rawHeroUrl)
      ? DEFAULT_HERO_GIRL_IMAGE
      : rawHeroUrl === LEGACY_ALT_HERO_PATH
      ? ALT_HERO_GIRL_IMAGE
      : rawHeroUrl;
  return {
    ...DEFAULT_LANDING_CONFIG,
    ...obj,
    heroImageUrl,
    heroImageStyle:
      obj.heroImageStyle === 'card' ||
      obj.heroImageStyle === 'circle' ||
      obj.heroImageStyle === 'plain' ||
      obj.heroImageStyle === 'none'
        ? obj.heroImageStyle
        : 'blob',
    heroImageFit: obj.heroImageFit === 'cover' ? 'cover' : 'contain',
    heroAnimationEnabled:
      typeof obj.heroAnimationEnabled === 'boolean' ? obj.heroAnimationEnabled : true,
    bnOverrides:
      obj.bnOverrides && typeof obj.bnOverrides === 'object' ? obj.bnOverrides : {},
    navLinks: Array.isArray(obj.navLinks) ? obj.navLinks : DEFAULT_LANDING_CONFIG.navLinks,
    heroTrustPoints: Array.isArray(obj.heroTrustPoints)
      ? obj.heroTrustPoints
      : DEFAULT_LANDING_CONFIG.heroTrustPoints,
    heroStats: Array.isArray(obj.heroStats) ? obj.heroStats : DEFAULT_LANDING_CONFIG.heroStats,
    partners: Array.isArray(obj.partners) ? obj.partners : DEFAULT_LANDING_CONFIG.partners,
    categories: Array.isArray(obj.categories)
      ? obj.categories
      : DEFAULT_LANDING_CONFIG.categories,
    features: Array.isArray(obj.features) ? obj.features : DEFAULT_LANDING_CONFIG.features,
    courses: Array.isArray(obj.courses) ? obj.courses : DEFAULT_LANDING_CONFIG.courses,
    showPackages:
      typeof obj.showPackages === 'boolean' ? obj.showPackages : true,
    packagesHoverZoom:
      typeof obj.packagesHoverZoom === 'boolean' ? obj.packagesHoverZoom : true,
    packages: Array.isArray(obj.packages)
      ? obj.packages.map((p, idx) => ({
          id: typeof p?.id === 'string' && p.id ? p.id : `pkg-${idx + 1}`,
          title: String(p?.title || 'Package Offer'),
          badge: String(p?.badge || ''),
          subtitle: String(p?.subtitle || ''),
          duration: String(p?.duration || ''),
          price: String(p?.price || ''),
          oldPrice: String(p?.oldPrice || ''),
          saveLabel: String(p?.saveLabel || ''),
          features: Array.isArray(p?.features) ? p.features.map((f) => String(f || '')) : [],
          imageUrl: String(p?.imageUrl || ''),
          featured: Boolean(p?.featured),
          headerColorStart: typeof p?.headerColorStart === 'string' ? p.headerColorStart : '',
          headerColorEnd: typeof p?.headerColorEnd === 'string' ? p.headerColorEnd : '',
          buttonColorStart: typeof p?.buttonColorStart === 'string' ? p.buttonColorStart : '',
          buttonColorEnd: typeof p?.buttonColorEnd === 'string' ? p.buttonColorEnd : '',
          ctaLabel: String(p?.ctaLabel || 'ENROLL'),
          ctaAction:
            p?.ctaAction === 'login' || p?.ctaAction === 'whatsapp' || p?.ctaAction === 'url'
              ? p.ctaAction
              : 'contact',
          ctaUrl: String(p?.ctaUrl || ''),
        }))
      : DEFAULT_LANDING_CONFIG.packages,
    sectionStyles: {
      ...DEFAULT_LANDING_CONFIG.sectionStyles,
      ...(obj.sectionStyles && typeof obj.sectionStyles === 'object'
        ? Object.keys(DEFAULT_LANDING_CONFIG.sectionStyles).reduce(
            (acc, key) => {
              const k = key as keyof LandingSectionStyles;
              const incoming = (obj.sectionStyles as Partial<LandingSectionStyles>)[k];
              if (incoming && typeof incoming === 'object') {
                acc[k] = {
                  bgColor: typeof incoming.bgColor === 'string' ? incoming.bgColor : '',
                  ...(k === 'hero' || k === 'banner'
                    ? {
                        bgGradientEnd:
                          typeof incoming.bgGradientEnd === 'string'
                            ? incoming.bgGradientEnd
                            : '',
                      }
                    : {}),
                  textColor: typeof incoming.textColor === 'string' ? incoming.textColor : '',
                };
              } else {
                acc[k] = { ...DEFAULT_LANDING_CONFIG.sectionStyles[k] };
              }
              return acc;
            },
            {} as LandingSectionStyles
          )
        : {}),
    },
    fontSizes: normalizeFontSizes(obj.fontSizes),
    testimonials: Array.isArray(obj.testimonials)
      ? obj.testimonials
      : DEFAULT_LANDING_CONFIG.testimonials,
    showCertVerify:
      typeof obj.showCertVerify === 'boolean' ? obj.showCertVerify : true,
    certVerifyEnabled:
      typeof obj.certVerifyEnabled === 'boolean' ? obj.certVerifyEnabled : true,
    certVerifyShowGrade:
      typeof obj.certVerifyShowGrade === 'boolean' ? obj.certVerifyShowGrade : true,
    certVerifyShowDates:
      typeof obj.certVerifyShowDates === 'boolean' ? obj.certVerifyShowDates : true,
    certVerifyShowPhoto:
      typeof obj.certVerifyShowPhoto === 'boolean' ? obj.certVerifyShowPhoto : true,
    contactPageEnabled:
      typeof obj.contactPageEnabled === 'boolean' ? obj.contactPageEnabled : true,
    contactPageTitle:
      typeof obj.contactPageTitle === 'string' && obj.contactPageTitle.trim()
        ? obj.contactPageTitle
        : DEFAULT_LANDING_CONFIG.contactPageTitle,
    contactPageSubtitle:
      typeof obj.contactPageSubtitle === 'string'
        ? obj.contactPageSubtitle
        : DEFAULT_LANDING_CONFIG.contactPageSubtitle,
    contactPageAddress:
      typeof obj.contactPageAddress === 'string'
        ? obj.contactPageAddress
        : DEFAULT_LANDING_CONFIG.contactPageAddress,
    contactPageHours:
      typeof obj.contactPageHours === 'string'
        ? obj.contactPageHours
        : DEFAULT_LANDING_CONFIG.contactPageHours,
    contactPageEmail:
      typeof obj.contactPageEmail === 'string'
        ? obj.contactPageEmail
        : DEFAULT_LANDING_CONFIG.contactPageEmail,
    contactPagePhones: Array.isArray(obj.contactPagePhones)
      ? obj.contactPagePhones.map((p) => String(p || '').trim()).filter(Boolean)
      : DEFAULT_LANDING_CONFIG.contactPagePhones,
    contactPageMapUrl:
      typeof obj.contactPageMapUrl === 'string' ? obj.contactPageMapUrl : '',
    contactPageNote:
      typeof obj.contactPageNote === 'string'
        ? obj.contactPageNote
        : DEFAULT_LANDING_CONFIG.contactPageNote,
    contactPageShowInquiryBanner:
      typeof obj.contactPageShowInquiryBanner === 'boolean'
        ? obj.contactPageShowInquiryBanner
        : true,
    footerColumns: Array.isArray(obj.footerColumns)
      ? obj.footerColumns
      : DEFAULT_LANDING_CONFIG.footerColumns,
  };
}

export function loadLandingConfigLocal(): LandingPageConfig {
  try {
    const raw = localStorage.getItem(LANDING_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_LANDING_CONFIG;
    return normalizeLandingConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_LANDING_CONFIG;
  }
}

export function saveLandingConfigLocal(config: LandingPageConfig): void {
  try {
    localStorage.setItem(LANDING_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function resetLandingConfigLocal(): LandingPageConfig {
  try {
    localStorage.removeItem(LANDING_CONFIG_STORAGE_KEY);
  } catch {
    // ignore
  }
  return DEFAULT_LANDING_CONFIG;
}
