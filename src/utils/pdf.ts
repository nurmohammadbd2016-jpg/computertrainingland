import { toJpeg, toPng } from 'html-to-image';
import { jsPDF, type jsPDFOptions } from 'jspdf';

function sanitizeFilename(filename: string, ext: string): string {
  const safeName = filename
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/\s+/g, '_')
    .trim();
  const suffix = `.${ext.toLowerCase()}`;
  return safeName.toLowerCase().endsWith(suffix)
    ? safeName
    : `${safeName}${suffix}`;
}

function captureFilter(node: Node): boolean {
  if (node instanceof HTMLElement && node.classList.contains('no-pdf')) {
    return false;
  }
  return true;
}

async function waitForImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) {
        return typeof img.decode === 'function'
          ? img.decode().catch(() => undefined)
          : Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 4000);
      });
    })
  );
}

async function prepareCapture(element: HTMLElement): Promise<{ width: number; height: number }> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }
  await waitForImages(element);
  const rect = element.getBoundingClientRect();
  return {
    width: Math.max(1, Math.ceil(rect.width)),
    height: Math.max(1, Math.ceil(rect.height)),
  };
}

/**
 * Exports a DOM element (ID card, QR card, receipt, or certificate) to a crisp JPG file.
 */
export async function exportElementToJpg(
  element: HTMLElement,
  filename: string,
  options?: {
    pixelRatio?: number;
    quality?: number;
    backgroundColor?: string;
  }
): Promise<void> {
  const { width, height } = await prepareCapture(element);
  const dataUrl = await toJpeg(element, {
    cacheBust: true,
    pixelRatio: options?.pixelRatio ?? 3,
    quality: options?.quality ?? 0.95,
    backgroundColor: options?.backgroundColor ?? '#ffffff',
    width,
    height,
    filter: captureFilter,
  });

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = sanitizeFilename(filename, 'jpg');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Exports a DOM element (receipt, voucher, or certificate) to an A4 PDF file.
 * Uses html-to-image (SVG foreignObject) so Bengali text and Tailwind v4 oklch
 * colors render accurately, then embeds into jsPDF.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  filename: string,
  options?: {
    orientation?: 'portrait' | 'landscape';
    marginMm?: number;
    fitSinglePage?: boolean;
    password?: string;
  }
): Promise<void> {
  const orientation = options?.orientation ?? 'portrait';
  const margin = options?.marginMm ?? (orientation === 'landscape' ? 6 : 8);
  const fitSinglePage = options?.fitSinglePage ?? orientation === 'landscape';
  const cleanPassword = String(options?.password || '').trim();

  const { width, height } = await prepareCapture(element);
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    width,
    height,
    filter: captureFilter,
  });

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not decode captured image for PDF.'));
    img.src = dataUrl;
  });

  const pdfConfig: jsPDFOptions = {
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  };
  if (cleanPassword) {
    pdfConfig.encryption = {
      userPassword: cleanPassword,
      ownerPassword: `${cleanPassword}-CTL`,
      userPermissions: ['print'],
    };
  }
  const pdf = new jsPDF(pdfConfig);

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const usableW = pageW - margin * 2;
  const usableH = pageH - margin * 2;

  const imgAspect = img.height / img.width;
  let renderW = usableW;
  let renderH = renderW * imgAspect;

  if (fitSinglePage) {
    if (renderH > usableH) {
      renderH = usableH;
      renderW = renderH / imgAspect;
    }
    const x = (pageW - renderW) / 2;
    const y = (pageH - renderH) / 2;
    pdf.addImage(dataUrl, 'PNG', x, y, renderW, renderH, undefined, 'FAST');
  } else if (renderH <= usableH) {
    const x = (pageW - renderW) / 2;
    pdf.addImage(dataUrl, 'PNG', x, margin, renderW, renderH, undefined, 'FAST');
  } else {
    // Multi-page vertical split for tall receipts with many payment rows
    let remainingH = renderH;
    let positionY = margin;
    let pageIndex = 0;
    while (remainingH > 0) {
      if (pageIndex > 0) pdf.addPage();
      const x = (pageW - renderW) / 2;
      pdf.addImage(dataUrl, 'PNG', x, positionY, renderW, renderH, undefined, 'FAST');
      remainingH -= usableH;
      positionY -= usableH;
      pageIndex++;
    }
  }

  pdf.save(sanitizeFilename(filename, 'pdf'));
}

/**
 * Exports multiple DOM elements (e.g., multiple course certificates) into a single
 * multi-page A4 PDF with one element fitted neatly per page.
 */
export async function exportElementsToPdf(
  elements: HTMLElement[],
  filename: string,
  options?: {
    orientation?: 'portrait' | 'landscape';
    marginMm?: number;
    password?: string;
  }
): Promise<void> {
  const validElements = elements.filter(Boolean);
  if (validElements.length === 0) return;

  const orientation = options?.orientation ?? 'landscape';
  const margin = options?.marginMm ?? (orientation === 'landscape' ? 6 : 8);
  const cleanPassword = String(options?.password || '').trim();

  const pdfConfig: jsPDFOptions = {
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  };
  if (cleanPassword) {
    pdfConfig.encryption = {
      userPassword: cleanPassword,
      ownerPassword: `${cleanPassword}-CTL`,
      userPermissions: ['print'],
    };
  }
  const pdf = new jsPDF(pdfConfig);
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const usableW = pageW - margin * 2;
  const usableH = pageH - margin * 2;

  for (let i = 0; i < validElements.length; i += 1) {
    const el = validElements[i];
    const { width, height } = await prepareCapture(el);
    const dataUrl = await toPng(el, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      width,
      height,
      filter: captureFilter,
    });
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode captured page for PDF.'));
      img.src = dataUrl;
    });
    if (i > 0) pdf.addPage();
    const imgAspect = img.height / img.width;
    let renderW = usableW;
    let renderH = renderW * imgAspect;
    if (renderH > usableH) {
      renderH = usableH;
      renderW = renderH / imgAspect;
    }
    const x = (pageW - renderW) / 2;
    const y = (pageH - renderH) / 2;
    pdf.addImage(dataUrl, 'PNG', x, y, renderW, renderH, undefined, 'FAST');
  }

  pdf.save(sanitizeFilename(filename, 'pdf'));
}
