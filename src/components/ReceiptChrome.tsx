import React, { useState } from 'react';
import { FileDown, ImageDown, Loader2 } from 'lucide-react';
import {
  AUTHORIZED_SIGNATURE_URL,
  RECEIPT_ADDRESS_BN,
  RECEIPT_CONTACT_BN,
  RECEIPT_WATERMARK_LOGO_URL,
} from '../utils/image';
import { exportElementToJpg, exportElementToPdf } from '../utils/pdf';

export function ReceiptWatermark({
  sizeClass = 'w-72 h-72 sm:w-80 sm:h-80',
  opacityClass = 'opacity-[0.08]',
}: {
  sizeClass?: string;
  opacityClass?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0"
    >
      <img
        src={RECEIPT_WATERMARK_LOGO_URL}
        alt=""
        className={`${sizeClass} object-contain ${opacityClass} mix-blend-multiply`}
      />
    </div>
  );
}

export function AuthorizedSignatureBlock({
  label = 'Authorized Signature · Computer Training Land',
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-end text-center">
      <div
        className={`flex items-end justify-center w-full ${
          compact ? 'h-12' : 'h-16'
        }`}
      >
        <img
          src={AUTHORIZED_SIGNATURE_URL}
          alt="Authorized Signature"
          className={`${
            compact ? 'max-h-12' : 'max-h-16'
          } w-auto max-w-[170px] object-contain mix-blend-multiply select-none pointer-events-none`}
        />
      </div>
      <div className="w-full border-t border-slate-400 pt-1.5 text-xs text-slate-600">
        {label}
      </div>
    </div>
  );
}

export function ReceiptFooterAddress({
  showCopyright = true,
}: {
  showCopyright?: boolean;
}) {
  return (
    <div className="relative z-10 border-t border-slate-200 pt-3 mt-4 text-center space-y-1">
      <p className="text-[11px] sm:text-xs font-medium text-slate-700 leading-relaxed">
        {RECEIPT_ADDRESS_BN}
      </p>
      <p className="text-[11px] sm:text-xs font-medium text-slate-700 leading-relaxed">
        {RECEIPT_CONTACT_BN}
      </p>
      {showCopyright && (
        <p className="text-[10px] text-slate-400">
          All Rights Reserved By Nur Mohammad · Computer Training Land
        </p>
      )}
    </div>
  );
}

export function ExportPdfButton({
  targetRef,
  filename,
  label = 'Export as PDF',
  orientation = 'portrait',
  fitSinglePage,
  password,
  disabled = false,
  className = '',
}: {
  targetRef: React.RefObject<HTMLElement | null>;
  filename: string;
  label?: string;
  orientation?: 'portrait' | 'landscape';
  fitSinglePage?: boolean;
  password?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleExport() {
    const el = targetRef.current;
    if (!el) return;
    setExporting(true);
    setErrorMsg('');
    try {
      await exportElementToPdf(el, filename, { orientation, fitSinglePage, password });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'PDF export failed. Try using Print → Save as PDF.'
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={disabled || exporting}
        onClick={handleExport}
        className={
          className ||
          'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap shadow-sm'
        }
      >
        {exporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <FileDown className="w-3.5 h-3.5" />
        )}
        {exporting ? 'Generating PDF…' : label}
      </button>
      {errorMsg && (
        <span className="mt-1 text-[10px] text-red-600 dark:text-red-400">
          {errorMsg}
        </span>
      )}
    </div>
  );
}

export function ExportJpgButton({
  targetRef,
  filename,
  label = 'Export Card as JPG',
  pixelRatio = 3,
  quality = 0.95,
  disabled = false,
  className = '',
}: {
  targetRef: React.RefObject<HTMLElement | null>;
  filename: string;
  label?: string;
  pixelRatio?: number;
  quality?: number;
  disabled?: boolean;
  className?: string;
}) {
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleExport() {
    const el = targetRef.current;
    if (!el) return;
    setExporting(true);
    setErrorMsg('');
    try {
      await exportElementToJpg(el, filename, { pixelRatio, quality });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'JPG export failed.'
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={disabled || exporting}
        onClick={handleExport}
        className={
          className ||
          'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap shadow-sm'
        }
      >
        {exporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <ImageDown className="w-3.5 h-3.5" />
        )}
        {exporting ? 'Generating JPG…' : label}
      </button>
      {errorMsg && (
        <span className="mt-1 text-[10px] text-red-600 dark:text-red-400">
          {errorMsg}
        </span>
      )}
    </div>
  );
}
