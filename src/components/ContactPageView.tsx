import React from 'react';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Moon,
  PhoneCall,
  Sun,
  X,
} from 'lucide-react';
import { LanguageToggle, useLanguage } from '../i18n/LanguageContext';
import { BRAND_LOGO_URL } from '../utils/image';
import {
  getLandingFontSizeAttrs,
  type LandingPageConfig,
} from '../utils/landingConfig';
import { uiLabel } from '../utils/landingTranslations';
import { ReceiptFooterAddress } from './ReceiptChrome';

export interface ContactInterest {
  type: 'course' | 'package';
  title: string;
  price?: string;
}

function toWaDigits(raw: string): string {
  const digits = raw.replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `88${digits}`;
  return digits;
}

function toTelHref(raw: string): string {
  const digits = raw.replace(/\D+/g, '');
  if (!digits) return '#';
  if (digits.startsWith('880')) return `tel:+${digits}`;
  if (digits.startsWith('0')) return `tel:+88${digits}`;
  return `tel:+${digits}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(91,61,245,${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function ContactPageView({
  config,
  darkMode,
  onToggleTheme,
  onBackHome,
  onOpenLogin,
  interest,
  onClearInterest,
  isPreview = false,
}: {
  config: LandingPageConfig;
  darkMode: boolean;
  onToggleTheme: () => void;
  onBackHome: () => void;
  onOpenLogin: () => void;
  interest?: ContactInterest | null;
  onClearInterest?: () => void;
  isPreview?: boolean;
}) {
  const { lang } = useLanguage();
  const accent = /^#[0-9a-fA-F]{3,6}$/.test(config.accentColor)
    ? config.accentColor
    : '#5B3DF5';
  const logoSrc = config.brandLogoUrl.trim() || BRAND_LOGO_URL;

  const pageStyle = config.sectionStyles?.contactPage;
  const hasCustomBg = Boolean(pageStyle?.bgColor?.trim());
  const hasCustomText = Boolean(pageStyle?.textColor?.trim());
  const wrapperStyle: React.CSSProperties | undefined =
    hasCustomBg || hasCustomText
      ? {
          ...(hasCustomBg ? { backgroundColor: pageStyle!.bgColor } : {}),
          ...(hasCustomText ? { color: pageStyle!.textColor } : {}),
        }
      : undefined;

  const phones = (config.contactPagePhones || [])
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  const primaryWa = toWaDigits(phones[0] || config.whatsappNumber || '');
  const contactEmail = (config.contactPageEmail || config.footerEmail || '').trim();
  const inquiryMessage = interest
    ? `Hello Computer Training Land! I would like to enroll in ${interest.title}${
        interest.price ? ` (${interest.price})` : ''
      }. Please share the next batch details.`
    : '';

  const showBanner = Boolean(interest && config.contactPageShowInquiryBanner !== false);
  const mapUrl = (config.contactPageMapUrl || '').trim();

  const fontAttrs = getLandingFontSizeAttrs(config.fontSizes);
  const rootStyle: React.CSSProperties = {
    ...(fontAttrs.style as React.CSSProperties),
    ...(wrapperStyle || {}),
  };

  return (
    <div
      data-fs-active={fontAttrs['data-fs-active']}
      style={rootStyle}
      className={`ctl-landing-root min-h-screen overflow-x-clip flex flex-col transition-colors ${
        hasCustomBg ? '' : 'bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100'
      }`}
    >
      {/* Top Bar matching Landing Page header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{uiLabel(lang, 'backToHome')}</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <img
              src={logoSrc}
              alt={config.brandName}
              className="w-8 h-8 rounded-lg object-contain bg-white border border-slate-200/80 p-0.5 shrink-0"
            />
            <span className="ctl-fs-brand hidden sm:inline font-display font-bold text-sm sm:text-base truncate text-slate-900 dark:text-white">
              {config.brandName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageToggle />
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isPreview) onOpenLogin();
              }}
              style={{ backgroundColor: accent }}
              className="ctl-fs-btn px-3 sm:px-4 py-1.5 rounded-lg text-white text-xs sm:text-sm font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
            >
              {config.loginButtonLabel}
            </button>
          </div>
        </div>
      </header>

      {/* Main Contact CTL Card (matches Student Portal Contact CTL design) */}
      <main className="flex-1 px-4 sm:px-6 py-10 sm:py-14 flex items-start justify-center">
        <section className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6 text-slate-900 dark:text-slate-100">
          {/* Header — Logo + Institute Name + Subtitle */}
          <div className="flex items-center gap-4">
            <img
              src={logoSrc}
              alt={config.contactPageTitle || config.brandName}
              className="w-16 h-16 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-1 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h1 className="ctl-fs-section-title font-display text-xl sm:text-2xl font-bold leading-tight">
                {config.contactPageTitle || config.brandName}
              </h1>
              {config.contactPageSubtitle && (
                <p className="ctl-fs-body text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {config.contactPageSubtitle}
                </p>
              )}
            </div>
          </div>

          {/* Pre-filled Course / Package Enrollment Banner */}
          {showBanner && interest && (
            <div
              style={{
                borderColor: hexToRgba(accent, 0.3),
                backgroundColor: hexToRgba(accent, 0.06),
              }}
              className="rounded-xl border p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p
                    style={{ color: accent }}
                    className="text-[11px] font-bold uppercase tracking-wider"
                  >
                    {uiLabel(lang, 'enrollmentInquiry')} ·{' '}
                    {interest.type === 'package'
                      ? uiLabel(lang, 'packageLabel')
                      : uiLabel(lang, 'courseLabel')}
                  </p>
                  <p className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    {interest.title}
                    {interest.price ? (
                      <span className="ml-2 text-sm font-extrabold tabular-nums opacity-80">
                        ({interest.price})
                      </span>
                    ) : null}
                  </p>
                </div>
                {onClearInterest && (
                  <button
                    type="button"
                    onClick={onClearInterest}
                    aria-label="Clear selected item"
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {primaryWa && (
                  <a
                    href={`https://wa.me/${primaryWa}?text=${encodeURIComponent(inquiryMessage)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {uiLabel(lang, 'enrollViaWhatsapp')}
                  </a>
                )}
                {contactEmail && (
                  <a
                    href={`mailto:${contactEmail}?subject=${encodeURIComponent(
                      `Enrollment Inquiry: ${interest.title}`
                    )}&body=${encodeURIComponent(inquiryMessage)}`}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    {uiLabel(lang, 'sendEmailInquiry')}
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Address Card (matches Student Portal Contact CTL) */}
          {config.contactPageAddress && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#0E7490] shrink-0 mt-0.5" />
              <div className="text-sm font-medium leading-relaxed space-y-2">
                <p>{config.contactPageAddress}</p>
                {mapUrl && /^https?:\/\//i.test(mapUrl) && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E7490] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {uiLabel(lang, 'openMap')}
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Phone & WhatsApp Cards (matches Student Portal Call Now / WhatsApp layout) */}
          {phones.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {phones.map((num, idx) => {
                const waDigits = toWaDigits(num);
                const waHref = inquiryMessage
                  ? `https://wa.me/${waDigits}?text=${encodeURIComponent(inquiryMessage)}`
                  : `https://wa.me/${waDigits}`;
                return (
                  <div
                    key={`${num}-${idx}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5"
                  >
                    <p className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                      {num}
                    </p>
                    <div className="flex items-center gap-2">
                      <a
                        href={toTelHref(num)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#2186F5] hover:bg-blue-600 text-white text-xs font-semibold"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        {uiLabel(lang, 'callNow')}
                      </a>
                      {waDigits && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Optional Hours & Email Row */}
          {(config.contactPageHours || contactEmail) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {config.contactPageHours && (
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold text-slate-700 dark:text-slate-300">
                      {uiLabel(lang, 'officeHours')}
                    </p>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                      {config.contactPageHours}
                    </p>
                  </div>
                </div>
              )}
              {contactEmail && (
                <a
                  href={`mailto:${contactEmail}`}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 flex items-start gap-2.5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <Mail className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div className="text-xs min-w-0">
                    <p className="font-semibold text-slate-700 dark:text-slate-300">
                      {uiLabel(lang, 'emailUs')}
                    </p>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                      {contactEmail}
                    </p>
                  </div>
                </a>
              )}
            </div>
          )}

          {/* Optional Custom Admission Note */}
          {config.contactPageNote && (
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-center bg-slate-50 dark:bg-slate-950/40 rounded-xl px-4 py-3 border border-slate-100 dark:border-slate-800">
              {config.contactPageNote}
            </p>
          )}

          {/* Standard Receipt Footer Strip matching Student Portal */}
          <ReceiptFooterAddress />
        </section>
      </main>
    </div>
  );
}
