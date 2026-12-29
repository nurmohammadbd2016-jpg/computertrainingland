import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  Globe,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CourseItem } from '../types';
import { compressImageToDataUrl } from '../utils/image';
import {
  ALT_HERO_GIRL_IMAGE,
  DEFAULT_HERO_GIRL_IMAGE,
  DEFAULT_LANDING_CONFIG,
  DEFAULT_LANDING_FONT_SIZES,
  normalizeLandingConfig,
  type HeroImageStyle,
  type LandingCategoryItem,
  type LandingCourseItem,
  type LandingFeatureItem,
  type LandingFontSizes,
  type LandingFooterColumn,
  type LandingNavLink,
  type LandingPackageItem,
  type LandingPageConfig,
  type LandingSectionStyle,
  type LandingSectionStyles,
  type LandingTestimonialItem,
} from '../utils/landingConfig';
import { ContactPageView } from './ContactPageView';
import { LandingPageView } from './LandingPageView';
import { Field, inputClass } from './ui';

type EditorTab =
  | 'brand'
  | 'hero'
  | 'search'
  | 'features'
  | 'courses'
  | 'packages'
  | 'banner'
  | 'testimonials'
  | 'footer'
  | 'verify'
  | 'contact'
  | 'colors'
  | 'fonts'
  | 'preview';

const SECTION_STYLE_META: Array<{
  key: keyof LandingSectionStyles;
  label: string;
  supportsGradient?: boolean;
}> = [
  { key: 'header', label: 'Header / Top Navigation Bar' },
  { key: 'hero', label: 'Hero Section', supportsGradient: true },
  { key: 'partners', label: 'Skills & Partners Strip' },
  { key: 'search', label: 'Course Search & Categories' },
  { key: 'features', label: 'Why Choose Us Section' },
  { key: 'courses', label: 'Popular Courses Section' },
  { key: 'packages', label: 'Package Offers Section' },
  { key: 'banner', label: 'Promo / Highlight Banner', supportsGradient: true },
  { key: 'testimonials', label: 'Reviews / Testimonials' },
  { key: 'newsletter', label: 'Contact / Batch Updates' },
  { key: 'certVerify', label: 'Verify Certificate Section' },
  { key: 'contactPage', label: 'Contact CTL Page' },
  { key: 'footer', label: 'Footer' },
];

function getAutoContrastText(hex: string): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return '#0F172A';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.58 ? '#FFFFFF' : '#0F172A';
}

const COLOR_PRESETS: Array<{
  name: string;
  accentColor?: string;
  styles: Partial<LandingSectionStyles>;
}> = [
  {
    name: 'Default Clean',
    styles: {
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
      footer: { bgColor: '', textColor: '' },
    },
  },
  {
    name: 'Emerald Fresh',
    accentColor: '#059669',
    styles: {
      header: { bgColor: '#064E3B', textColor: '#FFFFFF' },
      hero: { bgColor: '#ECFDF5', bgGradientEnd: '#FFFFFF', textColor: '#064E3B' },
      partners: { bgColor: '#D1FAE5', textColor: '#065F46' },
      packages: { bgColor: '#F0FDF4', textColor: '#064E3B' },
      banner: { bgColor: '#059669', bgGradientEnd: '#065F46', textColor: '#FFFFFF' },
      footer: { bgColor: '#022C22', textColor: '#ECFDF5' },
    },
  },
  {
    name: 'Royal Violet',
    accentColor: '#5B3DF5',
    styles: {
      header: { bgColor: '#1E1B4B', textColor: '#FFFFFF' },
      hero: { bgColor: '#F5F3FF', bgGradientEnd: '#EEF2FF', textColor: '#1E1B4B' },
      packages: { bgColor: '#F5F3FF', textColor: '#1E1B4B' },
      banner: { bgColor: '#5B3DF5', bgGradientEnd: '#312E81', textColor: '#FFFFFF' },
      newsletter: { bgColor: '#EDE9FE', textColor: '#1E1B4B' },
      footer: { bgColor: '#0F172A', textColor: '#E2E8F0' },
    },
  },
  {
    name: 'Midnight Navy',
    accentColor: '#3B82F6',
    styles: {
      header: { bgColor: '#0F172A', textColor: '#F8FAFC' },
      hero: { bgColor: '#0F172A', bgGradientEnd: '#1E3A8A', textColor: '#F8FAFC' },
      partners: { bgColor: '#1E293B', textColor: '#E2E8F0' },
      search: { bgColor: '#FFFFFF', textColor: '#0F172A' },
      features: { bgColor: '#F8FAFC', textColor: '#0F172A' },
      packages: { bgColor: '#EFF6FF', textColor: '#0F172A' },
      banner: { bgColor: '#1D4ED8', bgGradientEnd: '#0F172A', textColor: '#FFFFFF' },
      footer: { bgColor: '#020617', textColor: '#E2E8F0' },
    },
  },
  {
    name: 'Warm Cream',
    accentColor: '#D97706',
    styles: {
      header: { bgColor: '#FFFBEB', textColor: '#451A03' },
      hero: { bgColor: '#FFFBEB', bgGradientEnd: '#FEF3C7', textColor: '#451A03' },
      packages: { bgColor: '#FFFBEB', textColor: '#451A03' },
      banner: { bgColor: '#D97706', bgGradientEnd: '#92400E', textColor: '#FFFFFF' },
      footer: { bgColor: '#292524', textColor: '#F5F5F4' },
    },
  },
];

const ACCENT_SWATCHES = [
  { name: 'Violet', value: '#5B3DF5' },
  { name: 'Royal Blue', value: '#1D4ED8' },
  { name: 'Indigo', value: '#4F46E5' },
  { name: 'Emerald', value: '#059669' },
  { name: 'Teal', value: '#0D9488' },
  { name: 'Rose', value: '#E11D48' },
  { name: 'Amber', value: '#D97706' },
];

const CATEGORY_ICONS: Array<LandingCategoryItem['icon']> = [
  'book',
  'monitor',
  'palette',
  'code',
  'megaphone',
  'cpu',
  'award',
  'briefcase',
];

const FEATURE_ICONS: Array<LandingFeatureItem['icon']> = [
  'users',
  'clock',
  'layers',
  'award',
  'shield',
  'laptop',
  'check',
  'globe',
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function ImageInputRow({
  label,
  value,
  onChange,
  maxSize = 640,
  placeholder = 'https://... or upload image',
  preserveAlpha = false,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  maxSize?: number;
  placeholder?: string;
  preserveAlpha?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, maxSize, 0.72, preserveAlpha);
      onChange(dataUrl);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${inputClass} py-1.5 text-xs flex-1`}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFile(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 whitespace-nowrap"
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          Upload
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Clear image"
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </Field>
  );
}

export function LandingPageEditorView({
  config,
  sheetCourses,
  darkMode,
  webAppUrl = '',
  onSaveConfig,
  onResetConfig,
  onNotify,
}: {
  config: LandingPageConfig;
  sheetCourses: CourseItem[];
  darkMode: boolean;
  webAppUrl?: string;
  onSaveConfig: (next: LandingPageConfig) => Promise<{ syncedToCloud: boolean; note?: string }>;
  onResetConfig: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [draft, setDraft] = useState<LandingPageConfig>(config);
  const [tab, setTab] = useState<EditorTab>('brand');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const subscriberEmails = useMemo(() => {
    try {
      const raw = localStorage.getItem('ctl_newsletter_emails');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? (parsed as Array<{ email: string; at: string }>)
        : [];
    } catch {
      return [];
    }
  }, [tab]);

  function patch(partial: Partial<LandingPageConfig>) {
    setDraft((prev) => ({ ...prev, ...partial }));
    setSavedMsg('');
  }

  async function handleSave() {
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await onSaveConfig(draft);
      setSavedMsg(
        res.syncedToCloud
          ? 'Published to website & synced to Google Sheets cloud!'
          : res.note || 'Saved locally on this browser. Update Code.gs v12 to sync & verify certificates across all devices.'
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save homepage settings.'
      );
    } finally {
      setSaving(false);
    }
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ctl-homepage-config.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const normalized = normalizeLandingConfig(JSON.parse(text));
      setDraft(normalized);
      setSavedMsg('Imported JSON into editor — click Save & Publish to apply.');
    } catch {
      onNotify('error', 'Invalid homepage JSON file.');
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  }

  async function handleReset() {
    setDraft(DEFAULT_LANDING_CONFIG);
    await onResetConfig();
    setSavedMsg('Homepage reset to default Computer Training Land content.');
  }

  function handleImportFromSettingsCourses() {
    if (!sheetCourses.length) {
      onNotify('info', 'No courses found in Settings tab yet.');
      return;
    }
    const imported: LandingCourseItem[] = sheetCourses.map((c, idx) => ({
      id: makeId(`course-${idx}`),
      title: c.name,
      category: draft.categories[1]?.label || 'Office Apps',
      tag: idx === 0 ? 'Popular' : '',
      instructor: 'CTL Faculty',
      rating: '4.9',
      studentsCount: '100+',
      duration: '3 Months',
      price: c.price ? `৳${c.price}` : 'Contact',
      oldPrice: '',
      imageUrl: '',
      description: c.description || 'Practical hands-on training with verified certificate.',
      enrollHref: '#contact',
    }));
    patch({ courses: imported });
    onNotify('success', `Loaded ${imported.length} courses from Settings. Click Save & Publish to keep them.`);
  }

  const tabs: Array<{ id: EditorTab; label: string }> = [
    { id: 'brand', label: 'Brand & Theme' },
    { id: 'hero', label: 'Hero' },
    { id: 'search', label: 'Partners & Search' },
    { id: 'features', label: 'Why Us' },
    { id: 'courses', label: `Courses (${draft.courses.length})` },
    { id: 'packages', label: `Packages (${draft.packages.length})` },
    { id: 'banner', label: 'Promo Banner' },
    { id: 'testimonials', label: `Reviews (${draft.testimonials.length})` },
    { id: 'footer', label: 'Newsletter & Footer' },
    { id: 'verify', label: 'Verify Certificate' },
    { id: 'contact', label: 'Contact Page' },
    { id: 'colors', label: 'Colors & Backgrounds' },
    { id: 'fonts', label: 'Font Sizes' },
    { id: 'preview', label: 'Live Preview' },
  ];

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Globe className="w-5 h-5 text-[#5B3DF5]" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Homepage &amp; Landing Page Editor
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize every section, color, course, review, image, and link shown before Login.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab(tab === 'preview' ? 'brand' : 'preview')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            {tab === 'preview' ? 'Back to Edit' : 'Live Preview'}
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportJson(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={() => void handleReset()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5B3DF5] hover:bg-[#4A2EE0] text-white text-xs font-bold disabled:opacity-50 whitespace-nowrap shadow-sm"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save &amp; Publish
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-slate-100 dark:bg-slate-900/70 p-1.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-slate-800 text-[#5B3DF5] dark:text-violet-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Live Preview Tab */}
      {tab === 'preview' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-md bg-white dark:bg-slate-950">
          <LandingPageView
            config={draft}
            darkMode={darkMode}
            onToggleTheme={() => undefined}
            onOpenLogin={() => undefined}
            webAppUrl={webAppUrl}
            isPreview={true}
          />
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          {/* BRAND & THEME */}
          {tab === 'brand' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Institute / Brand Name">
                  <input
                    value={draft.brandName}
                    onChange={(e) => patch({ brandName: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
                <Field label="Top-Right Login Button Label">
                  <input
                    value={draft.loginButtonLabel}
                    onChange={(e) => patch({ loginButtonLabel: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
              </div>

              <ImageInputRow
                label="Custom Logo URL (leave empty to use default CTL logo)"
                value={draft.brandLogoUrl}
                onChange={(brandLogoUrl) => patch({ brandLogoUrl })}
                maxSize={200}
              />

              <Field label="Primary Accent Color">
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_SWATCHES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => patch({ accentColor: s.value })}
                      title={s.name}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                        draft.accentColor.toLowerCase() === s.value.toLowerCase()
                          ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: s.value }}
                      />
                      {s.name}
                    </button>
                  ))}
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(draft.accentColor) ? draft.accentColor : '#5B3DF5'}
                    onChange={(e) => patch({ accentColor: e.target.value })}
                    className="w-9 h-8 rounded cursor-pointer border border-slate-200"
                    aria-label="Custom accent color"
                  />
                  <input
                    value={draft.accentColor}
                    onChange={(e) => patch({ accentColor: e.target.value })}
                    className={`${inputClass} py-1 text-xs font-mono w-24`}
                  />
                </div>
              </Field>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Header Navigation Links (max 5 recommended)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        navLinks: [
                          ...draft.navLinks,
                          { id: makeId('nav'), label: 'New Link', href: '#courses' } as LandingNavLink,
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B3DF5] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Link
                  </button>
                </div>
                {draft.navLinks.map((link, idx) => (
                  <div key={link.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      value={link.label}
                      onChange={(e) =>
                        patch({
                          navLinks: draft.navLinks.map((l, i) =>
                            i === idx ? { ...l, label: e.target.value } : l
                          ),
                        })
                      }
                      placeholder="Label"
                      className={`${inputClass} sm:col-span-5 py-1.5 text-xs`}
                    />
                    <input
                      value={link.href}
                      onChange={(e) =>
                        patch({
                          navLinks: draft.navLinks.map((l, i) =>
                            i === idx ? { ...l, href: e.target.value } : l
                          ),
                        })
                      }
                      placeholder="#courses, #why, #contact, login, https://..."
                      className={`${inputClass} sm:col-span-6 py-1.5 text-xs font-mono`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        patch({ navLinks: draft.navLinks.filter((_, i) => i !== idx) })
                      }
                      className="sm:col-span-1 p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 justify-self-end"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* HERO */}
          {tab === 'hero' && (
            <div className="space-y-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showHero}
                  onChange={(e) => patch({ showHero: e.target.checked })}
                />
                Show Hero Section
              </label>

              <Field label="Hero Kicker (small text above headline)">
                <input
                  value={draft.heroKicker}
                  onChange={(e) => patch({ heroKicker: e.target.value })}
                  className={`${inputClass} py-1.5 text-sm`}
                />
              </Field>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Field label="Headline Start">
                  <input
                    value={draft.heroTitleStart}
                    onChange={(e) => patch({ heroTitleStart: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
                <Field label="Highlighted Words (accent color)">
                  <input
                    value={draft.heroTitleHighlight}
                    onChange={(e) => patch({ heroTitleHighlight: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
                <Field label="Headline End">
                  <input
                    value={draft.heroTitleEnd}
                    onChange={(e) => patch({ heroTitleEnd: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
              </div>

              <Field label="Hero Subtitle">
                <textarea
                  rows={2}
                  value={draft.heroSubtitle}
                  onChange={(e) => patch({ heroSubtitle: e.target.value })}
                  className={`${inputClass} text-sm`}
                />
              </Field>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
                  <p className="text-xs font-bold">Primary Button</p>
                  <input
                    value={draft.heroPrimaryCtaLabel}
                    onChange={(e) => patch({ heroPrimaryCtaLabel: e.target.value })}
                    placeholder="Button text"
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                  <select
                    value={draft.heroPrimaryCtaAction}
                    onChange={(e) =>
                      patch({
                        heroPrimaryCtaAction: e.target.value as LandingPageConfig['heroPrimaryCtaAction'],
                      })
                    }
                    className={`${inputClass} py-1.5 text-xs`}
                  >
                    <option value="courses">Scroll to Courses</option>
                    <option value="login">Open Login Page</option>
                    <option value="contact">Scroll to Contact / Updates</option>
                    <option value="url">Open Custom URL</option>
                  </select>
                  {draft.heroPrimaryCtaAction === 'url' && (
                    <input
                      value={draft.heroPrimaryCtaUrl}
                      onChange={(e) => patch({ heroPrimaryCtaUrl: e.target.value })}
                      placeholder="https://..."
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
                  <p className="text-xs font-bold">Secondary Button</p>
                  <input
                    value={draft.heroSecondaryCtaLabel}
                    onChange={(e) => patch({ heroSecondaryCtaLabel: e.target.value })}
                    placeholder="Button text"
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                  <select
                    value={draft.heroSecondaryCtaAction}
                    onChange={(e) =>
                      patch({
                        heroSecondaryCtaAction: e.target.value as LandingPageConfig['heroSecondaryCtaAction'],
                      })
                    }
                    className={`${inputClass} py-1.5 text-xs`}
                  >
                    <option value="login">Open Login Page</option>
                    <option value="courses">Scroll to Courses</option>
                    <option value="contact">Scroll to Contact / Updates</option>
                    <option value="url">Open Custom URL</option>
                  </select>
                  {draft.heroSecondaryCtaAction === 'url' && (
                    <input
                      value={draft.heroSecondaryCtaUrl}
                      onChange={(e) => patch({ heroSecondaryCtaUrl: e.target.value })}
                      placeholder="https://..."
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-violet-200/80 dark:border-violet-800/60 bg-violet-50/50 dark:bg-violet-950/20 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Hero Animated Girl Photo &amp; Display Style
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => patch({ heroImageUrl: DEFAULT_HERO_GIRL_IMAGE })}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                        draft.heroImageUrl === DEFAULT_HERO_GIRL_IMAGE
                          ? 'border-[#5B3DF5] bg-[#5B3DF5] text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      Use Default 3D Girl
                    </button>
                    <button
                      type="button"
                      onClick={() => patch({ heroImageUrl: ALT_HERO_GIRL_IMAGE })}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                        draft.heroImageUrl === ALT_HERO_GIRL_IMAGE
                          ? 'border-[#5B3DF5] bg-[#5B3DF5] text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      Use Illustrated Girl
                    </button>
                  </div>
                </div>

                <ImageInputRow
                  label="Upload Girl Photo / Custom Hero Image URL (PNG transparency preserved)"
                  value={draft.heroImageUrl}
                  onChange={(heroImageUrl) => patch({ heroImageUrl })}
                  maxSize={720}
                  preserveAlpha={true}
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                  <Field label="Upload Display Style">
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'blob', label: 'Violet Blob' },
                          { id: 'card', label: 'Framed Card' },
                          { id: 'circle', label: 'Circle Halo' },
                          { id: 'plain', label: 'Clean Plain' },
                          { id: 'none', label: 'None (PNG)' },
                        ] as Array<{ id: HeroImageStyle; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patch({ heroImageStyle: opt.id })}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                            opt.id === 'none' ? 'col-span-2' : ''
                          } ${
                            draft.heroImageStyle === opt.id
                              ? 'border-[#5B3DF5] bg-[#5B3DF5]/10 text-[#5B3DF5] dark:text-violet-300'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="Image Fit">
                    <select
                      value={draft.heroImageFit || 'contain'}
                      onChange={(e) =>
                        patch({
                          heroImageFit: e.target.value === 'cover' ? 'cover' : 'contain',
                        })
                      }
                      className={`${inputClass} py-1.5 text-xs`}
                    >
                      <option value="contain">Contain (Full Portrait)</option>
                      <option value="cover">Cover (Fill Frame)</option>
                    </select>
                  </Field>

                  <Field label="Motion Effect">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer pt-1.5">
                      <input
                        type="checkbox"
                        checked={draft.heroAnimationEnabled !== false}
                        onChange={(e) =>
                          patch({ heroAnimationEnabled: e.target.checked })
                        }
                      />
                      Enable floating animation
                    </label>
                  </Field>
                </div>

                {draft.heroImageUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={draft.heroImageUrl}
                      alt="Hero preview"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-contain border border-slate-200 dark:border-slate-700 p-1 shrink-0 bg-white"
                      style={
                        draft.heroImageStyle === 'none'
                          ? {
                              backgroundImage:
                                'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                              backgroundSize: '12px 12px',
                              backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                            }
                          : undefined
                      }
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Tip: Choose <strong>None (PNG)</strong> when uploading a transparent PNG so it displays cleanly with no background blob, glow, border, or shadow. Use <strong>Violet Blob</strong> for white-background portraits, or <strong>Framed Card / Circle Halo</strong> for studio photos.
                    </p>
                  </div>
                )}
              </div>

              <Field label="Trust Checkpoints (one per line)">
                <textarea
                  rows={3}
                  value={draft.heroTrustPoints.join('\n')}
                  onChange={(e) =>
                    patch({ heroTrustPoints: e.target.value.split('\n') })
                  }
                  className={`${inputClass} text-xs`}
                />
              </Field>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {draft.heroStats.slice(0, 2).map((stat, idx) => (
                  <div key={stat.id} className="grid grid-cols-2 gap-2">
                    <Field label={`Stat ${idx + 1} Value`}>
                      <input
                        value={stat.value}
                        onChange={(e) =>
                          patch({
                            heroStats: draft.heroStats.map((s, i) =>
                              i === idx ? { ...s, value: e.target.value } : s
                            ),
                          })
                        }
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                    </Field>
                    <Field label={`Stat ${idx + 1} Label`}>
                      <input
                        value={stat.label}
                        onChange={(e) =>
                          patch({
                            heroStats: draft.heroStats.map((s, i) =>
                              i === idx ? { ...s, label: e.target.value } : s
                            ),
                          })
                        }
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                    </Field>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Rating Value">
                  <input
                    value={draft.heroRatingValue}
                    onChange={(e) => patch({ heroRatingValue: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
                <Field label="Rating Caption">
                  <input
                    value={draft.heroRatingLabel}
                    onChange={(e) => patch({ heroRatingLabel: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
              </div>
            </div>
          )}

          {/* PARTNERS & SEARCH */}
          {tab === 'search' && (
            <div className="space-y-5">
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showPartners}
                    onChange={(e) => patch({ showPartners: e.target.checked })}
                  />
                  Show Partners / Skills Strip
                </label>
                <Field label="Strip Label">
                  <input
                    value={draft.partnersLabel}
                    onChange={(e) => patch({ partnersLabel: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
                <Field label="Partner / Tool Names (comma separated)">
                  <input
                    value={draft.partners.join(', ')}
                    onChange={(e) =>
                      patch({
                        partners: e.target.value.split(',').map((s) => s.trim()),
                      })
                    }
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
              </div>

              <hr className="border-slate-200 dark:border-slate-800" />

              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showSearchSection}
                    onChange={(e) => patch({ showSearchSection: e.target.checked })}
                  />
                  Show Course Search &amp; Category Filters
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <Field label="Section Title">
                    <input
                      value={draft.searchSectionTitle}
                      onChange={(e) => patch({ searchSectionTitle: e.target.value })}
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  </Field>
                  <Field label="Search Placeholder">
                    <input
                      value={draft.searchPlaceholder}
                      onChange={(e) => patch({ searchPlaceholder: e.target.value })}
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  </Field>
                  <Field label="Search Button Label">
                    <input
                      value={draft.searchButtonLabel}
                      onChange={(e) => patch({ searchButtonLabel: e.target.value })}
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  </Field>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold">Category Filter Buttons</p>
                    <button
                      type="button"
                      onClick={() =>
                        patch({
                          categories: [
                            ...draft.categories,
                            { id: makeId('cat'), label: 'New Category', icon: 'monitor' },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B3DF5] hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Category
                    </button>
                  </div>
                  {draft.categories.map((cat, idx) => (
                    <div key={cat.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        value={cat.label}
                        onChange={(e) =>
                          patch({
                            categories: draft.categories.map((c, i) =>
                              i === idx ? { ...c, label: e.target.value } : c
                            ),
                          })
                        }
                        className={`${inputClass} sm:col-span-6 py-1.5 text-xs`}
                      />
                      <select
                        value={cat.icon}
                        onChange={(e) =>
                          patch({
                            categories: draft.categories.map((c, i) =>
                              i === idx
                                ? { ...c, icon: e.target.value as LandingCategoryItem['icon'] }
                                : c
                            ),
                          })
                        }
                        className={`${inputClass} sm:col-span-5 py-1.5 text-xs`}
                      >
                        {CATEGORY_ICONS.map((icon) => (
                          <option key={icon} value={icon}>
                            Icon: {icon}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          patch({
                            categories: draft.categories.filter((_, i) => i !== idx),
                          })
                        }
                        className="sm:col-span-1 p-1.5 text-red-500 hover:bg-red-50 rounded-lg justify-self-end"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* FEATURES */}
          {tab === 'features' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showFeatures}
                    onChange={(e) => patch({ showFeatures: e.target.checked })}
                  />
                  Show Why Choose Us Section
                </label>
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      features: [
                        ...draft.features,
                        {
                          id: makeId('feat'),
                          title: 'New Benefit',
                          description: 'Short clear benefit description.',
                          icon: 'check',
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B3DF5] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Feature Card
                </button>
              </div>
              <Field label="Section Title">
                <input
                  value={draft.featuresTitle}
                  onChange={(e) => patch({ featuresTitle: e.target.value })}
                  className={`${inputClass} py-1.5 text-sm`}
                />
              </Field>
              <div className="space-y-3">
                {draft.features.map((feat, idx) => (
                  <div
                    key={feat.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        value={feat.title}
                        onChange={(e) =>
                          patch({
                            features: draft.features.map((f, i) =>
                              i === idx ? { ...f, title: e.target.value } : f
                            ),
                          })
                        }
                        placeholder="Title"
                        className={`${inputClass} sm:col-span-6 py-1.5 text-xs font-semibold`}
                      />
                      <select
                        value={feat.icon}
                        onChange={(e) =>
                          patch({
                            features: draft.features.map((f, i) =>
                              i === idx
                                ? { ...f, icon: e.target.value as LandingFeatureItem['icon'] }
                                : f
                            ),
                          })
                        }
                        className={`${inputClass} sm:col-span-5 py-1.5 text-xs`}
                      >
                        {FEATURE_ICONS.map((icon) => (
                          <option key={icon} value={icon}>
                            Icon: {icon}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          patch({ features: draft.features.filter((_, i) => i !== idx) })
                        }
                        className="sm:col-span-1 p-1.5 text-red-500 hover:bg-red-50 rounded-lg justify-self-end"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      value={feat.description}
                      onChange={(e) =>
                        patch({
                          features: draft.features.map((f, i) =>
                            i === idx ? { ...f, description: e.target.value } : f
                          ),
                        })
                      }
                      placeholder="Short description"
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* COURSES */}
          {tab === 'courses' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showCourses}
                    onChange={(e) => patch({ showCourses: e.target.checked })}
                  />
                  Show Popular Courses Section
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleImportFromSettingsCourses}
                    className="px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-xs font-semibold text-blue-700 dark:text-blue-300"
                  >
                    Import from Settings Courses ({sheetCourses.length})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        courses: [
                          ...draft.courses,
                          {
                            id: makeId('course'),
                            title: 'New Course',
                            category: draft.categories[1]?.label || 'Office Apps',
                            tag: '',
                            instructor: 'Instructor Name',
                            rating: '4.9',
                            studentsCount: '50+',
                            duration: '3 Months',
                            price: '৳3,000',
                            oldPrice: '',
                            imageUrl: '',
                            description: 'Course syllabus and practical training highlights.',
                            enrollHref: '#contact',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#5B3DF5] text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Course
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Section Heading">
                  <input
                    value={draft.coursesTitle}
                    onChange={(e) => patch({ coursesTitle: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
                <Field label="View All Button Label">
                  <input
                    value={draft.coursesViewAllLabel}
                    onChange={(e) => patch({ coursesViewAllLabel: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
              </div>

              <div className="space-y-3">
                {draft.courses.map((course, idx) => (
                  <div
                    key={course.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Course #{idx + 1}: {course.title}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          patch({ courses: draft.courses.filter((_, i) => i !== idx) })
                        }
                        className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <input
                        value={course.title}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, title: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Course Title"
                        className={`${inputClass} sm:col-span-2 py-1.5 text-xs`}
                      />
                      <input
                        value={course.category}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, category: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Category"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={course.tag}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, tag: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Optional tag (e.g. Popular)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={course.instructor}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, instructor: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Instructor"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={course.duration}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, duration: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Duration (e.g. 3 Months)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={course.price}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, price: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Fee (e.g. ৳3,500)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={course.oldPrice}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, oldPrice: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Old fee (optional)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={course.rating}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, rating: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Rating (e.g. 4.9)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={course.studentsCount}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, studentsCount: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Students (e.g. 200+)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={course.enrollHref}
                        onChange={(e) =>
                          patch({
                            courses: draft.courses.map((c, i) =>
                              i === idx ? { ...c, enrollHref: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Enroll action (#contact / login / tel:...)"
                        className={`${inputClass} sm:col-span-2 py-1.5 text-xs font-mono`}
                      />
                    </div>
                    <ImageInputRow
                      label="Thumbnail Image URL or Upload (leave empty for styled card)"
                      value={course.imageUrl}
                      onChange={(imageUrl) =>
                        patch({
                          courses: draft.courses.map((c, i) =>
                            i === idx ? { ...c, imageUrl } : c
                          ),
                        })
                      }
                      maxSize={480}
                    />
                    <input
                      value={course.description}
                      onChange={(e) =>
                        patch({
                          courses: draft.courses.map((c, i) =>
                            i === idx ? { ...c, description: e.target.value } : c
                          ),
                        })
                      }
                      placeholder="Short course description shown in details popup"
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PROMO BANNER */}
          {tab === 'banner' && (
            <div className="space-y-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showBanner}
                  onChange={(e) => patch({ showBanner: e.target.checked })}
                />
                Show Highlight Banner Section
              </label>
              <Field label="Banner Headline">
                <input
                  value={draft.bannerTitle}
                  onChange={(e) => patch({ bannerTitle: e.target.value })}
                  className={`${inputClass} py-1.5 text-sm`}
                />
              </Field>
              <Field label="Banner Subtitle">
                <textarea
                  rows={2}
                  value={draft.bannerSubtitle}
                  onChange={(e) => patch({ bannerSubtitle: e.target.value })}
                  className={`${inputClass} text-sm`}
                />
              </Field>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Field label="Button Label">
                  <input
                    value={draft.bannerCtaLabel}
                    onChange={(e) => patch({ bannerCtaLabel: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
                <Field label="Button Action">
                  <select
                    value={draft.bannerCtaAction}
                    onChange={(e) =>
                      patch({
                        bannerCtaAction: e.target.value as LandingPageConfig['bannerCtaAction'],
                      })
                    }
                    className={`${inputClass} py-1.5 text-xs`}
                  >
                    <option value="login">Open Login Page</option>
                    <option value="courses">Scroll to Courses</option>
                    <option value="contact">Scroll to Contact</option>
                    <option value="url">Open Custom URL</option>
                  </select>
                </Field>
                <Field label="Custom URL (if selected)">
                  <input
                    value={draft.bannerCtaUrl}
                    onChange={(e) => patch({ bannerCtaUrl: e.target.value })}
                    placeholder="https://..."
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
              </div>
              <ImageInputRow
                label="Banner Side Image (optional)"
                value={draft.bannerImageUrl}
                onChange={(bannerImageUrl) => patch({ bannerImageUrl })}
                maxSize={560}
              />
            </div>
          )}

          {/* TESTIMONIALS */}
          {tab === 'testimonials' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showTestimonials}
                    onChange={(e) => patch({ showTestimonials: e.target.checked })}
                  />
                  Show Reviews / Testimonials Section
                </label>
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      testimonials: [
                        ...draft.testimonials,
                        {
                          id: makeId('test'),
                          name: 'Student Name',
                          role: 'Course Graduate',
                          quote: 'Write an authentic review about the course experience.',
                          rating: 5,
                          avatarUrl: '',
                        } as LandingTestimonialItem,
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B3DF5] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Review
                </button>
              </div>
              <Field label="Section Title">
                <input
                  value={draft.testimonialsTitle}
                  onChange={(e) => patch({ testimonialsTitle: e.target.value })}
                  className={`${inputClass} py-1.5 text-sm`}
                />
              </Field>
              <div className="space-y-3">
                {draft.testimonials.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        value={item.name}
                        onChange={(e) =>
                          patch({
                            testimonials: draft.testimonials.map((t, i) =>
                              i === idx ? { ...t, name: e.target.value } : t
                            ),
                          })
                        }
                        placeholder="Student Name"
                        className={`${inputClass} sm:col-span-4 py-1.5 text-xs font-semibold`}
                      />
                      <input
                        value={item.role}
                        onChange={(e) =>
                          patch({
                            testimonials: draft.testimonials.map((t, i) =>
                              i === idx ? { ...t, role: e.target.value } : t
                            ),
                          })
                        }
                        placeholder="Course / Role"
                        className={`${inputClass} sm:col-span-4 py-1.5 text-xs`}
                      />
                      <select
                        value={item.rating}
                        onChange={(e) =>
                          patch({
                            testimonials: draft.testimonials.map((t, i) =>
                              i === idx ? { ...t, rating: Number(e.target.value) } : t
                            ),
                          })
                        }
                        className={`${inputClass} sm:col-span-3 py-1.5 text-xs`}
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n} Stars
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          patch({
                            testimonials: draft.testimonials.filter((_, i) => i !== idx),
                          })
                        }
                        className="sm:col-span-1 p-1.5 text-red-500 hover:bg-red-50 rounded-lg justify-self-end"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={item.quote}
                      onChange={(e) =>
                        patch({
                          testimonials: draft.testimonials.map((t, i) =>
                            i === idx ? { ...t, quote: e.target.value } : t
                          ),
                        })
                      }
                      placeholder="Review quote"
                      className={`${inputClass} text-xs`}
                    />
                    <ImageInputRow
                      label="Avatar Photo (optional — initials shown if empty)"
                      value={item.avatarUrl}
                      onChange={(avatarUrl) =>
                        patch({
                          testimonials: draft.testimonials.map((t, i) =>
                            i === idx ? { ...t, avatarUrl } : t
                          ),
                        })
                      }
                      maxSize={160}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* NEWSLETTER & FOOTER */}
          {tab === 'footer' && (
            <div className="space-y-5">
              <div className="space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showNewsletter}
                    onChange={(e) => patch({ showNewsletter: e.target.checked })}
                  />
                  Show Newsletter / Batch Updates Strip
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Field label="Heading">
                    <input
                      value={draft.newsletterTitle}
                      onChange={(e) => patch({ newsletterTitle: e.target.value })}
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  </Field>
                  <Field label="Button Label">
                    <input
                      value={draft.newsletterButtonLabel}
                      onChange={(e) => patch({ newsletterButtonLabel: e.target.value })}
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  </Field>
                </div>
                <Field label="Subtitle">
                  <input
                    value={draft.newsletterSubtitle}
                    onChange={(e) => patch({ newsletterSubtitle: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Field label="Input Placeholder">
                    <input
                      value={draft.newsletterPlaceholder}
                      onChange={(e) => patch({ newsletterPlaceholder: e.target.value })}
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  </Field>
                  <Field label="Confirmation Message">
                    <input
                      value={draft.newsletterSuccessText}
                      onChange={(e) => patch({ newsletterSuccessText: e.target.value })}
                      className={`${inputClass} py-1.5 text-xs`}
                    />
                  </Field>
                </div>

                {subscriberEmails.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-1">
                    <p className="text-xs font-bold">
                      Saved Emails on This Browser ({subscriberEmails.length})
                    </p>
                    <p className="text-xs text-slate-500 font-mono break-all">
                      {subscriberEmails.map((s) => s.email).join(', ')}
                    </p>
                  </div>
                )}
              </div>

              <hr className="border-slate-200 dark:border-slate-800" />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Footer Description">
                  <textarea
                    rows={2}
                    value={draft.footerDescription}
                    onChange={(e) => patch({ footerDescription: e.target.value })}
                    className={`${inputClass} text-xs`}
                  />
                </Field>
                <Field label="Copyright Text">
                  <input
                    value={draft.footerCopyright}
                    onChange={(e) => patch({ footerCopyright: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
                <Field label="Address">
                  <input
                    value={draft.footerAddress}
                    onChange={(e) => patch({ footerAddress: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
                <Field label="Phone">
                  <input
                    value={draft.footerPhone}
                    onChange={(e) => patch({ footerPhone: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
                <Field label="Email">
                  <input
                    value={draft.footerEmail}
                    onChange={(e) => patch({ footerEmail: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
                <Field label="WhatsApp Number (with country code, e.g. 8801XXXXXXXXX)">
                  <input
                    value={draft.whatsappNumber}
                    onChange={(e) => patch({ whatsappNumber: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs font-mono`}
                  />
                </Field>
                <Field label="Facebook Page URL (optional)">
                  <input
                    value={draft.facebookUrl}
                    onChange={(e) => patch({ facebookUrl: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
                <Field label="YouTube Channel URL (optional)">
                  <input
                    value={draft.youtubeUrl}
                    onChange={(e) => patch({ youtubeUrl: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-bold">Footer Link Columns</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {draft.footerColumns.map((col, cIdx) => (
                    <div
                      key={col.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2"
                    >
                      <input
                        value={col.title}
                        onChange={(e) =>
                          patch({
                            footerColumns: draft.footerColumns.map((c, i) =>
                              i === cIdx ? { ...c, title: e.target.value } : c
                            ),
                          })
                        }
                        className={`${inputClass} py-1 text-xs font-bold`}
                      />
                      {col.links.map((link, lIdx) => (
                        <div key={link.id} className="space-y-1">
                          <div className="flex gap-1">
                            <input
                              value={link.label}
                              onChange={(e) =>
                                patch({
                                  footerColumns: draft.footerColumns.map((c, i) =>
                                    i === cIdx
                                      ? {
                                          ...c,
                                          links: c.links.map((l, j) =>
                                            j === lIdx ? { ...l, label: e.target.value } : l
                                          ),
                                        }
                                      : c
                                  ),
                                })
                              }
                              placeholder="Label"
                              className={`${inputClass} py-1 text-[11px] flex-1`}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                patch({
                                  footerColumns: draft.footerColumns.map((c, i) =>
                                    i === cIdx
                                      ? {
                                          ...c,
                                          links: c.links.filter((_, j) => j !== lIdx),
                                        }
                                      : c
                                  ),
                                })
                              }
                              className="p-1 text-red-500 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <input
                            value={link.href}
                            onChange={(e) =>
                              patch({
                                footerColumns: draft.footerColumns.map((c, i) =>
                                  i === cIdx
                                    ? {
                                        ...c,
                                        links: c.links.map((l, j) =>
                                          j === lIdx ? { ...l, href: e.target.value } : l
                                        ),
                                      }
                                    : c
                                ),
                              })
                            }
                            placeholder="#courses / login / https://..."
                            className={`${inputClass} py-1 text-[11px] font-mono`}
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          patch({
                            footerColumns: draft.footerColumns.map((c, i) =>
                              i === cIdx
                                ? {
                                    ...c,
                                    links: [
                                      ...c.links,
                                      { id: makeId('fl'), label: 'New Link', href: '#courses' },
                                    ],
                                  }
                                : c
                            ) as LandingFooterColumn[],
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5B3DF5] hover:underline"
                      >
                        <Plus className="w-3 h-3" /> Add Link
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          {/* VERIFY CERTIFICATE */}
          {tab === 'verify' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-violet-200/80 dark:border-violet-800/60 bg-violet-50/50 dark:bg-violet-950/20 p-4 space-y-3">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Homepage Certificate Verification Controls (shown right after Contact)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.showCertVerify}
                      onChange={(e) => patch({ showCertVerify: e.target.checked })}
                    />
                    Show Verify Certificate section on Homepage
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.certVerifyEnabled}
                      onChange={(e) => patch({ certVerifyEnabled: e.target.checked })}
                    />
                    Enable online verification lookups
                  </label>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  When disabled, visitors see a clear notice that online verification is temporarily turned off. Click <strong>Save &amp; Publish</strong> to sync these rules with Google Sheets (requires <code>Code.gs v12</code>).
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Section Title">
                  <input
                    value={draft.certVerifyTitle}
                    onChange={(e) => patch({ certVerifyTitle: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
                <Field label="Verify Button Label">
                  <input
                    value={draft.certVerifyButtonLabel}
                    onChange={(e) => patch({ certVerifyButtonLabel: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
              </div>

              <Field label="Section Subtitle">
                <textarea
                  rows={2}
                  value={draft.certVerifySubtitle}
                  onChange={(e) => patch({ certVerifySubtitle: e.target.value })}
                  className={`${inputClass} text-sm`}
                />
              </Field>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Certificate Number Placeholder">
                  <input
                    value={draft.certVerifyPlaceholder}
                    onChange={(e) => patch({ certVerifyPlaceholder: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs font-mono`}
                  />
                </Field>
                <Field label="Student ID Placeholder (Optional field)">
                  <input
                    value={draft.certVerifyStudentIdPlaceholder}
                    onChange={(e) => patch({ certVerifyStudentIdPlaceholder: e.target.value })}
                    className={`${inputClass} py-1.5 text-xs`}
                  />
                </Field>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Public Result Fields Shown to Visitors
                </p>
                <div className="flex flex-wrap gap-5">
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.certVerifyShowGrade}
                      onChange={(e) => patch({ certVerifyShowGrade: e.target.checked })}
                    />
                    Show Grade / Result
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.certVerifyShowDates}
                      onChange={(e) => patch({ certVerifyShowDates: e.target.checked })}
                    />
                    Show Issue Date &amp; Course Period
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.certVerifyShowPhoto}
                      onChange={(e) => patch({ certVerifyShowPhoto: e.target.checked })}
                    />
                    Show Student Photo
                  </label>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Private fields (phone number, parents&apos; names, fees, password, address) are never exposed by the public verification API. Locked certificates cannot be verified online.
                </p>
              </div>
            </div>
          )}

          {/* PACKAGE OFFERS */}
          {tab === 'packages' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.showPackages}
                      onChange={(e) => patch({ showPackages: e.target.checked })}
                    />
                    Show Package Offers Section
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.packagesHoverZoom !== false}
                      onChange={(e) => patch({ packagesHoverZoom: e.target.checked })}
                    />
                    Enable Hover Zoom Effect on Cards
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      packages: [
                        ...draft.packages,
                        {
                          id: makeId('pkg'),
                          title: 'New Package Offer',
                          badge: 'Special',
                          subtitle: 'Combine courses together and save.',
                          duration: '3 Months',
                          price: '৳5,000',
                          oldPrice: '৳6,500',
                          saveLabel: 'Save ৳1,500',
                          features: [
                            'Course 1 Included',
                            'Course 2 Included',
                            'Individual Verified Certificates',
                          ],
                          imageUrl: '',
                          featured: false,
                          ctaLabel: 'Book This Package',
                          ctaAction: 'contact',
                          ctaUrl: '',
                        } as LandingPackageItem,
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#5B3DF5] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Package
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Section Title">
                  <input
                    value={draft.packagesTitle}
                    onChange={(e) => patch({ packagesTitle: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
                <Field label="Section Subtitle">
                  <input
                    value={draft.packagesSubtitle}
                    onChange={(e) => patch({ packagesSubtitle: e.target.value })}
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
              </div>

              <div className="space-y-4">
                {draft.packages.map((pkg, idx) => (
                  <div
                    key={pkg.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      pkg.featured
                        ? 'border-[#5B3DF5] bg-violet-50/30 dark:bg-violet-950/15'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Package #{idx + 1}: {pkg.title}
                      </p>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pkg.featured}
                            onChange={(e) =>
                              patch({
                                packages: draft.packages.map((p, i) =>
                                  i === idx ? { ...p, featured: e.target.checked } : p
                                ),
                              })
                            }
                          />
                          Highlight (Featured)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            patch({
                              packages: draft.packages.filter((_, i) => i !== idx),
                            })
                          }
                          className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <input
                        value={pkg.title}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, title: e.target.value } : p
                            ),
                          })
                        }
                        placeholder="Package Title"
                        className={`${inputClass} sm:col-span-2 py-1.5 text-xs font-semibold`}
                      />
                      <input
                        value={pkg.badge}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, badge: e.target.value } : p
                            ),
                          })
                        }
                        placeholder="Badge (e.g. Most Popular)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={pkg.duration}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, duration: e.target.value } : p
                            ),
                          })
                        }
                        placeholder="Duration (e.g. 6 Months)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={pkg.price}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, price: e.target.value } : p
                            ),
                          })
                        }
                        placeholder="Offer Price (e.g. ৳7,500)"
                        className={`${inputClass} py-1.5 text-xs font-bold`}
                      />
                      <input
                        value={pkg.oldPrice}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, oldPrice: e.target.value } : p
                            ),
                          })
                        }
                        placeholder="Old Price (e.g. ৳10,500)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={pkg.saveLabel}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, saveLabel: e.target.value } : p
                            ),
                          })
                        }
                        placeholder="Savings Badge (e.g. Save ৳3,000)"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <input
                        value={pkg.ctaLabel}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, ctaLabel: e.target.value } : p
                            ),
                          })
                        }
                        placeholder="Button Text"
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <input
                        value={pkg.subtitle}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, subtitle: e.target.value } : p
                            ),
                          })
                        }
                        placeholder="Short description under title"
                        className={`${inputClass} md:col-span-2 py-1.5 text-xs`}
                      />
                      <select
                        value={pkg.ctaAction}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx
                                ? { ...p, ctaAction: e.target.value as LandingPackageItem['ctaAction'] }
                                : p
                            ),
                          })
                        }
                        className={`${inputClass} py-1.5 text-xs`}
                      >
                        <option value="contact">Scroll to Contact / Updates</option>
                        <option value="whatsapp">Open WhatsApp Message</option>
                        <option value="login">Open Login Portal</option>
                        <option value="url">Open Custom URL</option>
                      </select>
                    </div>

                    {pkg.ctaAction === 'url' && (
                      <input
                        value={pkg.ctaUrl}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, ctaUrl: e.target.value } : p
                            ),
                          })
                        }
                        placeholder="https://..."
                        className={`${inputClass} py-1.5 text-xs font-mono`}
                      />
                    )}

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <Field label="Header Color 1">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={
                              pkg.headerColorStart && /^#[0-9a-fA-F]{6}$/.test(pkg.headerColorStart)
                                ? pkg.headerColorStart
                                : idx === 0
                                ? '#00B4DB'
                                : idx === 1
                                ? '#FF8A00'
                                : '#C84B9E'
                            }
                            onChange={(e) =>
                              patch({
                                packages: draft.packages.map((p, i) =>
                                  i === idx ? { ...p, headerColorStart: e.target.value } : p
                                ),
                              })
                            }
                            className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                          />
                          <input
                            value={pkg.headerColorStart || ''}
                            onChange={(e) =>
                              patch({
                                packages: draft.packages.map((p, i) =>
                                  i === idx ? { ...p, headerColorStart: e.target.value } : p
                                ),
                              })
                            }
                            placeholder="#00B4DB"
                            className={`${inputClass} py-1 px-2 text-[11px] font-mono`}
                          />
                        </div>
                      </Field>
                      <Field label="Header Color 2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={
                              pkg.headerColorEnd && /^#[0-9a-fA-F]{6}$/.test(pkg.headerColorEnd)
                                ? pkg.headerColorEnd
                                : idx === 0
                                ? '#0052D4'
                                : idx === 1
                                ? '#E52E04'
                                : '#6A0572'
                            }
                            onChange={(e) =>
                              patch({
                                packages: draft.packages.map((p, i) =>
                                  i === idx ? { ...p, headerColorEnd: e.target.value } : p
                                ),
                              })
                            }
                            className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                          />
                          <input
                            value={pkg.headerColorEnd || ''}
                            onChange={(e) =>
                              patch({
                                packages: draft.packages.map((p, i) =>
                                  i === idx ? { ...p, headerColorEnd: e.target.value } : p
                                ),
                              })
                            }
                            placeholder="#0052D4"
                            className={`${inputClass} py-1 px-2 text-[11px] font-mono`}
                          />
                        </div>
                      </Field>
                      <Field label="Button Color 1">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={
                              pkg.buttonColorStart && /^#[0-9a-fA-F]{6}$/.test(pkg.buttonColorStart)
                                ? pkg.buttonColorStart
                                : '#FF8A00'
                            }
                            onChange={(e) =>
                              patch({
                                packages: draft.packages.map((p, i) =>
                                  i === idx ? { ...p, buttonColorStart: e.target.value } : p
                                ),
                              })
                            }
                            className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                          />
                          <input
                            value={pkg.buttonColorStart || ''}
                            onChange={(e) =>
                              patch({
                                packages: draft.packages.map((p, i) =>
                                  i === idx ? { ...p, buttonColorStart: e.target.value } : p
                                ),
                              })
                            }
                            placeholder="#FF8A00"
                            className={`${inputClass} py-1 px-2 text-[11px] font-mono`}
                          />
                        </div>
                      </Field>
                      <Field label="Button Color 2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={
                              pkg.buttonColorEnd && /^#[0-9a-fA-F]{6}$/.test(pkg.buttonColorEnd)
                                ? pkg.buttonColorEnd
                                : '#E52E04'
                            }
                            onChange={(e) =>
                              patch({
                                packages: draft.packages.map((p, i) =>
                                  i === idx ? { ...p, buttonColorEnd: e.target.value } : p
                                ),
                              })
                            }
                            className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                          />
                          <input
                            value={pkg.buttonColorEnd || ''}
                            onChange={(e) =>
                              patch({
                                packages: draft.packages.map((p, i) =>
                                  i === idx ? { ...p, buttonColorEnd: e.target.value } : p
                                ),
                              })
                            }
                            placeholder="#E52E04"
                            className={`${inputClass} py-1 px-2 text-[11px] font-mono`}
                          />
                        </div>
                      </Field>
                    </div>

                    <ImageInputRow
                      label="Optional Header Photo Overlay (URL or Upload)"
                      value={pkg.imageUrl}
                      onChange={(imageUrl) =>
                        patch({
                          packages: draft.packages.map((p, i) =>
                            i === idx ? { ...p, imageUrl } : p
                          ),
                        })
                      }
                      maxSize={560}
                    />

                    <Field label="Checklist Items (one per line — start with 'x: ' for red X, otherwise green ✓)">
                      <textarea
                        rows={5}
                        value={pkg.features.join('\n')}
                        onChange={(e) =>
                          patch({
                            packages: draft.packages.map((p, i) =>
                              i === idx ? { ...p, features: e.target.value.split('\n') } : p
                            ),
                          })
                        }
                        className={`${inputClass} text-xs`}
                      />
                    </Field>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* COLORS & BACKGROUNDS */}
          {tab === 'colors' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-violet-200/80 dark:border-violet-800/60 bg-violet-50/50 dark:bg-violet-950/20 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      One-Click Color &amp; Background Themes
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Customize the background color and matching font color for the Header, Footer, Hero, and every section below. Leave a field blank to use the default theme.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        const merged: LandingSectionStyles = {
                          ...DEFAULT_LANDING_CONFIG.sectionStyles,
                          ...draft.sectionStyles,
                        };
                        (Object.keys(DEFAULT_LANDING_CONFIG.sectionStyles) as Array<keyof LandingSectionStyles>).forEach(
                          (k) => {
                            merged[k] = preset.styles[k]
                              ? { ...preset.styles[k] } as LandingSectionStyle
                              : { ...DEFAULT_LANDING_CONFIG.sectionStyles[k] };
                          }
                        );
                        patch({
                          sectionStyles: merged,
                          ...(preset.accentColor ? { accentColor: preset.accentColor } : {}),
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#5B3DF5] cursor-pointer"
                    >
                      {preset.accentColor && (
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: preset.accentColor }}
                        />
                      )}
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {SECTION_STYLE_META.map((sec) => {
                  const st: LandingSectionStyle =
                    draft.sectionStyles?.[sec.key] || { bgColor: '', textColor: '' };
                  const updateSec = (partial: Partial<LandingSectionStyle>) => {
                    patch({
                      sectionStyles: {
                        ...DEFAULT_LANDING_CONFIG.sectionStyles,
                        ...draft.sectionStyles,
                        [sec.key]: { ...st, ...partial },
                      },
                    });
                  };
                  const previewBg = st.bgColor
                    ? sec.supportsGradient && st.bgGradientEnd
                      ? `linear-gradient(120deg, ${st.bgColor} 0%, ${st.bgGradientEnd} 100%)`
                      : st.bgColor
                    : '#F8FAFC';
                  const previewText = st.textColor || '#0F172A';

                  return (
                    <div
                      key={sec.key}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <span
                          style={{ background: previewBg, color: previewText }}
                          className="w-10 h-8 rounded-lg border border-slate-200 dark:border-slate-600 flex items-center justify-center text-[11px] font-bold shrink-0"
                        >
                          Aa
                        </span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {sec.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">BG</span>
                          <input
                            type="color"
                            value={/^#[0-9a-fA-F]{6}$/.test(st.bgColor) ? st.bgColor : '#FFFFFF'}
                            onChange={(e) => {
                              const nextBg = e.target.value;
                              updateSec({
                                bgColor: nextBg,
                                ...(st.textColor ? {} : { textColor: getAutoContrastText(nextBg) }),
                              });
                            }}
                            className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                            aria-label={`${sec.label} background color`}
                          />
                          <input
                            value={st.bgColor}
                            onChange={(e) => updateSec({ bgColor: e.target.value })}
                            placeholder="default"
                            className={`${inputClass} py-1 px-2 text-[11px] font-mono w-20`}
                          />
                        </div>

                        {sec.supportsGradient && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-slate-500">Grad End</span>
                            <input
                              type="color"
                              value={
                                st.bgGradientEnd && /^#[0-9a-fA-F]{6}$/.test(st.bgGradientEnd)
                                  ? st.bgGradientEnd
                                  : '#3730A3'
                              }
                              onChange={(e) => updateSec({ bgGradientEnd: e.target.value })}
                              className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                              aria-label={`${sec.label} gradient end color`}
                            />
                            <input
                              value={st.bgGradientEnd || ''}
                              onChange={(e) => updateSec({ bgGradientEnd: e.target.value })}
                              placeholder="optional"
                              className={`${inputClass} py-1 px-2 text-[11px] font-mono w-20`}
                            />
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">Font</span>
                          <input
                            type="color"
                            value={/^#[0-9a-fA-F]{6}$/.test(st.textColor) ? st.textColor : '#0F172A'}
                            onChange={(e) => updateSec({ textColor: e.target.value })}
                            className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                            aria-label={`${sec.label} font color`}
                          />
                          <input
                            value={st.textColor}
                            onChange={(e) => updateSec({ textColor: e.target.value })}
                            placeholder="auto"
                            className={`${inputClass} py-1 px-2 text-[11px] font-mono w-20`}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (st.bgColor) {
                              updateSec({ textColor: getAutoContrastText(st.bgColor) });
                            }
                          }}
                          title="Auto-pick readable font color for background"
                          className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Auto Font
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            updateSec({
                              bgColor: '',
                              textColor: '',
                              ...(sec.supportsGradient ? { bgGradientEnd: '' } : {}),
                            })
                          }
                          className="px-2 py-1 rounded-md text-[11px] font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* CONTACT CTL PAGE TAB */}
          {tab === 'contact' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Contact CTL Page Settings
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Matches the Student Portal &ldquo;Contact CTL&rdquo; layout. Opens when visitors click <strong>Contact</strong> or any <strong>Enroll</strong> button.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.contactPageEnabled !== false}
                    onChange={(e) => patch({ contactPageEnabled: e.target.checked })}
                  />
                  Enable dedicated Contact Page
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Page / Institute Title">
                  <input
                    value={draft.contactPageTitle || ''}
                    onChange={(e) => patch({ contactPageTitle: e.target.value })}
                    placeholder="Computer Training Land"
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
                <Field label="Subtitle">
                  <input
                    value={draft.contactPageSubtitle || ''}
                    onChange={(e) => patch({ contactPageSubtitle: e.target.value })}
                    placeholder="Skill Development & IT Training Institute · Dinajpur"
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
              </div>

              <Field label="Address">
                <textarea
                  rows={2}
                  value={draft.contactPageAddress || ''}
                  onChange={(e) => patch({ contactPageAddress: e.target.value })}
                  className={`${inputClass} py-1.5 text-sm`}
                />
              </Field>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Office Hours">
                  <input
                    value={draft.contactPageHours || ''}
                    onChange={(e) => patch({ contactPageHours: e.target.value })}
                    placeholder="Saturday – Thursday · 9:00 AM – 8:00 PM"
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
                <Field label="Contact Email">
                  <input
                    type="email"
                    value={draft.contactPageEmail || ''}
                    onChange={(e) => patch({ contactPageEmail: e.target.value })}
                    placeholder="nurmohammadbd2016@gmail.com"
                    className={`${inputClass} py-1.5 text-sm`}
                  />
                </Field>
              </div>

              <Field label="Google Maps Link (optional)">
                <input
                  value={draft.contactPageMapUrl || ''}
                  onChange={(e) => patch({ contactPageMapUrl: e.target.value })}
                  placeholder="https://maps.google.com/..."
                  className={`${inputClass} py-1.5 text-xs font-mono`}
                />
              </Field>

              <Field label="Phone / WhatsApp Numbers">
                <div className="space-y-2">
                  {(draft.contactPagePhones || []).map((num, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        value={num}
                        onChange={(e) =>
                          patch({
                            contactPagePhones: (draft.contactPagePhones || []).map((p, i) =>
                              i === idx ? e.target.value : p
                            ),
                          })
                        }
                        placeholder="01762794404"
                        className={`${inputClass} py-1.5 text-sm font-mono flex-1`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          patch({
                            contactPagePhones: (draft.contactPagePhones || []).filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        className="p-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        title="Remove phone number"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        contactPagePhones: [...(draft.contactPagePhones || []), ''],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Phone / WhatsApp Number
                  </button>
                </div>
              </Field>

              <Field label="Admission / Guidance Note (shown below contacts)">
                <textarea
                  rows={2}
                  value={draft.contactPageNote || ''}
                  onChange={(e) => patch({ contactPageNote: e.target.value })}
                  className={`${inputClass} py-1.5 text-sm`}
                />
              </Field>

              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.contactPageShowInquiryBanner !== false}
                  onChange={(e) =>
                    patch({ contactPageShowInquiryBanner: e.target.checked })
                  }
                />
                Show selected Course / Package inquiry banner when opened from an Enroll button
              </label>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Contact Page Live Preview
                </p>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm max-h-[540px] overflow-y-auto">
                  <ContactPageView
                    config={draft}
                    darkMode={darkMode}
                    onToggleTheme={() => undefined}
                    onBackHome={() => undefined}
                    onOpenLogin={() => undefined}
                    interest={{
                      type: 'package',
                      title: draft.packages[1]?.title || 'STANDARD',
                      price: draft.packages[1]?.price || '৳7,500',
                    }}
                    isPreview={true}
                  />
                </div>
              </div>
            </div>
          )}

          {/* FONT SIZES TAB */}
          {tab === 'fonts' && (() => {
            const fs: LandingFontSizes = {
              ...DEFAULT_LANDING_FONT_SIZES,
              ...(draft.fontSizes || {}),
            };
            const updateFs = (key: keyof LandingFontSizes, value: number) => {
              patch({
                fontSizes: {
                  ...fs,
                  [key]: value,
                },
              });
            };
            const rows: Array<{
              key: keyof LandingFontSizes;
              label: string;
              hint: string;
              sample: string;
              basePx: number;
              min: number;
              max: number;
              bold?: boolean;
            }> = [
              {
                key: 'overall',
                label: 'Overall Homepage Scale',
                hint: 'Scales all headings, text, buttons, and footer together',
                sample: 'All homepage text scales proportionally',
                basePx: 14,
                min: 75,
                max: 140,
                bold: true,
              },
              {
                key: 'brand',
                label: 'Header Brand Name',
                hint: 'Institute name beside logo in header & Contact page',
                sample: draft.brandName || 'Computer Training Land',
                basePx: 17,
                min: 75,
                max: 150,
                bold: true,
              },
              {
                key: 'nav',
                label: 'Navigation Links',
                hint: 'Courses, Why Us, Reviews, Contact, Verify links',
                sample: 'Courses · Why Us · Reviews · Contact',
                basePx: 14,
                min: 75,
                max: 150,
              },
              {
                key: 'heroTitle',
                label: 'Hero Main Heading',
                hint: 'Large headline at the top of the homepage',
                sample: 'Develop Your Skills',
                basePx: 26,
                min: 70,
                max: 150,
                bold: true,
              },
              {
                key: 'heroSubtitle',
                label: 'Hero Subtitle',
                hint: 'Description paragraph below the hero headline',
                sample: 'Hands-on computer training & IT skill development',
                basePx: 15,
                min: 75,
                max: 150,
              },
              {
                key: 'sectionTitle',
                label: 'Section Headings',
                hint: 'Popular Courses, Package Offers, Reviews, Verify Certificate',
                sample: 'Special Package Offers',
                basePx: 20,
                min: 70,
                max: 150,
                bold: true,
              },
              {
                key: 'cardTitle',
                label: 'Card Titles',
                hint: 'Course titles, Why Us titles, and Package names',
                sample: 'MS Office Application · STANDARD',
                basePx: 16,
                min: 75,
                max: 150,
                bold: true,
              },
              {
                key: 'body',
                label: 'Body & Descriptions',
                hint: 'Section subtitles, feature descriptions, review quotes',
                sample: 'Practical lab exercises with verified certificates.',
                basePx: 14,
                min: 75,
                max: 150,
              },
              {
                key: 'button',
                label: 'Buttons & CTAs',
                hint: 'Login, Explore Courses, Enroll, Notify Me buttons',
                sample: 'ENROLL NOW',
                basePx: 13,
                min: 75,
                max: 140,
                bold: true,
              },
              {
                key: 'footer',
                label: 'Footer Text & Links',
                hint: 'Footer description, address, phone, and column links',
                sample: 'Computer Training Land, Dinajpur',
                basePx: 13,
                min: 75,
                max: 150,
              },
            ];

            return (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Homepage &amp; Contact Page Font Sizes
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Adjust font size percentage smoothly for mobile &amp; desktop without breaking responsive layout. Click <strong>Save &amp; Publish</strong> to apply.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => patch({ fontSizes: { ...DEFAULT_LANDING_FONT_SIZES } })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset All to 100%
                  </button>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
                    Quick Presets:
                  </span>
                  {[
                    { label: 'Compact (90%)', pct: 90 },
                    { label: 'Default (100%)', pct: 100 },
                    { label: 'Large (110%)', pct: 110 },
                    { label: 'Extra Large (120%)', pct: 120 },
                  ].map((preset) => (
                    <button
                      key={preset.pct}
                      type="button"
                      onClick={() =>
                        patch({
                          fontSizes: {
                            ...DEFAULT_LANDING_FONT_SIZES,
                            overall: preset.pct,
                          },
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        fs.overall === preset.pct &&
                        fs.heroTitle === 100 &&
                        fs.body === 100
                          ? 'border-[#5B3DF5] bg-[#5B3DF5]/10 text-[#5B3DF5] dark:text-violet-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Slider Controls */}
                <div className="grid grid-cols-1 gap-3">
                  {rows.map((row) => {
                    const val = fs[row.key] ?? 100;
                    const effectiveFactor =
                      row.key === 'overall' ? val / 100 : (fs.overall / 100) * (val / 100);
                    return (
                      <div
                        key={row.key}
                        className={`rounded-xl border p-4 space-y-2.5 ${
                          row.key === 'overall'
                            ? 'border-[#5B3DF5]/35 bg-[#5B3DF5]/[0.03] dark:bg-[#5B3DF5]/10'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                              {row.label}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {row.hint}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateFs(row.key, Math.max(row.min, val - 5))}
                              className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                              aria-label={`Decrease ${row.label}`}
                            >
                              −
                            </button>
                            <span className="w-12 text-center font-mono text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
                              {val}%
                            </span>
                            <button
                              type="button"
                              onClick={() => updateFs(row.key, Math.min(row.max, val + 5))}
                              className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                              aria-label={`Increase ${row.label}`}
                            >
                              +
                            </button>
                            {val !== 100 && (
                              <button
                                type="button"
                                onClick={() => updateFs(row.key, 100)}
                                className="ml-1 px-2 py-1 rounded-md text-[11px] font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-mono text-slate-400 w-8">
                            {row.min}%
                          </span>
                          <input
                            type="range"
                            min={row.min}
                            max={row.max}
                            step={1}
                            value={val}
                            onChange={(e) => updateFs(row.key, Number(e.target.value))}
                            className="flex-1 accent-[#5B3DF5] cursor-pointer"
                          />
                          <span className="text-[10px] font-mono text-slate-400 w-8 text-right">
                            {row.max}%
                          </span>
                        </div>

                        <div className="pt-1 border-t border-slate-100 dark:border-slate-800 overflow-hidden">
                          <span
                            className={`text-slate-800 dark:text-slate-200 leading-snug block truncate ${
                              row.bold ? 'font-display font-bold' : ''
                            }`}
                            style={{
                              fontSize: `${Math.round(row.basePx * effectiveFactor)}px`,
                            }}
                          >
                            {row.sample}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
