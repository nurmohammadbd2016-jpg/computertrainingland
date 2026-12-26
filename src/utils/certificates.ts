import type { CertificateCourseEntry, InvoiceRecord, StudentRecord } from '../types';
import { formatPlainTextPhone, normalizeDateISO, todayISO } from './format';

function normalizePhoneDigits(raw: unknown): string {
  return String(raw || '').replace(/\D+/g, '');
}

function normalizeCourseCompare(raw: unknown): string {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Safely parses `StudentRecord['Certificate Courses JSON']` into a clean array.
 */
export function parseCertificateCoursesJson(raw: unknown): CertificateCourseEntry[] {
  if (!raw) return [];
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const out: CertificateCourseEntry[] = [];
  parsed.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const course = String(obj.course || obj.courseTitle || obj.name || '').trim();
    if (!course) return;
    out.push({
      course,
      certNo: formatPlainTextPhone(String(obj.certNo || obj.certificateNo || '').trim()),
      issueDate: normalizeDateISO(obj.issueDate || ''),
      grade: String(obj.grade || '').trim(),
      startDate: normalizeDateISO(obj.startDate || ''),
      endDate: normalizeDateISO(obj.endDate || ''),
    });
  });
  return out;
}

/**
 * Serializes selected certificate course entries into compact JSON for Google Sheets.
 */
export function serializeCertificateCoursesJson(
  entries: CertificateCourseEntry[]
): string {
  const cleaned = entries
    .map((entry) => ({
      course: String(entry.course || '').trim(),
      certNo: formatPlainTextPhone(String(entry.certNo || '').trim()),
      issueDate: normalizeDateISO(entry.issueDate || ''),
      grade: String(entry.grade || '').trim(),
      ...(entry.startDate ? { startDate: normalizeDateISO(entry.startDate) } : {}),
      ...(entry.endDate ? { endDate: normalizeDateISO(entry.endDate) } : {}),
    }))
    .filter((entry) => entry.course.length > 0);
  return JSON.stringify(cleaned);
}

/**
 * Builds a deterministic default certificate number for a student's primary or extra course.
 */
export function buildDefaultCertNoForCourse(
  student: StudentRecord,
  studentIndex = 0,
  courseIndex = 0,
  baseOverride?: string
): string {
  const baseFromOverride = String(baseOverride || '').trim();
  const baseFromStudent = String(student['Certificate No'] || '').trim();
  let base = baseFromOverride || baseFromStudent;
  if (!base) {
    const year = (normalizeDateISO(student['Course Ending Date']) || todayISO()).slice(0, 4);
    const idPart = String(student['Student ID'] || '')
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(-4);
    const seq = idPart || String(studentIndex + 1).padStart(3, '0');
    base = `CTL-${year}-${seq}`;
  }
  if (courseIndex <= 0) return base;
  return `${base}-${courseIndex + 1}`;
}

/**
 * Returns admin-selected multi-course certificate entries if saved; otherwise falls back
 * cleanly to the student's single primary course fields (backward compatible).
 */
export function getEffectiveCertificateCourses(
  student: StudentRecord,
  studentIndex = 0
): CertificateCourseEntry[] {
  const saved = parseCertificateCoursesJson(student['Certificate Courses JSON']);
  if (saved.length > 0) {
    return saved.map((entry, idx) => ({
      course: entry.course,
      certNo:
        entry.certNo ||
        buildDefaultCertNoForCourse(student, studentIndex, idx, saved[0]?.certNo),
      issueDate:
        entry.issueDate ||
        normalizeDateISO(student['Certificate Issue Date']) ||
        normalizeDateISO(student['Course Ending Date']) ||
        todayISO(),
      grade: entry.grade || String(student['Certificate Grade'] || '').trim(),
      startDate: entry.startDate || normalizeDateISO(student['Course Starting Date']),
      endDate: entry.endDate || normalizeDateISO(student['Course Ending Date']),
    }));
  }

  const primaryCourse =
    String(student['Course Category'] || '').trim() || 'Computer Application';
  return [
    {
      course: primaryCourse,
      certNo: buildDefaultCertNoForCourse(student, studentIndex, 0),
      issueDate:
        normalizeDateISO(student['Certificate Issue Date']) ||
        normalizeDateISO(student['Course Ending Date']) ||
        todayISO(),
      grade: String(student['Certificate Grade'] || 'A+').trim(),
      startDate: normalizeDateISO(student['Course Starting Date']),
      endDate: normalizeDateISO(student['Course Ending Date']),
    },
  ];
}

/**
 * Finds distinct course names billed to a student across Invoice Data rows.
 * Matches using the same Student ID / Student Name / Mobile Number rules as Code.gs.
 */
export function findStudentInvoicedCourses(
  student: StudentRecord,
  invoices: InvoiceRecord[]
): string[] {
  if (!invoices || invoices.length === 0) return [];
  const idL = String(student['Student ID'] || '').trim().toLowerCase();
  const nameL = String(student['Student Name'] || '').trim().toLowerCase();
  const mobDigits = normalizePhoneDigits(student['Mobile Number']);

  const seen = new Set<string>();
  const result: string[] = [];

  invoices.forEach((inv) => {
    const noteStr = String(inv.Note || '');
    const noteLow = noteStr.toLowerCase();
    const matched =
      (Boolean(idL) && noteLow.includes(idL)) ||
      (Boolean(nameL) && noteLow.includes(nameL)) ||
      (Boolean(mobDigits) && normalizePhoneDigits(noteStr).includes(mobDigits));
    if (!matched) return;
    const courseName = String(inv['Course Name'] || '').trim();
    const key = normalizeCourseCompare(courseName);
    if (!courseName || !key || seen.has(key)) return;
    seen.add(key);
    result.push(courseName);
  });

  return result;
}
