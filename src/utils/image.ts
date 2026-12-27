export const BRAND_LOGO_URL =
  '/assets/aistudio/computer_training_land_logo_c9674887.jpg';

export const RECEIPT_WATERMARK_LOGO_URL = '/assets/aistudio/logo_c9674887.jpg';

export const AUTHORIZED_SIGNATURE_URL = '/assets/aistudio/Nur_Sign_6b56554c.png';

export const RECEIPT_ADDRESS_BN =
  'ঠিকানা: নিমনগর ফুলবাড়ী বাস স্ট্যান্ড (ডাচ্ বাংলা ব্যাংক এটিএম বুথের পিছনে), সদর, দিনাজপুর।';

export const RECEIPT_CONTACT_BN =
  '📞 বিস্তারিত জানতে: 01762794404, 01521551330 (WhatsApp)';

/**
 * Resizes and compresses an uploaded image file to a Data URL.
 * By default outputs compact JPEG (safe for Google Sheet cells);
 * pass preserveAlpha=true to keep transparent PNG/WebP backgrounds intact.
 */
export function compressImageToDataUrl(
  file: File,
  maxSize = 180,
  quality = 0.72,
  preserveAlpha = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        const keepTransparent =
          preserveAlpha && (file.type === 'image/png' || file.type === 'image/webp');
        if (keepTransparent) {
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          // Prefer WebP for compact alpha output; fall back to PNG if needed.
          const webpUrl = canvas.toDataURL('image/webp', Math.max(0.75, quality));
          if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= 260000) {
            resolve(webpUrl);
            return;
          }
          resolve(canvas.toDataURL('image/png'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 42000) {
          resolve(canvas.toDataURL('image/jpeg', 0.52));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const COURSE_COLORS_KEY = 'ctl_course_colors';

export const DEFAULT_COURSE_PALETTE = [
  '#0EA5E9', // Sky blue
  '#10B981', // Emerald
  '#8B5CF6', // Violet
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#EF4444', // Red
  '#14B8A6', // Teal
  '#6366F1', // Indigo
];

export function loadLocalCourseColors(): Record<string, string> {
  try {
    const raw = localStorage.getItem(COURSE_COLORS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveLocalCourseColors(map: Record<string, string>): void {
  try {
    localStorage.setItem(COURSE_COLORS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function resolveCourseColor(
  courseName: string,
  sheetColors?: Record<string, string>,
  localColors?: Record<string, string>,
  fallbackIndex = 0
): string {
  const key = String(courseName || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (localColors && localColors[key]) return localColors[key];
  if (sheetColors && sheetColors[key]) return sheetColors[key];
  return DEFAULT_COURSE_PALETTE[Math.abs(fallbackIndex) % DEFAULT_COURSE_PALETTE.length];
}
