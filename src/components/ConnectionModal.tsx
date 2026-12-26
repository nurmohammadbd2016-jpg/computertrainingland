import React, { useState, useEffect } from 'react';
import {
  Link2,
  X,
  Loader2,
  CheckCircle2,
  FileCode2,
  Copy,
  Check,
} from 'lucide-react';
import { isValidGasUrl } from '../utils/format';
import { pingGas } from '../services/gasApi';
import { inputClass, labelClass } from './ui';

export function ConnectionModal({
  open,
  initialUrl,
  canDismiss,
  onSave,
  onClose,
  onOpenSetupGuide,
}: {
  open: boolean;
  initialUrl: string;
  canDismiss: boolean;
  onSave: (url: string) => void;
  onClose: () => void;
  onOpenSetupGuide: () => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState('');
  const [testing, setTesting] = useState(false);
  const [testOk, setTestOk] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setUrl(initialUrl);
    setError('');
    setTestOk(false);
    setCopiedLink(false);
  }, [initialUrl, open]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) {
      setError('Please enter your Google Apps Script Web App URL.');
      return;
    }
    if (!isValidGasUrl(cleaned)) {
      setError(
        'Enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).'
      );
      return;
    }
    setError('');
    setTesting(true);
    try {
      await pingGas(cleaned);
      setTestOk(true);
      setTimeout(() => {
        onSave(cleaned);
      }, 250);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach the Web App URL. Check deployment settings.'
      );
    } finally {
      setTesting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gas-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="gas-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Connect Google Apps Script
              </h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Saved once in this browser so you do not have to enter it every visit.
              </p>
            </div>
          </div>
          {canDismiss && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div>
            <label htmlFor="gas-url-input" className={labelClass}>
              Google Apps Script Web App URL
            </label>
            <input
              id="gas-url-input"
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError('');
                setTestOk(false);
              }}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className={`${inputClass} font-mono text-xs`}
              autoFocus
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Deploy <span className="font-mono text-slate-700 dark:text-slate-300">Code.gs</span> as a Web app with{' '}
              <strong className="font-medium text-slate-700 dark:text-slate-200">Execute as: Me</strong> and{' '}
              <strong className="font-medium text-slate-700 dark:text-slate-200">Who has access: Anyone</strong>.
              When updating later, use{' '}
              <strong className="font-medium text-slate-700 dark:text-slate-200">
                Deploy → Manage deployments → Edit → New version
              </strong>{' '}
              so this link never changes.
            </p>
            {url.trim() && isValidGasUrl(url.trim()) && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2">
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  Share a one-click auto-connect link with students or teachers so they are never asked for this URL.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}/?gasUrl=${encodeURIComponent(url.trim())}`;
                    void navigator.clipboard?.writeText(shareUrl).then(() => {
                      setCopiedLink(true);
                      window.setTimeout(() => setCopiedLink(false), 2000);
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 shrink-0 whitespace-nowrap"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 leading-relaxed">
              {error}
            </div>
          )}

          {testOk && (
            <div className="flex items-center gap-2 rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/70 dark:bg-teal-950/30 px-3.5 py-2.5 text-xs text-teal-800 dark:text-teal-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Connection verified. Saving Web App URL…</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenSetupGuide}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Get Apps Script &amp; setup guide
            </button>

            <div className="flex items-center gap-2">
              {canDismiss && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={testing}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-teal-700 hover:bg-teal-800 text-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {testing && <Loader2 className="w-4 h-4 animate-spin" />}
                {testing ? 'Verifying…' : 'Save & Connect'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
