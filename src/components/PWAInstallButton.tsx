import React, { useState } from 'react';
import { Download, Smartphone, X, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../i18n/LanguageContext';

export function PWAInstallButton({
  variant = 'header',
}: {
  variant?: 'header' | 'sidebar' | 'login';
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t, lang } = useLanguage();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  async function handleClick() {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  }

  const cls =
    variant === 'sidebar'
      ? 'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-white/90 hover:text-white hover:bg-white/15 transition-colors whitespace-nowrap'
      : variant === 'login'
      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-medium backdrop-blur-sm transition-colors whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-xs font-medium whitespace-nowrap shrink-0';

  return (
    <>
      <button type="button" onClick={handleClick} className={cls}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={variant === 'header' ? 'hidden sm:inline' : ''}>
          {t('installApp')}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl text-slate-900 dark:text-slate-100">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold">
                  {lang === 'bn'
                    ? 'অ্যাপ ইনস্টল করুন (PC / Android)'
                    : 'Install Computer Training Land'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  <strong>iPhone / iPad (Safari):</strong>
                </p>
                <ol className="list-decimal pl-5 space-y-1">
                  <li>Tap the <strong>Share</strong> icon in Safari.</li>
                  <li>Scroll down and select <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> to launch like a native app.</li>
                </ol>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'bn' ? 'Android (Chrome):' : 'Android (Chrome / Edge):'}
                  </p>
                  <p className="text-xs mt-0.5">
                    {lang === 'bn'
                      ? 'উপরের ডানদিকের মেনু (⋮) ট্যাপ করে "Install app" বা "Add to Home screen" নির্বাচন করুন।'
                      : 'Tap the browser menu (⋮) → "Install app" or "Add to Home screen". It installs directly like an APK.'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'bn' ? 'PC / Laptop (Chrome / Edge):' : 'PC / Laptop (Chrome / Edge):'}
                  </p>
                  <p className="text-xs mt-0.5">
                    {lang === 'bn'
                      ? 'অ্যাড্রেস বারের ডানদিকে Install আইকনে ক্লিক করুন অথবা মেনু → "Save and share" → "Install Computer Training Land"।'
                      : 'Click the Install icon inside the right edge of your address bar, or open the menu → "Install Computer Training Land".'}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
            >
              {t('close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg no-print">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline — Cached view active</span>
    </div>
  );
}
