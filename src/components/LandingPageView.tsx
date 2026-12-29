import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Check,
  Clock,
  Code2,
  Cpu,
  Globe,
  Laptop,
  Layers,
  Loader2,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Monitor,
  Moon,
  Palette,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { LanguageToggle, useLanguage } from '../i18n/LanguageContext';
import { verifyCertificateFromGas, type VerifiedCertificateInfo } from '../services/gasApi';
import { BRAND_LOGO_URL } from '../utils/image';
import {
  DEFAULT_HERO_GIRL_IMAGE,
  getLandingFontSizeAttrs,
  type LandingCategoryItem,
  type LandingCourseItem,
  type LandingFeatureItem,
  type LandingPackageItem,
  type LandingPageConfig,
  type LandingSectionStyle,
} from '../utils/landingConfig';
import { getTranslatedConfig, uiLabel } from '../utils/landingTranslations';
import { ContactPageView, type ContactInterest } from './ContactPageView';

function CategoryIcon({
  icon,
  className = 'w-5 h-5',
}: {
  icon: LandingCategoryItem['icon'];
  className?: string;
}) {
  switch (icon) {
    case 'monitor':
      return <Monitor className={className} />;
    case 'palette':
      return <Palette className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'megaphone':
      return <Megaphone className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    default:
      return <BookOpen className={className} />;
  }
}

function FeatureIcon({
  icon,
  className = 'w-5 h-5',
}: {
  icon: LandingFeatureItem['icon'];
  className?: string;
}) {
  switch (icon) {
    case 'clock':
      return <Clock className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'laptop':
      return <Laptop className={className} />;
    case 'check':
      return <Check className={className} />;
    case 'globe':
      return <Globe className={className} />;
    default:
      return <Users className={className} />;
  }
}

const COURSE_THUMB_GRADIENTS = [
  'linear-gradient(135deg, #312E81 0%, #4F46E5 55%, #7C3AED 100%)',
  'linear-gradient(135deg, #0F172A 0%, #1E3A8A 55%, #2563EB 100%)',
  'linear-gradient(135deg, #064E3B 0%, #047857 55%, #0D9488 100%)',
  'linear-gradient(135deg, #4C1D95 0%, #6D28D9 55%, #A855F7 100%)',
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(91, 61, 245, ${alpha})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function isValidHex(hex?: string): boolean {
  return !!hex && /^#[0-9a-fA-F]{3,6}$/.test(hex.trim());
}

function resolveSectionTheme(st?: LandingSectionStyle, allowGradient = false) {
  const bg = st?.bgColor?.trim() || '';
  const gradEnd = allowGradient ? st?.bgGradientEnd?.trim() || '' : '';
  const txt = st?.textColor?.trim() || '';
  const hasBg = isValidHex(bg);
  const hasText = isValidHex(txt);
  const style: React.CSSProperties = {};
  if (hasBg) {
    if (isValidHex(gradEnd)) {
      style.background = `linear-gradient(125deg, ${bg} 0%, ${gradEnd} 100%)`;
    } else {
      style.backgroundColor = bg;
    }
  }
  if (hasText) {
    style.color = txt;
  }
  return {
    style: hasBg || hasText ? style : undefined,
    hasBg,
    hasText,
    textColor: hasText ? txt : undefined,
    mutedColor: hasText ? hexToRgba(txt, 0.76) : undefined,
  };
}

export function LandingPageView({
  config: rawConfig,
  darkMode,
  onToggleTheme,
  onOpenLogin,
  webAppUrl = '',
  isPreview = false,
}: {
  config: LandingPageConfig;
  darkMode: boolean;
  onToggleTheme: () => void;
  onOpenLogin: () => void;
  webAppUrl?: string;
  isPreview?: boolean;
}) {
  const { lang } = useLanguage();
  const config = useMemo(() => {
    const translated = getTranslatedConfig(rawConfig, lang);
    if (lang === 'bn' && rawConfig.bnOverrides) {
      const ov = rawConfig.bnOverrides;
      return {
        ...translated,
        ...(ov.brandName ? { brandName: ov.brandName } : {}),
        ...(ov.loginButtonLabel ? { loginButtonLabel: ov.loginButtonLabel } : {}),
        ...(ov.heroKicker ? { heroKicker: ov.heroKicker } : {}),
        ...(ov.heroTitleStart ? { heroTitleStart: ov.heroTitleStart } : {}),
        ...(ov.heroTitleHighlight ? { heroTitleHighlight: ov.heroTitleHighlight } : {}),
        ...(ov.heroTitleEnd ? { heroTitleEnd: ov.heroTitleEnd } : {}),
        ...(ov.heroSubtitle ? { heroSubtitle: ov.heroSubtitle } : {}),
        ...(ov.heroPrimaryCtaLabel ? { heroPrimaryCtaLabel: ov.heroPrimaryCtaLabel } : {}),
        ...(ov.heroSecondaryCtaLabel ? { heroSecondaryCtaLabel: ov.heroSecondaryCtaLabel } : {}),
        ...(ov.heroRatingLabel ? { heroRatingLabel: ov.heroRatingLabel } : {}),
        ...(ov.partnersLabel ? { partnersLabel: ov.partnersLabel } : {}),
        ...(ov.searchSectionTitle ? { searchSectionTitle: ov.searchSectionTitle } : {}),
        ...(ov.searchPlaceholder ? { searchPlaceholder: ov.searchPlaceholder } : {}),
        ...(ov.searchButtonLabel ? { searchButtonLabel: ov.searchButtonLabel } : {}),
        ...(ov.featuresTitle ? { featuresTitle: ov.featuresTitle } : {}),
        ...(ov.coursesTitle ? { coursesTitle: ov.coursesTitle } : {}),
        ...(ov.coursesViewAllLabel ? { coursesViewAllLabel: ov.coursesViewAllLabel } : {}),
        ...(ov.bannerTitle ? { bannerTitle: ov.bannerTitle } : {}),
        ...(ov.bannerSubtitle ? { bannerSubtitle: ov.bannerSubtitle } : {}),
        ...(ov.bannerCtaLabel ? { bannerCtaLabel: ov.bannerCtaLabel } : {}),
        ...(ov.testimonialsTitle ? { testimonialsTitle: ov.testimonialsTitle } : {}),
        ...(ov.newsletterTitle ? { newsletterTitle: ov.newsletterTitle } : {}),
        ...(ov.newsletterSubtitle ? { newsletterSubtitle: ov.newsletterSubtitle } : {}),
        ...(ov.newsletterPlaceholder ? { newsletterPlaceholder: ov.newsletterPlaceholder } : {}),
        ...(ov.newsletterButtonLabel ? { newsletterButtonLabel: ov.newsletterButtonLabel } : {}),
        ...(ov.newsletterSuccessText ? { newsletterSuccessText: ov.newsletterSuccessText } : {}),
        ...(ov.footerDescription ? { footerDescription: ov.footerDescription } : {}),
        ...(ov.footerAddress ? { footerAddress: ov.footerAddress } : {}),
        ...(ov.footerCopyright ? { footerCopyright: ov.footerCopyright } : {}),
      };
    }
    return translated;
  }, [rawConfig, lang]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState('');
  const [searchApplied, setSearchApplied] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<LandingCourseItem | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [email, setEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);

  // Dedicated Contact CTL page state
  const [activePage, setActivePage] = useState<'home' | 'contact'>(() => {
    if (!isPreview && typeof window !== 'undefined' && window.location.hash === '#contact-page') {
      return 'contact';
    }
    return 'home';
  });
  const [contactInterest, setContactInterest] = useState<ContactInterest | null>(null);

  useEffect(() => {
    if (isPreview) return;
    const onHash = () => {
      if (window.location.hash === '#contact-page') {
        setActivePage('contact');
      } else if (window.location.hash === '' || window.location.hash === '#top') {
        setActivePage('home');
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [isPreview]);

  // Verify Certificate state
  const [verifyCertNo, setVerifyCertNo] = useState('');
  const [verifyStudentId, setVerifyStudentId] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    found: boolean;
    disabled?: boolean;
    locked?: boolean;
    message?: string;
    certificate?: VerifiedCertificateInfo;
  } | null>(null);

  const accent = /^#[0-9a-fA-F]{3,6}$/.test(config.accentColor)
    ? config.accentColor
    : '#5B3DF5';
  const accentSoft = hexToRgba(accent, 0.1);
  const accentMid = hexToRgba(accent, 0.18);
  const accentShadow = hexToRgba(accent, 0.28);
  const logoSrc = config.brandLogoUrl.trim() || BRAND_LOGO_URL;
  const heroImgSrc = config.heroImageUrl.trim() || DEFAULT_HERO_GIRL_IMAGE;
  const heroStyle = config.heroImageStyle || 'blob';
  const heroFitClass = config.heroImageFit === 'cover' ? 'object-cover object-top' : 'object-contain object-bottom';
  const animateHero = config.heroAnimationEnabled !== false;

  const filteredCourses = useMemo(() => {
    const q = searchApplied.trim().toLowerCase();
    return config.courses.filter((course) => {
      const catOk =
        activeCategory === 'ALL' ||
        course.category.trim().toLowerCase() === activeCategory.trim().toLowerCase();
      if (!catOk) return false;
      if (!q) return true;
      return (
        course.title.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q) ||
        course.description.toLowerCase().includes(q) ||
        course.instructor.toLowerCase().includes(q)
      );
    });
  }, [config.courses, activeCategory, searchApplied]);

  const visibleCourses = showAllCourses ? filteredCourses : filteredCourses.slice(0, 8);

  function markBroken(key: string) {
    setBrokenImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }

  function scrollToId(id: string) {
    if (isPreview) return;
    const clean = id.replace(/^#/, '');
    const el = document.getElementById(clean);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setMobileMenuOpen(false);
  }

  function openContactPage(interest?: ContactInterest | null) {
    setContactInterest(interest || null);
    setActivePage('contact');
    setMobileMenuOpen(false);
    if (!isPreview && typeof window !== 'undefined') {
      if (window.location.hash !== '#contact-page') {
        window.history.pushState(null, '', '#contact-page');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function closeContactPage() {
    setActivePage('home');
    setContactInterest(null);
    if (!isPreview && typeof window !== 'undefined') {
      if (window.location.hash === '#contact-page') {
        window.history.pushState(null, '', window.location.pathname + window.location.search);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function triggerAction(
    action: 'courses' | 'login' | 'contact' | 'url' | string,
    customUrl?: string,
    interest?: ContactInterest | null
  ) {
    if (isPreview && action === 'login') return;
    if (action === 'login') {
      onOpenLogin();
      return;
    }
    if (action === 'courses' || action === '#courses') {
      scrollToId('courses');
      return;
    }
    if (action === 'contact' || action === '#contact' || action === '#contact-page') {
      if (config.contactPageEnabled !== false) {
        openContactPage(interest);
      } else {
        scrollToId('contact');
      }
      return;
    }
    const target = action === 'url' ? String(customUrl || '').trim() : String(action || '').trim();
    if (!target) return;
    if (target.startsWith('#')) {
      scrollToId(target);
      return;
    }
    if (target.startsWith('tel:') || target.startsWith('mailto:')) {
      window.location.href = target;
      return;
    }
    if (/^https?:\/\//i.test(target)) {
      window.location.href = target;
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSearchApplied(searchDraft);
    setShowAllCourses(true);
    scrollToId('courses');
  }

  function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setNewsletterError(uiLabel(lang, 'invalidEmail'));
      return;
    }
    setNewsletterError('');
    try {
      const prevRaw = localStorage.getItem('ctl_newsletter_emails');
      const list = prevRaw ? (JSON.parse(prevRaw) as Array<{ email: string; at: string }>) : [];
      if (Array.isArray(list) && !list.some((item) => item.email.toLowerCase() === cleaned.toLowerCase())) {
        list.push({ email: cleaned, at: new Date().toISOString() });
        localStorage.setItem('ctl_newsletter_emails', JSON.stringify(list));
      }
    } catch {
      // ignore storage errors
    }
    setNewsletterDone(true);
    setEmail('');
  }

  async function handleVerifyCertificate(e: React.FormEvent) {
    e.preventDefault();
    setVerifyError('');
    setVerifyResult(null);

    if (!config.certVerifyEnabled) {
      setVerifyResult({ found: false, disabled: true, message: uiLabel(lang, 'disabledByAdmin') });
      return;
    }
    const certNo = verifyCertNo.trim();
    if (!certNo) {
      setVerifyError(uiLabel(lang, 'enterCertNo'));
      return;
    }
    if (!webAppUrl.trim()) {
      setVerifyError(uiLabel(lang, 'connectFirst'));
      return;
    }
    setVerifyLoading(true);
    try {
      const res = await verifyCertificateFromGas(webAppUrl.trim(), certNo, verifyStudentId.trim());
      setVerifyResult({
        found: !!res.found,
        disabled: res.disabled,
        locked: res.locked,
        message: res.message,
        certificate: res.certificate,
      });
    } catch (err) {
      setVerifyError(
        err instanceof Error
          ? err.message
          : 'Could not reach verification server. Please try again.'
      );
    } finally {
      setVerifyLoading(false);
    }
  }

  const cleanWhatsapp = config.whatsappNumber.replace(/\D+/g, '');
  const ss = config.sectionStyles || ({} as LandingPageConfig['sectionStyles']);
  const hdrTheme = resolveSectionTheme(ss.header);
  const heroTheme = resolveSectionTheme(ss.hero, true);
  const partnersTheme = resolveSectionTheme(ss.partners);
  const searchTheme = resolveSectionTheme(ss.search);
  const featTheme = resolveSectionTheme(ss.features);
  const coursesTheme = resolveSectionTheme(ss.courses);
  const pkgTheme = resolveSectionTheme(ss.packages);
  const bannerTheme = resolveSectionTheme(ss.banner, true);
  const testTheme = resolveSectionTheme(ss.testimonials);
  const newsTheme = resolveSectionTheme(ss.newsletter);
  const verifyTheme = resolveSectionTheme(ss.certVerify);
  const footerTheme = resolveSectionTheme(ss.footer);

  function triggerPackageCta(pkg: LandingPackageItem) {
    if (isPreview && pkg.ctaAction === 'login') return;
    const pkgInterest: ContactInterest = {
      type: 'package',
      title: pkg.title,
      price: pkg.price,
    };
    if (pkg.ctaAction === 'whatsapp') {
      if (cleanWhatsapp) {
        const msg = encodeURIComponent(
          `Hello! I am interested in the ${pkg.title} (${pkg.price}).`
        );
        window.location.href = `https://wa.me/${cleanWhatsapp}?text=${msg}`;
        return;
      }
      if (config.contactPageEnabled !== false) {
        openContactPage(pkgInterest);
      } else {
        scrollToId('contact');
      }
      return;
    }
    triggerAction(pkg.ctaAction, pkg.ctaUrl, pkgInterest);
  }

  if (activePage === 'contact' && config.contactPageEnabled !== false) {
    return (
      <ContactPageView
        config={config}
        darkMode={darkMode}
        onToggleTheme={onToggleTheme}
        onBackHome={closeContactPage}
        onOpenLogin={onOpenLogin}
        interest={contactInterest}
        onClearInterest={() => setContactInterest(null)}
        isPreview={isPreview}
      />
    );
  }

  const fontAttrs = getLandingFontSizeAttrs(config.fontSizes);

  return (
    <div
      data-fs-active={fontAttrs['data-fs-active']}
      style={fontAttrs.style as React.CSSProperties}
      className="ctl-landing-root min-h-screen overflow-x-clip bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors"
    >
      {/* Top Bar — Strict 3-zone contract */}
      <header
        style={hdrTheme.style}
        className={`sticky top-0 z-40 border-b transition-colors ${
          hdrTheme.hasBg
            ? 'border-black/10 dark:border-white/10 shadow-sm'
            : 'bg-white/95 dark:bg-slate-950/95 backdrop-blur border-slate-100 dark:border-slate-800/80'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1: Brand mark & single-line wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (!isPreview) window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2 min-w-0 md:shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 rounded-md"
          >
            <img
              src={logoSrc}
              alt={config.brandName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain rounded-md bg-white shrink-0"
            />
            <span
              style={hdrTheme.textColor ? { color: hdrTheme.textColor } : undefined}
              className={`ctl-fs-brand font-display text-sm sm:text-base lg:text-lg font-bold tracking-tight truncate ${
                hdrTheme.hasText ? '' : 'text-slate-900 dark:text-white'
              }`}
            >
              {config.brandName}
            </span>
          </a>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Primary"
            style={hdrTheme.mutedColor ? { color: hdrTheme.mutedColor } : undefined}
            className={`hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium ${
              hdrTheme.hasText ? '' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {config.navLinks.slice(0, 5).map((link) => (
              <a
                key={link.id}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  triggerAction(link.href);
                }}
                className="ctl-fs-nav hover:opacity-100 opacity-90 hover:underline underline-offset-4 transition-opacity whitespace-nowrap shrink-0"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Language switcher + 1 primary action (Login) + mobile menu toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageToggle variant="light" />
            <button
              type="button"
              onClick={onOpenLogin}
              disabled={isPreview}
              style={{
                backgroundColor: accent,
                boxShadow: `0 6px 18px -6px ${accentShadow}`,
              }}
              className="ctl-fs-btn px-3 sm:px-5 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            >
              {config.loginButtonLabel || 'Login'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              style={hdrTheme.textColor ? { color: hdrTheme.textColor } : undefined}
              className={`md:hidden p-1.5 sm:p-2 rounded-lg shrink-0 ${
                hdrTheme.hasText
                  ? 'hover:bg-black/10'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            style={hdrTheme.style}
            className={`md:hidden border-t px-4 py-3 space-y-1 ${
              hdrTheme.hasBg
                ? 'border-black/10'
                : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950'
            }`}
          >
            {config.navLinks.map((link) => (
              <a
                key={link.id}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  triggerAction(link.href);
                }}
                style={hdrTheme.textColor ? { color: hdrTheme.textColor } : undefined}
                className={`ctl-fs-nav block py-2.5 text-sm font-medium ${
                  hdrTheme.hasText
                    ? 'hover:opacity-80'
                    : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {link.label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero Section */}
        {config.showHero && (
          <section
            style={heroTheme.style}
            className="relative overflow-hidden pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left Copy Column */}
              <div className="lg:col-span-6 space-y-6">
                {config.heroKicker && (
                  <p
                    className="text-xs sm:text-sm font-semibold tracking-wide"
                    style={{ color: heroTheme.textColor ? heroTheme.mutedColor : accent }}
                  >
                    {config.heroKicker}
                  </p>
                )}

                <h1
                  style={heroTheme.textColor ? { color: heroTheme.textColor } : undefined}
                  className={`ctl-fs-hero-title font-display font-extrabold tracking-tight text-[clamp(2.2rem,4vw,3.6rem)] leading-[1.12] ${
                    heroTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {config.heroTitleStart}{' '}
                  <span style={{ color: accent }}>{config.heroTitleHighlight}</span>{' '}
                  {config.heroTitleEnd}
                </h1>

                <p
                  style={heroTheme.mutedColor ? { color: heroTheme.mutedColor } : undefined}
                  className={`ctl-fs-hero-sub text-base sm:text-lg leading-relaxed max-w-xl ${
                    heroTheme.hasText ? '' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {config.heroSubtitle}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {config.heroPrimaryCtaLabel && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerAction(config.heroPrimaryCtaAction, config.heroPrimaryCtaUrl)
                      }
                      style={{
                        backgroundColor: accent,
                        boxShadow: `0 10px 24px -10px ${accentShadow}`,
                      }}
                      className="ctl-fs-btn px-6 py-3 rounded-lg text-sm font-semibold text-white hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
                    >
                      {config.heroPrimaryCtaLabel}
                    </button>
                  )}
                  {config.heroSecondaryCtaLabel && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerAction(config.heroSecondaryCtaAction, config.heroSecondaryCtaUrl)
                      }
                      className="ctl-fs-btn px-6 py-3 rounded-lg text-sm font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {config.heroSecondaryCtaLabel}
                    </button>
                  )}
                </div>

                {config.heroTrustPoints.length > 0 && (
                  <div
                    style={heroTheme.mutedColor ? { color: heroTheme.mutedColor } : undefined}
                    className={`flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs sm:text-sm ${
                      heroTheme.hasText ? '' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {config.heroTrustPoints
                      .filter((p) => p.trim())
                      .map((point, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1.5">
                          <Check className="w-4 h-4 shrink-0" style={{ color: accent }} />
                          <span>{point}</span>
                        </span>
                      ))}
                  </div>
                )}
              </div>

              {/* Right Visual Showcase Column — Screenshot-inspired Blob + Animated Girl + Floating Cards */}
              <div className="lg:col-span-6 relative flex items-center justify-center pt-4 pb-6 lg:py-2">
                <div className="relative w-full max-w-[490px] mx-auto">
                  {/* Ambient glow behind hero artwork (hidden when style is 'none') */}
                  {heroStyle !== 'none' && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-6 rounded-full opacity-75 dark:opacity-25 blur-3xl"
                      style={{
                        background: `radial-gradient(circle at 55% 45%, ${accentMid} 0%, transparent 72%)`,
                      }}
                    />
                  )}

                  {/* Decorative layered organic violet blob backdrop (matches reference screenshot) */}
                  {(heroStyle === 'blob' || heroStyle === 'circle') && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-4 sm:inset-x-8 top-4 bottom-2 flex items-center justify-center ${
                        animateHero ? 'ctl-blob-drift' : ''
                      }`}
                    >
                      {heroStyle === 'blob' ? (
                        <svg
                          viewBox="0 0 500 500"
                          className="w-full h-full opacity-85 dark:opacity-35"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path
                            d="M421.5,297.5Q396,345,356,379Q316,413,261,429Q206,445,153.5,418Q101,391,71.5,339.5Q42,288,52,230.5Q62,173,102,126.5Q142,80,198.5,64Q255,48,313,65Q371,82,407,130.5Q443,179,445,214.5Q447,250,421.5,297.5Z"
                            fill={accent}
                            fillOpacity="0.24"
                          />
                          <path
                            d="M394,284Q370,318,337,354Q304,390,252,401Q200,412,155,382Q110,352,86,301Q62,250,82,199.5Q102,149,149,115.5Q196,82,251.5,83Q307,84,352,118Q397,152,407.5,201Q418,250,394,284Z"
                            fill={accent}
                            fillOpacity="0.16"
                          />
                        </svg>
                      ) : (
                        <div
                          className="w-[82%] aspect-square rounded-full border-[14px]"
                          style={{
                            borderColor: hexToRgba(accent, 0.16),
                            backgroundColor: hexToRgba(accent, 0.1),
                          }}
                        />
                      )}
                    </div>
                  )}

                  {/* Decorative floating sparkle dots (hidden when style is 'none') */}
                  {heroStyle !== 'none' && (
                    <>
                      <span
                        aria-hidden="true"
                        className={`hidden sm:block absolute top-6 right-10 w-3.5 h-3.5 rounded-full opacity-70 ${
                          animateHero ? 'ctl-float-alt' : ''
                        }`}
                        style={{ backgroundColor: accent }}
                      />
                      <span
                        aria-hidden="true"
                        className="hidden sm:block absolute bottom-12 left-3 w-2.5 h-2.5 rounded-full bg-amber-400 opacity-80"
                      />
                    </>
                  )}

                  {/* Main Portrait Frame according to Admin upload style */}
                  <div
                    className={`relative z-10 mx-auto ${animateHero ? 'ctl-hero-bob' : ''} ${
                      heroStyle === 'card'
                        ? 'rounded-3xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl shadow-slate-900/5'
                        : heroStyle === 'circle'
                        ? 'w-[78%] aspect-square rounded-full overflow-hidden border-[6px] border-white dark:border-slate-800 shadow-2xl shadow-indigo-500/15 bg-white'
                        : heroStyle === 'plain' || heroStyle === 'none'
                        ? 'w-full'
                        : 'w-[90%] mx-auto'
                    }`}
                  >
                    <div
                      className={`relative w-full ${
                        heroStyle === 'card'
                          ? 'overflow-hidden aspect-[4/4.2] rounded-2xl bg-slate-50 dark:bg-slate-800'
                          : heroStyle === 'circle'
                          ? 'overflow-hidden w-full h-full bg-white'
                          : heroStyle === 'none'
                          ? 'aspect-[4/4.5]'
                          : 'overflow-hidden aspect-[4/4.5]'
                      }`}
                    >
                      {heroImgSrc && !brokenImages['hero'] ? (
                        <img
                          src={heroImgSrc}
                          alt={config.brandName}
                          referrerPolicy="no-referrer"
                          onError={() => markBroken('hero')}
                          className={`w-full h-full ${heroFitClass} ${
                            heroStyle === 'blob'
                              ? 'rounded-b-[140px] dark:rounded-[32px] dark:bg-white/95 dark:p-2 dark:shadow-xl mix-blend-multiply dark:mix-blend-normal'
                              : heroStyle === 'plain'
                              ? 'drop-shadow-xl mix-blend-multiply dark:mix-blend-normal dark:rounded-2xl'
                              : ''
                          }`}
                        />
                      ) : (
                        <div
                          className="w-full h-full rounded-3xl flex flex-col items-center justify-center p-8 text-center text-white"
                          style={{
                            background: `linear-gradient(135deg, ${accent} 0%, #1E293B 100%)`,
                          }}
                        >
                          <Laptop className="w-16 h-16 mb-3 opacity-90" />
                          <p className="font-display text-2xl font-bold">{config.brandName}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Floating Card 1 — Top Left (e.g. 12+ Practical Courses) */}
                  {config.heroStats[0] && (
                    <div
                      className={`absolute top-6 sm:top-10 left-0 sm:-left-4 z-20 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200/80 dark:border-slate-700/80 shadow-lg shadow-slate-900/8 px-3.5 py-2.5 sm:px-4 sm:py-3 ${
                        animateHero ? 'ctl-float-card-a' : ''
                      }`}
                    >
                      <p
                        className="font-display text-lg sm:text-xl font-extrabold leading-none tabular-nums"
                        style={{ color: accent }}
                      >
                        {config.heroStats[0].value}
                      </p>
                      <p className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-slate-300 mt-1 whitespace-nowrap">
                        {config.heroStats[0].label}
                      </p>
                    </div>
                  )}

                  {/* Floating Card 2 — Right Side (e.g. 1,500+ Trained Students with avatar cluster) */}
                  {config.heroStats[1] && (
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 right-0 sm:-right-5 z-20 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200/80 dark:border-slate-700/80 shadow-lg shadow-slate-900/8 px-3.5 py-2.5 sm:px-4 sm:py-3 ${
                        animateHero ? 'ctl-float-card-b' : ''
                      }`}
                    >
                      <p className="font-display text-base sm:text-lg font-extrabold leading-none tabular-nums text-slate-900 dark:text-white">
                        {config.heroStats[1].value}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 whitespace-nowrap">
                        {config.heroStats[1].label}
                      </p>
                      <div className="flex items-center -space-x-1.5 mt-2">
                        {[
                          { ch: 'M', bg: '#5B3DF5' },
                          { ch: 'S', bg: '#0EA5E9' },
                          { ch: 'R', bg: '#10B981' },
                          { ch: 'N', bg: '#F59E0B' },
                        ].map((av, idx) => (
                          <span
                            key={idx}
                            style={{ backgroundColor: av.bg }}
                            className="w-6 h-6 rounded-full ring-2 ring-white dark:ring-slate-900 flex items-center justify-center text-[10px] font-bold text-white"
                          >
                            {av.ch}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Floating Card 3 — Bottom Rating Card */}
                  <div
                    className={`absolute -bottom-1 sm:bottom-2 left-1/2 -translate-x-1/2 sm:translate-x-0 sm:left-auto sm:right-6 z-20 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200/80 dark:border-slate-700/80 shadow-xl shadow-slate-900/10 px-4 py-2.5 flex items-center gap-3 ${
                      animateHero ? 'ctl-float-card-c' : ''
                    }`}
                  >
                    <span
                      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: accentSoft, color: accent }}
                    >
                      <Star className="w-4 h-4 fill-current" />
                    </span>
                    <div className="leading-tight">
                      <p className="font-display text-sm sm:text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {config.heroRatingValue || '4.9/5'}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {config.heroRatingLabel || 'Student reviews'}
                      </p>
                      <div className="flex items-center gap-0.5 mt-0.5">
                        {[0, 1, 2, 3, 4].map((s) => (
                          <Star
                            key={s}
                            className="w-3 h-3 fill-amber-400 text-amber-400"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Partners / Tools Strip */}
        {config.showPartners && config.partners.length > 0 && (
          <section
            style={partnersTheme.style}
            className={`border-y py-6 ${
              partnersTheme.hasBg
                ? 'border-black/10 dark:border-white/10'
                : 'border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40'
            }`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
              <p
                style={partnersTheme.mutedColor ? { color: partnersTheme.mutedColor } : undefined}
                className={`text-xs sm:text-sm font-medium whitespace-nowrap ${
                  partnersTheme.hasText ? '' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {config.partnersLabel}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
                {config.partners
                  .filter((p) => p.trim())
                  .map((partner, idx) => (
                    <span
                      key={idx}
                      style={partnersTheme.textColor ? { color: partnersTheme.textColor } : undefined}
                      className={`font-display text-sm sm:text-base font-bold tracking-tight ${
                        partnersTheme.hasText ? '' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {partner}
                    </span>
                  ))}
              </div>
            </div>
          </section>
        )}

        {/* Search & Interactive Category Filters */}
        {config.showSearchSection && (
          <section style={searchTheme.style} className="py-12 sm:py-16">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
              <h2
                style={searchTheme.textColor ? { color: searchTheme.textColor } : undefined}
                className={`ctl-fs-section-title font-display text-2xl sm:text-3xl font-bold tracking-tight ${
                  searchTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                }`}
              >
                {config.searchSectionTitle}
              </h2>

              <form
                onSubmit={handleSearchSubmit}
                className="max-w-2xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchDraft}
                    onChange={(e) => {
                      setSearchDraft(e.target.value);
                      setSearchApplied(e.target.value);
                    }}
                    placeholder={config.searchPlaceholder}
                    className="w-full pl-10 pr-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2"
                  />
                </div>
                <button
                  type="submit"
                  style={{ backgroundColor: accent }}
                  className="px-6 py-3 rounded-lg text-sm font-semibold text-white hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
                >
                  {config.searchButtonLabel || 'Search'}
                </button>
              </form>

              {config.categories.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-2">
                  {config.categories.map((cat) => {
                    const isAll = cat.label.toLowerCase().includes('all');
                    const selected = isAll
                      ? activeCategory === 'ALL'
                      : activeCategory.toLowerCase() === cat.label.toLowerCase();
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setActiveCategory(isAll ? 'ALL' : cat.label);
                          setShowAllCourses(true);
                          scrollToId('courses');
                        }}
                        style={
                          selected
                            ? {
                                borderColor: accent,
                                backgroundColor: accentSoft,
                                color: accent,
                              }
                            : undefined
                        }
                        className={`flex flex-col items-center gap-2 p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          selected
                            ? ''
                            : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <span
                          className="w-10 h-10 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: accentSoft, color: accent }}
                        >
                          <CategoryIcon icon={cat.icon} className="w-5 h-5" />
                        </span>
                        <span className="text-xs font-semibold whitespace-nowrap truncate max-w-full">
                          {cat.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Why Choose Us */}
        {config.showFeatures && config.features.length > 0 && (
          <section
            id="why"
            style={featTheme.style}
            className={`py-12 sm:py-16 border-y ${
              featTheme.hasBg
                ? 'border-black/10 dark:border-white/10'
                : 'bg-slate-50/60 dark:bg-slate-900/30 border-slate-100 dark:border-slate-800/80'
            }`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <h2
                style={featTheme.textColor ? { color: featTheme.textColor } : undefined}
                className={`ctl-fs-section-title font-display text-2xl sm:text-3xl font-bold tracking-tight text-center ${
                  featTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                }`}
              >
                {config.featuresTitle}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {config.features.map((feat) => (
                  <div
                    key={feat.id}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3"
                  >
                    <div
                      className="w-11 h-11 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: accentSoft, color: accent }}
                    >
                      <FeatureIcon icon={feat.icon} className="w-5 h-5" />
                    </div>
                    <h3 className="ctl-fs-card-title font-display text-base font-bold text-slate-900 dark:text-white">
                      {feat.title}
                    </h3>
                    <p className="ctl-fs-body text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Popular Courses */}
        {config.showCourses && (
          <section id="courses" style={coursesTheme.style} className="py-14 sm:py-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2
                    style={coursesTheme.textColor ? { color: coursesTheme.textColor } : undefined}
                    className={`ctl-fs-section-title font-display text-2xl sm:text-3xl font-bold tracking-tight ${
                      coursesTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {config.coursesTitle}
                  </h2>
                  {(activeCategory !== 'ALL' || searchApplied.trim()) && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {uiLabel(lang, 'showing')} {filteredCourses.length} {uiLabel(lang, 'coursesWord')}
                      {activeCategory !== 'ALL' ? ` · ${activeCategory}` : ''}
                      {searchApplied.trim() ? ` · "${searchApplied.trim()}"` : ''}{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCategory('ALL');
                          setSearchDraft('');
                          setSearchApplied('');
                        }}
                        style={{ color: accent }}
                        className="font-semibold underline underline-offset-2 ml-1 cursor-pointer"
                      >
                        {uiLabel(lang, 'clearFilter')}
                      </button>
                    </p>
                  )}
                </div>

                {filteredCourses.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllCourses((v) => !v)}
                    style={{ color: accent }}
                    className="text-sm font-semibold hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                  >
                    {showAllCourses ? uiLabel(lang, 'showFewer') : config.coursesViewAllLabel || 'View all courses'}
                  </button>
                )}
              </div>

              {visibleCourses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    {uiLabel(lang, 'noMatch')}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('ALL');
                      setSearchDraft('');
                      setSearchApplied('');
                    }}
                    style={{ color: accent }}
                    className="text-sm font-semibold underline cursor-pointer"
                  >
                    {uiLabel(lang, 'resetFilter')}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {visibleCourses.map((course, idx) => {
                    const thumbKey = `course-${course.id}-${idx}`;
                    const hasImg = course.imageUrl.trim() && !brokenImages[thumbKey];
                    return (
                      <article
                        key={course.id}
                        className="group rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden">
                          {hasImg ? (
                            <img
                              src={course.imageUrl}
                              alt={course.title}
                              referrerPolicy="no-referrer"
                              onError={() => markBroken(thumbKey)}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          ) : (
                            <div
                              className="w-full h-full p-5 flex flex-col justify-between text-white"
                              style={{
                                background:
                                  COURSE_THUMB_GRADIENTS[idx % COURSE_THUMB_GRADIENTS.length],
                              }}
                            >
                              <div className="flex items-center justify-between text-white/80 text-xs">
                                <span>{course.category || 'IT Training'}</span>
                                <Monitor className="w-4 h-4" />
                              </div>
                              <p className="font-display text-base font-bold leading-snug line-clamp-2">
                                {course.title}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              <span>{course.category}</span>
                              {course.tag && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span style={{ color: accent }} className="font-semibold">
                                    {course.tag}
                                  </span>
                                </>
                              )}
                            </p>
                            <h3 className="ctl-fs-card-title font-display text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                              {course.title}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 tabular-nums">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
                                {course.rating || '4.9'}
                              </span>
                              <span>·</span>
                              <span>{course.studentsCount || '100+'} {uiLabel(lang, 'learners')}</span>
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {course.instructor}
                              {course.duration ? ` · ${course.duration}` : ''}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-2 tabular-nums">
                              <span className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                                {course.price || 'Contact'}
                              </span>
                              {course.oldPrice && (
                                <span className="text-xs text-slate-400 line-through">
                                  {course.oldPrice}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setSelectedCourse(course)}
                                style={{ color: accent }}
                                className="text-xs font-bold hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                              >
                                {uiLabel(lang, 'details')}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  triggerAction(course.enrollHref || '#contact', undefined, {
                                    type: 'course',
                                    title: course.title,
                                    price: course.price,
                                  })
                                }
                                style={{ backgroundColor: accent }}
                                className="ctl-fs-btn px-2.5 py-1 rounded-md text-white text-[11px] font-bold hover:opacity-90 whitespace-nowrap cursor-pointer"
                              >
                                {uiLabel(lang, 'enrollNowShort')}
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Special Package Offers Section — hover zoom effect */}
        {config.showPackages && config.packages.length > 0 && (
          <section
            id="packages"
            style={pkgTheme.style}
            className={`py-14 sm:py-20 border-y ${
              pkgTheme.hasBg
                ? 'border-black/10 dark:border-white/10'
                : 'border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/30'
            }`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="text-center max-w-2xl mx-auto space-y-2.5">
                <h2
                  style={pkgTheme.textColor ? { color: pkgTheme.textColor } : undefined}
                  className={`ctl-fs-section-title font-display text-2xl sm:text-3xl font-bold tracking-tight ${
                    pkgTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {config.packagesTitle || 'Special Package Offers'}
                </h2>
                {config.packagesSubtitle && (
                  <p
                    style={pkgTheme.mutedColor ? { color: pkgTheme.mutedColor } : undefined}
                    className={`ctl-fs-body text-sm sm:text-base leading-relaxed ${
                      pkgTheme.hasText ? '' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {config.packagesSubtitle}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-8 items-center pt-4 pb-4">
                {config.packages.map((pkg, idx) => {
                  const defaultGradients = [
                    { start: '#00B4DB', end: '#0052D4' },
                    { start: '#FF8A00', end: '#E52E04' },
                    { start: '#C84B9E', end: '#6A0572' },
                  ];
                  const fallbackGrad = defaultGradients[idx % defaultGradients.length];
                  const hdrStart =
                    pkg.headerColorStart && /^#[0-9a-fA-F]{3,6}$/.test(pkg.headerColorStart)
                      ? pkg.headerColorStart
                      : fallbackGrad.start;
                  const hdrEnd =
                    pkg.headerColorEnd && /^#[0-9a-fA-F]{3,6}$/.test(pkg.headerColorEnd)
                      ? pkg.headerColorEnd
                      : fallbackGrad.end;
                  const btnStart =
                    pkg.buttonColorStart && /^#[0-9a-fA-F]{3,6}$/.test(pkg.buttonColorStart)
                      ? pkg.buttonColorStart
                      : '#FF8A00';
                  const btnEnd =
                    pkg.buttonColorEnd && /^#[0-9a-fA-F]{3,6}$/.test(pkg.buttonColorEnd)
                      ? pkg.buttonColorEnd
                      : '#E52E04';
                  const imgKey = `pkg-${pkg.id}-${idx}`;
                  const hasImg = pkg.imageUrl.trim() && !brokenImages[imgKey];
                  const zoomClass =
                    config.packagesHoverZoom !== false
                      ? 'transition-all duration-300 ease-out hover:scale-[1.04] hover:-translate-y-2 hover:z-20'
                      : 'transition-shadow duration-200';
                  const gradId = `pkg-hdr-grad-${idx}-${pkg.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

                  return (
                    <div
                      key={pkg.id}
                      className={`group relative flex flex-col ${zoomClass} ${
                        pkg.featured ? 'md:-mt-6 md:-mb-2 z-10' : 'z-0'
                      }`}
                    >
                      <article
                        className={`relative rounded-xl bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between border border-slate-200/70 dark:border-slate-800 ${
                          pkg.featured
                            ? 'shadow-[0_22px_50px_-14px_rgba(15,23,42,0.22)] dark:shadow-[0_22px_50px_-14px_rgba(0,0,0,0.65)]'
                            : 'shadow-[0_14px_34px_-14px_rgba(15,23,42,0.16)] dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.5)]'
                        }`}
                      >
                        {/* Curved Ribbon / Shield Gradient Header with Centered Downward Tip */}
                        <div className={`relative w-full overflow-hidden ${pkg.featured ? 'pt-9 pb-14' : 'pt-7 pb-12'}`}>
                          <svg
                            viewBox="0 0 360 190"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full pointer-events-none"
                          >
                            <defs>
                              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor={hdrStart} />
                                <stop offset="100%" stopColor={hdrEnd} />
                              </linearGradient>
                            </defs>
                            {/* Soft light backdrop shadow curve just below header */}
                            <path
                              d="M0,0 L360,0 L360,136 C305,156 218,144 180,186 C142,144 55,156 0,136 Z"
                              fill="rgba(15,23,42,0.08)"
                              transform="translate(0, 4)"
                            />
                            {/* Main colored shield shape */}
                            <path
                              d="M0,0 L360,0 L360,132 C305,152 218,140 180,182 C142,140 55,152 0,132 Z"
                              fill={`url(#${gradId})`}
                            />
                            {/* Glossy translucent wave overlay matching reference sheen */}
                            <path
                              d="M0,62 Q120,10 250,55 Q310,75 360,28 L360,108 Q255,148 160,92 Q70,40 0,115 Z"
                              fill="rgba(255,255,255,0.12)"
                            />
                            <path
                              d="M110,0 Q180,45 360,12 L360,0 Z"
                              fill="rgba(255,255,255,0.14)"
                            />
                          </svg>

                          {/* Optional uploaded photo subtly layered inside header */}
                          {hasImg && (
                            <img
                              src={pkg.imageUrl}
                              alt={pkg.title}
                              referrerPolicy="no-referrer"
                              onError={() => markBroken(imgKey)}
                              style={{
                                maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, transparent 90%)',
                                WebkitMaskImage:
                                  'linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, transparent 90%)',
                              }}
                              className="absolute inset-0 w-full h-full object-cover mix-blend-overlay opacity-55 transition-transform duration-500 group-hover:scale-105"
                            />
                          )}

                          <div className="relative z-10 px-5 text-center text-white">
                            <h3
                              className={`ctl-fs-pkg-title font-display font-extrabold uppercase tracking-wide leading-tight drop-shadow-sm ${
                                pkg.featured ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                              }`}
                            >
                              {pkg.title}
                            </h3>
                            {pkg.subtitle && (
                              <p className="text-[11px] sm:text-xs font-medium text-white/90 mt-1 line-clamp-2 max-w-[260px] mx-auto">
                                {pkg.subtitle}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Price Block */}
                        <div className={`px-6 text-center ${pkg.featured ? 'pt-3 pb-4' : 'pt-2 pb-3'}`}>
                          <div className="flex items-baseline justify-center gap-2 tabular-nums">
                            <span
                              className={`font-display font-extrabold tracking-tight text-slate-900 dark:text-white ${
                                pkg.featured ? 'text-4xl' : 'text-3xl'
                              }`}
                            >
                              {pkg.price}
                            </span>
                            {pkg.oldPrice && (
                              <span className="text-sm text-slate-400 line-through font-medium">
                                {pkg.oldPrice}
                              </span>
                            )}
                          </div>
                          {(pkg.duration || pkg.saveLabel) && (
                            <div className="flex items-center justify-center gap-2 mt-1.5 text-[11px] font-semibold">
                              {pkg.duration && (
                                <span className="text-slate-500 dark:text-slate-400">
                                  {pkg.duration}
                                </span>
                              )}
                              {pkg.saveLabel && (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                  {pkg.saveLabel}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Alternating Check / Red-X Feature Rows */}
                        {pkg.features.length > 0 && (
                          <div className="px-5 sm:px-6 space-y-1 flex-1">
                            {pkg.features
                              .map((f) => f.trim())
                              .filter(Boolean)
                              .map((rawFeat, fIdx) => {
                                const isExcluded = /^(x:|X:|\[x\]|\[X\]|-\s+)/.test(rawFeat);
                                const label = rawFeat.replace(/^(x:|X:|\[x\]|\[X\]|-\s+)\s*/, '').trim();
                                const isTinted = fIdx % 2 === 0;
                                return (
                                  <div
                                    key={fIdx}
                                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-sm text-xs sm:text-[13px] leading-snug ${
                                      isTinted
                                        ? 'bg-[#FDF1EB] dark:bg-slate-800/75 text-slate-700 dark:text-slate-200'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {isExcluded ? (
                                      <X className="w-4 h-4 shrink-0 text-red-500 stroke-[2.6]" />
                                    ) : (
                                      <Check className="w-4 h-4 shrink-0 text-emerald-500 stroke-[2.8]" />
                                    )}
                                    <span className={isExcluded ? 'opacity-70' : 'font-medium'}>
                                      {label}
                                    </span>
                                  </div>
                                );
                              })}
                          </div>
                        )}

                        {/* Centered Glossy Pill CTA Button */}
                        <div className={`px-6 text-center ${pkg.featured ? 'py-7' : 'py-6'}`}>
                          <button
                            type="button"
                            onClick={() => triggerPackageCta(pkg)}
                            style={{
                              background: `linear-gradient(180deg, ${btnStart} 0%, ${btnEnd} 100%)`,
                              boxShadow: `0 8px 18px -6px ${hexToRgba(btnEnd, 0.55)}`,
                            }}
                            className="ctl-fs-btn inline-flex items-center justify-center rounded-full px-10 py-2.5 text-sm font-extrabold uppercase tracking-wider text-white hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                          >
                            {pkg.ctaLabel || 'ENROLL'}
                          </button>
                        </div>
                      </article>

                      {/* Subtle studio reflection strip under each card (matches uploaded reference) */}
                      <div
                        aria-hidden="true"
                        className="hidden md:block h-7 mt-2 mx-2 rounded-b-xl overflow-hidden pointer-events-none select-none opacity-25"
                        style={{
                          background:
                            'linear-gradient(to bottom, rgba(148,163,184,0.35) 0%, rgba(255,255,255,0) 100%)',
                        }}
                      >
                        <div className="pt-1.5 flex justify-center">
                          <span
                            className="w-24 h-4 rounded-full blur-[1px]"
                            style={{
                              background: `linear-gradient(180deg, ${btnEnd} 0%, transparent 100%)`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Instructor / Admission Highlight Banner */}
        {config.showBanner && (
          <section className="py-8 sm:py-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div
                className="rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-center"
                style={{
                  background: bannerTheme.hasBg
                    ? bannerTheme.style?.background || bannerTheme.style?.backgroundColor
                    : `linear-gradient(120deg, ${accent} 0%, #3730A3 100%)`,
                  color: bannerTheme.textColor || '#FFFFFF',
                }}
              >
                <div className="md:col-span-7 p-8 sm:p-12 space-y-4">
                  <h2 className="ctl-fs-section-title font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                    {config.bannerTitle}
                  </h2>
                  <p className="ctl-fs-body text-sm sm:text-base opacity-85 max-w-xl leading-relaxed">
                    {config.bannerSubtitle}
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        triggerAction(config.bannerCtaAction, config.bannerCtaUrl)
                      }
                      className="ctl-fs-btn px-6 py-3 rounded-lg bg-white text-slate-900 text-sm font-bold hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {config.bannerCtaLabel}
                    </button>
                  </div>
                </div>
                <div className="md:col-span-5 h-56 md:h-full min-h-[220px] relative flex items-center justify-center p-6">
                  {config.bannerImageUrl && !brokenImages['banner'] ? (
                    <img
                      src={config.bannerImageUrl}
                      alt={config.bannerTitle}
                      referrerPolicy="no-referrer"
                      onError={() => markBroken('banner')}
                      className="w-full h-full max-h-64 object-cover rounded-xl shadow-lg"
                    />
                  ) : (
                    <div className="w-full max-w-xs rounded-xl bg-white/12 backdrop-blur-sm border border-white/20 p-6 space-y-3 text-left">
                      <Award className="w-10 h-10 text-amber-300" />
                      <p className="font-display text-lg font-bold leading-snug">
                        {uiLabel(lang, 'portalTitle')}
                      </p>
                      <p className="text-xs text-white/80 leading-relaxed">
                        {uiLabel(lang, 'portalDesc')}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Testimonials */}
        {config.showTestimonials && config.testimonials.length > 0 && (
          <section id="testimonials" style={testTheme.style} className="py-14 sm:py-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <h2
                style={testTheme.textColor ? { color: testTheme.textColor } : undefined}
                className={`ctl-fs-section-title font-display text-2xl sm:text-3xl font-bold tracking-tight text-center ${
                  testTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                }`}
              >
                {config.testimonialsTitle}
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {config.testimonials.map((item, idx) => {
                  const avatarKey = `avatar-${item.id}-${idx}`;
                  const hasAvatar = item.avatarUrl.trim() && !brokenImages[avatarKey];
                  const initials = item.name
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((n) => n[0]?.toUpperCase() || '')
                    .join('');
                  const starCount = Math.max(1, Math.min(5, Math.round(item.rating || 5)));
                  return (
                    <figure
                      key={item.id}
                      className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center gap-0.5" aria-label={`${starCount} out of 5 stars`}>
                          {Array.from({ length: starCount }, (_, s) => (
                            <Star key={s} className="w-4 h-4 fill-amber-400 text-amber-400" />
                          ))}
                        </div>
                        <blockquote className="ctl-fs-body text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          “{item.quote}”
                        </blockquote>
                      </div>
                      <figcaption className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {hasAvatar ? (
                          <img
                            src={item.avatarUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            onError={() => markBroken(avatarKey)}
                            className="w-10 h-10 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                            style={{ backgroundColor: accent }}
                          >
                            {initials || 'S'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {item.role}
                          </p>
                        </div>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Newsletter / Batch Updates Strip */}
        {config.showNewsletter && (
          <section
            id="contact"
            className="py-10 sm:py-12 border-t border-slate-100 dark:border-slate-800"
            style={
              newsTheme.style
                ? newsTheme.style
                : { backgroundColor: darkMode ? undefined : hexToRgba(accent, 0.06) }
            }
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-1 max-w-xl">
                <h2
                  style={newsTheme.textColor ? { color: newsTheme.textColor } : undefined}
                  className={`ctl-fs-section-title font-display text-xl sm:text-2xl font-bold ${
                    newsTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {config.newsletterTitle}
                </h2>
                <p
                  style={newsTheme.mutedColor ? { color: newsTheme.mutedColor } : undefined}
                  className={`ctl-fs-body text-sm ${
                    newsTheme.hasText ? '' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {config.newsletterSubtitle}
                </p>
              </div>

              <div className="w-full lg:w-auto lg:min-w-[420px]">
                {newsletterDone ? (
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    <Check className="w-4 h-4" />
                    {config.newsletterSuccessText}
                  </p>
                ) : (
                  <form onSubmit={handleNewsletterSubmit} className="space-y-1.5">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setNewsletterError('');
                        }}
                        placeholder={config.newsletterPlaceholder}
                        className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2"
                      />
                      <button
                        type="submit"
                        style={{ backgroundColor: accent }}
                        className="ctl-fs-btn px-5 py-2.5 rounded-lg text-sm font-semibold text-white hover:opacity-95 whitespace-nowrap cursor-pointer"
                      >
                        {config.newsletterButtonLabel || 'Notify Me'}
                      </button>
                    </div>
                    {newsletterError && (
                      <p className="text-xs text-red-600 dark:text-red-400">{newsletterError}</p>
                    )}
                  </form>
                )}
              </div>
            </div>
          </section>
        )}
        {/* Verify Certificate Section — placed right after Contact title/section */}
        {config.showCertVerify && (
          <section
            id="verify-certificate"
            style={verifyTheme.style}
            className={`py-12 sm:py-16 border-t ${
              verifyTheme.hasBg
                ? 'border-black/10 dark:border-white/10'
                : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950'
            }`}
          >
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
              <div className="text-center space-y-2">
                <div
                  className="mx-auto w-12 h-12 rounded-2xl flex items-center justify-center"
                  style={{ backgroundColor: accentSoft, color: accent }}
                >
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h2
                  style={verifyTheme.textColor ? { color: verifyTheme.textColor } : undefined}
                  className={`ctl-fs-section-title font-display text-2xl sm:text-3xl font-bold tracking-tight ${
                    verifyTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {config.certVerifyTitle || 'Verify a Certificate'}
                </h2>
                <p
                  style={verifyTheme.mutedColor ? { color: verifyTheme.mutedColor } : undefined}
                  className={`ctl-fs-body text-sm max-w-xl mx-auto leading-relaxed ${
                    verifyTheme.hasText ? '' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {config.certVerifySubtitle}
                </p>
              </div>

              {!config.certVerifyEnabled ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-6 text-center space-y-2">
                  <ShieldAlert className="w-7 h-7 mx-auto text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {uiLabel(lang, 'disabledByAdmin')}
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-5 sm:p-6 space-y-5">
                  <form
                    onSubmit={(e) => void handleVerifyCertificate(e)}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-3"
                  >
                    <input
                      type="text"
                      value={verifyCertNo}
                      onChange={(e) => {
                        setVerifyCertNo(e.target.value);
                        setVerifyError('');
                      }}
                      placeholder={config.certVerifyPlaceholder || 'e.g. CTL-2026-001'}
                      className="sm:col-span-5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2"
                    />
                    <input
                      type="text"
                      value={verifyStudentId}
                      onChange={(e) => setVerifyStudentId(e.target.value)}
                      placeholder={config.certVerifyStudentIdPlaceholder || 'Student ID (optional)'}
                      className="sm:col-span-4 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2"
                    />
                    <button
                      type="submit"
                      disabled={verifyLoading}
                      style={{ backgroundColor: accent }}
                      className="sm:col-span-3 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {verifyLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{uiLabel(lang, 'checking')}</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>{config.certVerifyButtonLabel || 'Verify'}</span>
                        </>
                      )}
                    </button>
                  </form>

                  {verifyError && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-300 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>{verifyError}</span>
                    </div>
                  )}

                  {verifyResult && verifyResult.found && verifyResult.certificate && (
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/80 dark:border-emerald-800/80 pb-3">
                        <div className="inline-flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm sm:text-base">
                          <ShieldCheck className="w-5 h-5" />
                          <span>{uiLabel(lang, 'verified')}</span>
                        </div>
                        <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 font-semibold">
                          {verifyResult.certificate.certNo}
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-4 items-start">
                        {config.certVerifyShowPhoto && verifyResult.certificate.photo && (
                          <img
                            src={verifyResult.certificate.photo}
                            alt={verifyResult.certificate.studentName}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 rounded-xl object-cover border-2 border-white dark:border-slate-700 shadow-sm shrink-0"
                          />
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm flex-1 w-full">
                          <div>
                            <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              {uiLabel(lang, 'studentName')}
                            </p>
                            <p className="font-bold text-slate-900 dark:text-white">
                              {verifyResult.certificate.studentName || '—'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              {uiLabel(lang, 'studentId')}
                            </p>
                            <p className="font-mono font-semibold text-slate-900 dark:text-white">
                              {verifyResult.certificate.studentId || '—'}
                            </p>
                          </div>
                          <div className="sm:col-span-2">
                            <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              {uiLabel(lang, 'course')}
                            </p>
                            <p className="font-bold text-slate-900 dark:text-white">
                              {verifyResult.certificate.course || '—'}
                            </p>
                          </div>
                          {config.certVerifyShowGrade && verifyResult.certificate.grade && (
                            <div>
                              <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                {uiLabel(lang, 'grade')}
                              </p>
                              <p className="font-bold text-emerald-700 dark:text-emerald-300">
                                {verifyResult.certificate.grade}
                              </p>
                            </div>
                          )}
                          {config.certVerifyShowDates && verifyResult.certificate.issueDate && (
                            <div>
                              <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                {uiLabel(lang, 'issueDate')}
                              </p>
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {verifyResult.certificate.issueDate}
                              </p>
                            </div>
                          )}
                          {config.certVerifyShowDates &&
                            (verifyResult.certificate.startDate || verifyResult.certificate.endDate) && (
                              <div className="sm:col-span-2">
                                <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  {uiLabel(lang, 'period')}
                                </p>
                                <p className="font-semibold text-slate-900 dark:text-white">
                                  {verifyResult.certificate.startDate || '—'} →{' '}
                                  {verifyResult.certificate.endDate || '—'}
                                </p>
                              </div>
                            )}
                        </div>
                      </div>
                    </div>
                  )}

                  {verifyResult && !verifyResult.found && (
                    <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-4 flex items-start gap-3">
                      <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-red-700 dark:text-red-300">
                          {verifyResult.disabled
                            ? uiLabel(lang, 'disabledByAdmin')
                            : uiLabel(lang, 'notFoundTitle')}
                        </p>
                        {verifyResult.message && !verifyResult.disabled && (
                          <p className="text-xs text-red-600/90 dark:text-red-300/90 mt-0.5">
                            {verifyResult.message}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer
        style={footerTheme.style}
        className={`ctl-fs-footer border-t py-12 ${
          footerTheme.hasBg
            ? 'border-black/10 dark:border-white/10'
            : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 space-y-4">
              <div className="flex items-center gap-2.5">
                <img
                  src={logoSrc}
                  alt={config.brandName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 object-contain rounded-md bg-white"
                />
                <span
                  style={footerTheme.textColor ? { color: footerTheme.textColor } : undefined}
                  className={`font-display text-lg font-bold ${
                    footerTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {config.brandName}
                </span>
              </div>
              <p
                style={footerTheme.mutedColor ? { color: footerTheme.mutedColor } : undefined}
                className={`text-sm leading-relaxed max-w-xs ${
                  footerTheme.hasText ? '' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {config.footerDescription}
              </p>
              <div
                style={footerTheme.mutedColor ? { color: footerTheme.mutedColor } : undefined}
                className={`space-y-1.5 text-xs ${
                  footerTheme.hasText ? '' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {config.footerAddress && (
                  <p className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{config.footerAddress}</span>
                  </p>
                )}
                {config.footerPhone && (
                  <p className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{config.footerPhone}</span>
                  </p>
                )}
                {config.footerEmail && (
                  <p className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span>{config.footerEmail}</span>
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 pt-1">
                {config.facebookUrl && (
                  <a
                    href={config.facebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Facebook
                  </a>
                )}
                {config.youtubeUrl && (
                  <a
                    href={config.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    YouTube
                  </a>
                )}
                {cleanWhatsapp && (
                  <a
                    href={`https://wa.me/${cleanWhatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                )}
              </div>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-6">
              {config.footerColumns.map((col) => (
                <div key={col.id} className="space-y-3">
                  <h3
                    style={footerTheme.textColor ? { color: footerTheme.textColor } : undefined}
                    className={`text-sm font-bold ${
                      footerTheme.hasText ? '' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {col.title}
                  </h3>
                  <ul className="space-y-2">
                    {col.links.map((link) => (
                      <li key={link.id}>
                        <a
                          href={link.href}
                          onClick={(e) => {
                            e.preventDefault();
                            triggerAction(link.href);
                          }}
                          style={footerTheme.mutedColor ? { color: footerTheme.mutedColor } : undefined}
                          className={`text-sm transition-opacity hover:opacity-100 ${
                            footerTheme.hasText
                              ? ''
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div
            style={footerTheme.mutedColor ? { color: footerTheme.mutedColor } : undefined}
            className={`pt-6 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
              footerTheme.hasBg
                ? 'border-black/10 dark:border-white/10'
                : 'border-slate-100 dark:border-slate-800'
            } ${footerTheme.hasText ? '' : 'text-slate-500 dark:text-slate-400'}`}
          >
            <p>{config.footerCopyright}</p>
            <div className="flex items-center gap-2">
              <LanguageToggle variant="light" />
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{darkMode ? uiLabel(lang, 'lightMode') : uiLabel(lang, 'darkMode')}</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Course Details Modal (opened strictly on user click) */}
      {selectedCourse && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedCourse(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedCourse.category}
                  {selectedCourse.duration ? ` · ${selectedCourse.duration}` : ''}
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedCourse.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                aria-label="Close course details"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedCourse.description ||
                  'Hands-on practical training with live lab exercises and verified certificate upon completion.'}
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">{uiLabel(lang, 'instructor')}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {selectedCourse.instructor || 'Institute Faculty'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">{uiLabel(lang, 'courseFee')}</span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {selectedCourse.price || uiLabel(lang, 'contactForFee')}{' '}
                    {selectedCourse.oldPrice && (
                      <span className="text-slate-400 line-through font-normal ml-1">
                        {selectedCourse.oldPrice}
                      </span>
                    )}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {cleanWhatsapp && (
                  <a
                    href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                      `Hello! I would like to enroll in ${selectedCourse.title}.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {uiLabel(lang, 'whatsapp')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedCourse.enrollHref;
                    const interest: ContactInterest = {
                      type: 'course',
                      title: selectedCourse.title,
                      price: selectedCourse.price,
                    };
                    setSelectedCourse(null);
                    triggerAction(target || '#contact', undefined, interest);
                  }}
                  style={{ backgroundColor: accent }}
                  className="px-4 py-2 rounded-lg text-white text-xs font-semibold hover:opacity-95 cursor-pointer"
                >
                  {uiLabel(lang, 'enroll')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
