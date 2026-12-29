import type {
  ChatMessageRecord,
  GroupMessageRecord,
  PromoPostRecord,
  QuizAttemptResponse,
  SheetTabName,
  StudentPortalData,
  TeacherPortalData,
  UserRole,
  WorkspaceData,
} from '../types';
import {
  formatPlainTextPhone,
  isValidGasUrl,
  normalizeTimeHHMM,
} from '../utils/format';

const PLAIN_TEXT_KEYS = [
  'Mobile Number',
  'Other Contact',
  'Recipient No',
  'Phone',
  'Mobile',
  'Student ID',
  'NID',
  'NID / Birth Reg',
  'Roll No',
  'Registration No',
  'Certificate No',
  'Note ID',
  'Message ID',
  'Room / Lab',
  'Batch Start Time',
  'Batch End Time',
  'Batch Days',
];

const STUDENT_KEY_ALIASES: Record<string, string> = {
  'batch start time': 'Batch Start Time',
  'batch start': 'Batch Start Time',
  'start time': 'Batch Start Time',
  'class start time': 'Batch Start Time',
  'batch end time': 'Batch End Time',
  'batch end': 'Batch End Time',
  'end time': 'Batch End Time',
  'class end time': 'Batch End Time',
  'batch days': 'Batch Days',
  'batch day': 'Batch Days',
  'class days': 'Batch Days',
  days: 'Batch Days',
  'student photo': 'Student Photo',
  photo: 'Student Photo',
  'certificate no': 'Certificate No',
  'certificate number': 'Certificate No',
  'certificate issue date': 'Certificate Issue Date',
  'issue date': 'Certificate Issue Date',
  'certificate grade': 'Certificate Grade',
  'certificate courses json': 'Certificate Courses JSON',
  'certificate courses': 'Certificate Courses JSON',
};

function normalizePlainTextRows<T>(rows: unknown): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => {
    if (!row || typeof row !== 'object') return row as T;
    const copy: Record<string, unknown> = { ...(row as Record<string, unknown>) };
    PLAIN_TEXT_KEYS.forEach((key) => {
      if (key in copy) {
        copy[key] = formatPlainTextPhone(copy[key]);
      }
    });
    return copy as T;
  });
}

function normalizeStudentRows(rows: unknown): WorkspaceData['students'] {
  const base = normalizePlainTextRows<Record<string, unknown>>(rows);
  return base.map((row) => {
    const out: Record<string, unknown> = { ...row };
    Object.keys(row).forEach((rawKey) => {
      const normKey = rawKey
        .replace(/\u00A0/g, ' ')
        .replace(/[:_\-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
      const canonical = STUDENT_KEY_ALIASES[normKey];
      if (canonical && (out[canonical] === undefined || out[canonical] === '')) {
        out[canonical] = row[rawKey];
      }
    });
    if (out['Batch Start Time'] !== undefined && out['Batch Start Time'] !== '') {
      const t = normalizeTimeHHMM(out['Batch Start Time']);
      out['Batch Start Time'] = t || formatPlainTextPhone(out['Batch Start Time']);
    }
    if (out['Batch End Time'] !== undefined && out['Batch End Time'] !== '') {
      const t = normalizeTimeHHMM(out['Batch End Time']);
      out['Batch End Time'] = t || formatPlainTextPhone(out['Batch End Time']);
    }
    if (out['Batch Days'] !== undefined) {
      out['Batch Days'] = formatPlainTextPhone(out['Batch Days']);
    }
    return out as unknown as WorkspaceData['students'][number];
  });
}

function normalizeTeacherRows(rows: unknown): WorkspaceData['teachers'] {
  const base = normalizePlainTextRows<Record<string, unknown>>(rows);
  return base.map((row) => {
    const out: Record<string, unknown> = { ...row };
    if (out['Batch Start Time'] !== undefined && out['Batch Start Time'] !== '') {
      const t = normalizeTimeHHMM(out['Batch Start Time']);
      out['Batch Start Time'] = t || formatPlainTextPhone(out['Batch Start Time']);
    }
    if (out['Batch End Time'] !== undefined && out['Batch End Time'] !== '') {
      const t = normalizeTimeHHMM(out['Batch End Time']);
      out['Batch End Time'] = t || formatPlainTextPhone(out['Batch End Time']);
    }
    if (out['Batch Days'] !== undefined) {
      out['Batch Days'] = formatPlainTextPhone(out['Batch Days']);
    }
    if (out['Room / Lab'] !== undefined) {
      out['Room / Lab'] = formatPlainTextPhone(out['Room / Lab']);
    }
    return out as unknown as WorkspaceData['teachers'][number];
  });
}

const GOVTREG_KEY_ALIASES: Record<string, string> = {
  'reg date': 'Reg Date',
  'registration date': 'Reg Date',
  date: 'Reg Date',
  'roll no': 'Roll No',
  roll: 'Roll No',
  'roll number': 'Roll No',
  'registration no': 'Registration No',
  'reg no': 'Registration No',
  'reg number': 'Registration No',
  'registration number': 'Registration No',
  session: 'Session',
  batch: 'Batch',
  'student name': 'Student Name',
  name: 'Student Name',
  'candidate name': 'Student Name',
  "father's name": "Father's Name",
  'father name': "Father's Name",
  "mother's name": "Mother's Name",
  'mother name': "Mother's Name",
  'date of birth': 'Date of Birth',
  dob: 'Date of Birth',
  gender: 'Gender',
  'mobile number': 'Mobile Number',
  mobile: 'Mobile Number',
  phone: 'Mobile Number',
  'nid / birth reg': 'NID / Birth Reg',
  'nid birth reg': 'NID / Birth Reg',
  nid: 'NID / Birth Reg',
  'birth reg': 'NID / Birth Reg',
  address: 'Address',
  'course name': 'Course Name',
  course: 'Course Name',
  'written marks': 'Written Marks',
  written: 'Written Marks',
  'practical marks': 'Practical Marks',
  practical: 'Practical Marks',
  'viva marks': 'Viva Marks',
  viva: 'Viva Marks',
  'total marks': 'Total Marks',
  total: 'Total Marks',
  'result / grade': 'Result / Grade',
  'result grade': 'Result / Grade',
  result: 'Result / Grade',
  grade: 'Result / Grade',
  'grade point': 'Grade Point',
  gpa: 'Grade Point',
  'cgpa': 'Grade Point',
  'registration institute name': 'Registration Institute Name',
  'institute name': 'Registration Institute Name',
  'reg institute name': 'Registration Institute Name',
  'course registration no': 'Course Registration No',
  'course reg no': 'Course Registration No',
  'course registration': 'Course Registration No',
  'ssc board': 'SSC Board',
  'ssc passing year': 'SSC Passing Year',
  'paid status': 'Paid Status',
  'payment status': 'Paid Status',
  'certificate no': 'Certificate No',
  'certificate number': 'Certificate No',
  certificate: 'Certificate No',
  'certificate taken': 'Certificate Taken',
  'cert taken': 'Certificate Taken',
  'certificate taken date': 'Certificate Taken Date',
  'taken date': 'Certificate Taken Date',
  'certificate receiver': 'Certificate Receiver',
  'received by': 'Certificate Receiver',
  'certificate handover note': 'Certificate Handover Note',
  'handover note': 'Certificate Handover Note',
  status: 'Status',
  'student photo': 'Student Photo',
  photo: 'Student Photo',
  note: 'Note',
  notes: 'Note',
};

function normalizeGovtRegRows(rows: unknown): WorkspaceData['govtreg'] {
  const base = normalizePlainTextRows<Record<string, unknown>>(rows);
  return base.map((row) => {
    const out: Record<string, unknown> = { ...row };
    Object.keys(row).forEach((rawKey) => {
      const normKey = rawKey
        .replace(/\u00A0/g, ' ')
        .replace(/[:_\-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
      const canonical = GOVTREG_KEY_ALIASES[normKey];
      if (canonical && (out[canonical] === undefined || out[canonical] === '')) {
        out[canonical] = row[rawKey];
      }
    });
    [
      'Roll No',
      'Registration No',
      'Course Registration No',
      'SSC Passing Year',
      'Grade Point',
      'Mobile Number',
      'NID / Birth Reg',
      'Certificate No',
    ].forEach((k) => {
      if (k in out) out[k] = formatPlainTextPhone(out[k]);
    });
    return out as unknown as WorkspaceData['govtreg'][number];
  });
}

const GAS_URL_STORAGE_KEY = 'hisabdesk_gas_webapp_url';
const GAS_DEFAULT_TRACK_KEY = 'hisabdesk_gas_default_url';

function readEnvGasUrl(): string {
  try {
    const raw = (import.meta.env?.VITE_GAS_WEB_APP_URL || '').trim();
    return raw && isValidGasUrl(raw) ? raw : '';
  } catch {
    return '';
  }
}

function applyDeployedDefaultUrl(defaultUrl: string): string {
  const cleaned = defaultUrl.trim();
  if (!cleaned || !isValidGasUrl(cleaned)) return getSavedGasUrl();
  try {
    const lastDefault = localStorage.getItem(GAS_DEFAULT_TRACK_KEY) || '';
    const saved = localStorage.getItem(GAS_URL_STORAGE_KEY) || '';
    // Automatically update localStorage whenever the deployed config URL changes or nothing is saved yet.
    if (cleaned !== lastDefault || !saved) {
      localStorage.setItem(GAS_DEFAULT_TRACK_KEY, cleaned);
      localStorage.setItem(GAS_URL_STORAGE_KEY, cleaned);
      return cleaned;
    }
    return saved;
  } catch {
    return cleaned;
  }
}

export function getSavedGasUrl(): string {
  try {
    const saved = (localStorage.getItem(GAS_URL_STORAGE_KEY) || '').trim();
    return saved && isValidGasUrl(saved) ? saved : '';
  } catch {
    return '';
  }
}

export function getInitialGasUrl(): string {
  // 1) Support one-click auto-connect link: ?gasUrl=https://script.google.com/macros/s/.../exec
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const paramUrl = (params.get('gasUrl') || params.get('api') || '').trim();
      if (paramUrl && isValidGasUrl(paramUrl)) {
        saveGasUrl(paramUrl);
        params.delete('gasUrl');
        params.delete('api');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
        return paramUrl;
      }
    }
  } catch {
    // ignore URL parsing errors
  }

  // 2) Check build-time env var VITE_GAS_WEB_APP_URL (auto-updates browsers on redeploy)
  const envUrl = readEnvGasUrl();
  if (envUrl) {
    return applyDeployedDefaultUrl(envUrl);
  }

  // 3) Fallback to saved browser URL
  return getSavedGasUrl();
}

export async function resolveGasUrl(): Promise<string> {
  // Runtime config file /gas-config.json takes effect immediately on redeploy without rebuilding
  try {
    const res = await fetch('/gas-config.json', { cache: 'no-store' });
    if (res.ok) {
      const json = (await res.json()) as { webAppUrl?: unknown };
      const cfgUrl = typeof json?.webAppUrl === 'string' ? json.webAppUrl.trim() : '';
      if (cfgUrl && isValidGasUrl(cfgUrl)) {
        return applyDeployedDefaultUrl(cfgUrl);
      }
    }
  } catch {
    // ignore offline / missing file errors
  }

  const envUrl = readEnvGasUrl();
  if (envUrl) {
    return applyDeployedDefaultUrl(envUrl);
  }

  return getSavedGasUrl();
}

export function saveGasUrl(url: string): void {
  try {
    localStorage.setItem(GAS_URL_STORAGE_KEY, url.trim());
  } catch {
    // ignore storage quota errors
  }
}

export function clearGasUrl(): void {
  try {
    localStorage.removeItem(GAS_URL_STORAGE_KEY);
    localStorage.removeItem(GAS_DEFAULT_TRACK_KEY);
  } catch {
    // ignore
  }
}

interface GasResponse {
  ok: boolean;
  error?: string;
  code?: string;
  [key: string]: unknown;
}

async function postGas<T extends Record<string, unknown>>(
  webAppUrl: string,
  payload: Record<string, unknown>
): Promise<T> {
  const response = await fetch(webAppUrl.trim(), {
    method: 'POST',
    mode: 'cors',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Google Apps Script returned HTTP ${response.status}.`);
  }

  const text = await response.text();
  let json: GasResponse;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      'Unexpected response from Apps Script URL. Verify it ends with /exec and is deployed with access set to "Anyone".'
    );
  }

  if (!json.ok) {
    const rawMsg = json.error || 'Request failed.';
    const friendlyMsg = /^sheet not allowed:/i.test(rawMsg)
      ? `${rawMsg}. Your connected Google Apps Script Web App (/exec) is still running an older Code.gs version that does not allow this tab. Open Apps Script Guide, copy the latest Code.gs into your Apps Script editor, then click Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy (and keep the same /exec URL connected).`
      : rawMsg;
    const err = new Error(friendlyMsg) as Error & {
      code?: string;
    };
    err.code = json.code;
    throw err;
  }

  return json as unknown as T;
}

export async function pingGas(
  webAppUrl: string
): Promise<{ ok: boolean; service?: string }> {
  return postGas(webAppUrl, { action: 'ping' });
}

export async function loginWithGas(
  webAppUrl: string,
  username: string,
  password: string
): Promise<{
  ok: boolean;
  username: string;
  role: UserRole;
  studentId?: string;
  studentRowIndex?: number;
  teacherId?: string;
  teacherRowIndex?: number;
  token: string;
  expiresIn: number;
}> {
  const res = await postGas<{
    ok: boolean;
    username: string;
    role?: string;
    studentId?: string;
    studentRowIndex?: number;
    teacherId?: string;
    teacherRowIndex?: number;
    token: string;
    expiresIn: number;
  }>(webAppUrl, {
    action: 'login',
    username: username.trim(),
    password,
  });
  const roleRaw = String(res.role || 'Admin').trim().toLowerCase();
  const role: UserRole =
    roleRaw === 'student'
      ? 'Student'
      : roleRaw === 'teacher' || roleRaw === 'instructor'
      ? 'Teacher'
      : roleRaw === 'user' || roleRaw === 'viewer' || roleRaw === 'staff'
      ? 'User'
      : 'Admin';
  return {
    ok: res.ok,
    username: res.username,
    role,
    studentId: res.studentId,
    studentRowIndex: res.studentRowIndex,
    teacherId: res.teacherId,
    teacherRowIndex: res.teacherRowIndex,
    token: res.token,
    expiresIn: res.expiresIn,
  };
}

export async function studentLoginWithGas(
  webAppUrl: string,
  studentName: string,
  mobileNumber: string
): Promise<{
  ok: boolean;
  username: string;
  role: 'Student';
  studentId?: string;
  studentRowIndex?: number;
  token: string;
  expiresIn: number;
}> {
  return postGas(webAppUrl, {
    action: 'studentLogin',
    studentName: studentName.trim(),
    mobileNumber: mobileNumber.trim(),
  });
}

export async function teacherLoginWithGas(
  webAppUrl: string,
  teacherName: string,
  phone: string
): Promise<{
  ok: boolean;
  username: string;
  role: 'Teacher';
  teacherId?: string;
  teacherRowIndex?: number;
  token: string;
  expiresIn: number;
}> {
  return postGas(webAppUrl, {
    action: 'teacherLogin',
    teacherName: teacherName.trim(),
    phone: phone.trim(),
  });
}

export async function fetchTeacherPortalDataFromGas(
  webAppUrl: string,
  token: string
): Promise<TeacherPortalData> {
  const res = await postGas<Record<string, unknown>>(webAppUrl, {
    action: 'getTeacherPortalData',
    token,
  });
  const teachers = normalizeTeacherRows(res.teachers);
  const rawTeacher = res.teacher ? normalizeTeacherRows([res.teacher])[0] : null;
  return {
    timezone: String(res.timezone || 'Asia/Dhaka'),
    fetchedAt: String(res.fetchedAt || new Date().toISOString()),
    teacher: rawTeacher || null,
    teachers,
    students: normalizePlainTextRows<Partial<WorkspaceData['students'][number]>>(res.students),
    attendance: normalizePlainTextRows<NonNullable<TeacherPortalData['attendance']>[number]>(
      res.attendance
    ),
    notices: normalizePlainTextRows<TeacherPortalData['notices'][number]>(res.notices),
    courses: Array.isArray(res.courses) ? (res.courses as TeacherPortalData['courses']) : [],
    courseColors:
      res.courseColors && typeof res.courseColors === 'object'
        ? (res.courseColors as Record<string, string>)
        : {},
    messages: normalizePlainTextRows<ChatMessageRecord>(res.messages),
    groupChat:
      res.groupChat && typeof res.groupChat === 'object'
        ? {
            enabled: Boolean((res.groupChat as Record<string, unknown>).enabled),
            messages: normalizePlainTextRows<GroupMessageRecord>(
              (res.groupChat as Record<string, unknown>).messages
            ),
          }
        : undefined,
  };
}

export async function fetchStudentPortalDataFromGas(
  webAppUrl: string,
  token: string
): Promise<StudentPortalData> {
  const res = await postGas<Record<string, unknown>>(webAppUrl, {
    action: 'getStudentPortalData',
    token,
  });
  const rawStudent = res.student ? [res.student] : [];
  const normalizedStudent = normalizeStudentRows(rawStudent)[0];
  return {
    timezone: String(res.timezone || 'Asia/Dhaka'),
    fetchedAt: String(res.fetchedAt || new Date().toISOString()),
    student: normalizedStudent,
    courseInfo: (res.courseInfo as StudentPortalData['courseInfo']) || null,
    invoices: normalizePlainTextRows<StudentPortalData['invoices'][number]>(res.invoices),
    payments: normalizePlainTextRows<StudentPortalData['payments'][number]>(res.payments),
    billingSummary: (res.billingSummary as StudentPortalData['billingSummary']) || {
      totalBilled: 0,
      totalPaid: 0,
      totalDue: 0,
      isPaidInFull: false,
    },
    attendance: normalizePlainTextRows<StudentPortalData['attendance'][number]>(res.attendance),
    notices: normalizePlainTextRows<StudentPortalData['notices'][number]>(res.notices),
    quizzes: Array.isArray(res.quizzes)
      ? (res.quizzes as StudentPortalData['quizzes'])
      : [],
    quizResults: normalizePlainTextRows<StudentPortalData['quizResults'][number]>(
      res.quizResults
    ),
    notes: normalizePlainTextRows<StudentPortalData['notes'][number]>(res.notes),
    messages: normalizePlainTextRows<ChatMessageRecord>(res.messages),
    promoPosts: normalizePlainTextRows<PromoPostRecord>(res.promoPosts),
    groupChat:
      res.groupChat && typeof res.groupChat === 'object'
        ? {
            enabled: Boolean((res.groupChat as Record<string, unknown>).enabled),
            locked: Boolean((res.groupChat as Record<string, unknown>).locked),
            messages: normalizePlainTextRows<GroupMessageRecord>(
              (res.groupChat as Record<string, unknown>).messages
            ),
          }
        : undefined,
    govtRegRecord:
      res.govtRegRecord && typeof res.govtRegRecord === 'object'
        ? normalizePlainTextRows<NonNullable<StudentPortalData['govtRegRecord']>>([
            res.govtRegRecord,
          ])[0] || null
        : null,
    certificateAccess:
      res.certificateAccess && typeof res.certificateAccess === 'object'
        ? {
            locked: Boolean((res.certificateAccess as Record<string, unknown>).locked),
          }
        : undefined,
    portalAccess:
      res.portalAccess && typeof res.portalAccess === 'object'
        ? {
            certificateLocked: Boolean(
              (res.portalAccess as Record<string, unknown>).certificateLocked
            ),
            receiptLocked: Boolean(
              (res.portalAccess as Record<string, unknown>).receiptLocked
            ),
            downloadDisabled: Boolean(
              (res.portalAccess as Record<string, unknown>).downloadDisabled
            ),
            govtInfoLocked: Boolean(
              (res.portalAccess as Record<string, unknown>).govtInfoLocked
            ),
            groupChatLocked: Boolean(
              (res.portalAccess as Record<string, unknown>).groupChatLocked
            ),
            accessExpiryDate: String(
              (res.portalAccess as Record<string, unknown>).accessExpiryDate || ''
            ),
            isGovtStudent: Boolean(
              (res.portalAccess as Record<string, unknown>).isGovtStudent
            ),
          }
        : undefined,
  };
}

export async function submitQuizAttemptToGas(
  webAppUrl: string,
  token: string,
  quizId: string,
  answers: Record<string, number | string>
): Promise<{ ok: boolean; result: QuizAttemptResponse }> {
  return postGas(webAppUrl, {
    action: 'submitQuizAttempt',
    token,
    quizId,
    answers,
  });
}

export async function sendStudentMessageToGas(
  webAppUrl: string,
  token: string,
  message: string
): Promise<{ ok: boolean; message: ChatMessageRecord }> {
  return postGas(webAppUrl, {
    action: 'sendStudentMessage',
    token,
    message,
  });
}

export async function fetchStudentMessagesFromGas(
  webAppUrl: string,
  token: string
): Promise<{ ok: boolean; messages: ChatMessageRecord[] }> {
  const res = await postGas<{ ok: boolean; messages: unknown }>(webAppUrl, {
    action: 'getStudentMessages',
    token,
  });
  return {
    ok: res.ok,
    messages: normalizePlainTextRows<ChatMessageRecord>(res.messages),
  };
}

export async function sendAdminMessageToGas(
  webAppUrl: string,
  token: string,
  payload: {
    studentRow?: number | string;
    studentId?: string;
    studentName: string;
    mobileNumber?: string;
    message: string;
  }
): Promise<{ ok: boolean; message: ChatMessageRecord }> {
  return postGas(webAppUrl, {
    action: 'sendAdminMessage',
    token,
    ...payload,
  });
}

export async function logoutFromGas(
  webAppUrl: string,
  token: string
): Promise<void> {
  try {
    await postGas(webAppUrl, { action: 'logout', token });
  } catch {
    // non-fatal
  }
}

function normalizePriceValue(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? String(raw) : '';
  }
  const bn = '০১২৩৪৫৬৭৮৯';
  const ascii = String(raw)
    .replace(/\u00A0/g, ' ')
    .replace(/[০-৯]/g, (ch) => String(bn.indexOf(ch)))
    .trim();
  if (!ascii) return '';
  const cleaned = ascii.replace(/[৳,\s]|BDT|Tk\.?/gi, '');
  if (!cleaned) return '';
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? String(parsed) : ascii;
}

export async function fetchAllDataFromGas(
  webAppUrl: string,
  token: string
): Promise<WorkspaceData> {
  const res = await postGas<Record<string, unknown>>(webAppUrl, {
    action: 'getAllData',
    token,
  });
  const settings = res.settings as WorkspaceData['settings'] | undefined;
  const roleRaw = String(res.role || 'Admin').trim().toLowerCase();
  const role: UserRole =
    roleRaw === 'student'
      ? 'Student'
      : roleRaw === 'teacher' || roleRaw === 'instructor'
      ? 'Teacher'
      : roleRaw === 'user' || roleRaw === 'viewer' || roleRaw === 'staff'
      ? 'User'
      : 'Admin';
  return {
    user: String(res.user || ''),
    role,
    timezone: String(res.timezone || 'Asia/Dhaka'),
    fetchedAt: String(res.fetchedAt || new Date().toISOString()),
    settings: settings
      ? (() => {
          const settingsRaw = settings as unknown as Record<string, unknown>;
          const rawCourses = Array.isArray(settings.courses) ? settings.courses : [];
          const hasPriceMap =
            typeof settingsRaw.coursePrices === 'object' &&
            settingsRaw.coursePrices !== null;
          const anyCourseHasPriceKey = rawCourses.some((c) => {
            const o = c as unknown as Record<string, unknown>;
            return (
              'price' in o ||
              'Course Price' in o ||
              'Price' in o ||
              'colE' in o ||
              'columnE' in o
            );
          });
          const hasPriceColumn =
            settingsRaw.hasPriceColumn === true ||
            hasPriceMap ||
            rawCourses.length === 0 ||
            anyCourseHasPriceKey;
          const settingsTabFound =
            settingsRaw.settingsTabFound !== undefined
              ? Boolean(settingsRaw.settingsTabFound)
              : true;
          const courseColors =
            typeof settingsRaw.courseColors === 'object' &&
            settingsRaw.courseColors !== null
              ? (settingsRaw.courseColors as Record<string, string>)
              : {};

          return {
            incomeCategories: Array.isArray(settings.incomeCategories)
              ? settings.incomeCategories
              : [],
            expenseCategories: Array.isArray(settings.expenseCategories)
              ? settings.expenseCategories
              : [],
            hasPriceColumn,
            settingsTabFound,
            courseColors,
            hasDeletePassword: Boolean(settingsRaw.hasDeletePassword),
            deletePasswordSupported: settingsRaw.deletePasswordSupported === true,
            courses: rawCourses.map((c) => {
              const rawObj = c as unknown as Record<string, unknown>;
              const name = String(
                c.name ?? rawObj['Course List'] ?? rawObj['Course Name'] ?? ''
              )
                .replace(/\u00A0/g, ' ')
                .trim();
              const description = String(
                c.description ?? rawObj['Course Description'] ?? ''
              ).trim();
              const priceMap = (settingsRaw.coursePrices || {}) as Record<
                string,
                unknown
              >;
              const mapKey = name.replace(/\s+/g, ' ').toLowerCase();
              const rawPrice =
                c.price !== undefined && c.price !== ''
                  ? c.price
                  : rawObj['Course Price'] !== undefined &&
                    rawObj['Course Price'] !== ''
                  ? rawObj['Course Price']
                  : rawObj['Price'] !== undefined && rawObj['Price'] !== ''
                  ? rawObj['Price']
                  : rawObj['colE'] !== undefined && rawObj['colE'] !== ''
                  ? rawObj['colE']
                  : rawObj['columnE'] !== undefined && rawObj['columnE'] !== ''
                  ? rawObj['columnE']
                  : priceMap[mapKey];
              const color = String(
                rawObj.color ?? courseColors[mapKey] ?? ''
              ).trim();
              return {
                rowIndex: c.rowIndex,
                name,
                description,
                price: normalizePriceValue(rawPrice),
                color,
              };
            }),
          };
        })()
      : {
          incomeCategories: [],
          expenseCategories: [],
          courses: [],
          courseColors: {},
          hasPriceColumn: true,
          settingsTabFound: true,
          hasDeletePassword: false,
          deletePasswordSupported: false,
        },
    income: normalizePlainTextRows<WorkspaceData['income'][number]>(res.income),
    expense: normalizePlainTextRows<WorkspaceData['expense'][number]>(res.expense),
    students: normalizeStudentRows(res.students),
    invoices: normalizePlainTextRows<WorkspaceData['invoices'][number]>(res.invoices),
    attendance: normalizePlainTextRows<WorkspaceData['attendance'][number]>(res.attendance),
    teachers: normalizeTeacherRows(res.teachers),
    teacherPayroll: normalizePlainTextRows<WorkspaceData['teacherPayroll'][number]>(res.teacherPayroll),
    crmCustomers: normalizePlainTextRows<WorkspaceData['crmCustomers'][number]>(res.crmCustomers),
    vendors: normalizePlainTextRows<WorkspaceData['vendors'][number]>(res.vendors),
    vendorBills: normalizePlainTextRows<WorkspaceData['vendorBills'][number]>(res.vendorBills),
    govtreg: normalizeGovtRegRows(res.govtreg),
    notices: normalizePlainTextRows<WorkspaceData['notices'][number]>(res.notices),
    quizzes: normalizePlainTextRows<WorkspaceData['quizzes'][number]>(res.quizzes),
    quizResults: normalizePlainTextRows<WorkspaceData['quizResults'][number]>(res.quizResults),
    classroomNotes: normalizePlainTextRows<WorkspaceData['classroomNotes'][number]>(
      res.classroomNotes
    ),
    messages: normalizePlainTextRows<ChatMessageRecord>(res.messages),
    tasks: normalizePlainTextRows<NonNullable<WorkspaceData['tasks']>[number]>(res.tasks),
    groupMessages: normalizePlainTextRows<GroupMessageRecord>(res.groupMessages),
    promoPosts: normalizePlainTextRows<PromoPostRecord>(res.promoPosts),
    groupChatEnabled: Boolean(res.groupChatEnabled),
  };
}

export async function addRecordToGas(
  webAppUrl: string,
  token: string,
  sheetName: SheetTabName,
  record: Record<string, unknown>
): Promise<{
  rowIndex: number;
  record: Record<string, unknown>;
  batchColumnsSaved?: boolean;
  govtregColumnsSaved?: boolean;
  headers?: string[];
}> {
  return postGas(webAppUrl, {
    action: 'addRecord',
    token,
    sheetName,
    record,
  });
}

export async function addRecordsBatchToGas(
  webAppUrl: string,
  token: string,
  sheetName: SheetTabName,
  records: Array<Record<string, unknown>>
): Promise<{ insertedCount: number }> {
  try {
    return await postGas(webAppUrl, {
      action: 'addRecordsBatch',
      token,
      sheetName,
      records,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/unknown action.*addrecordsbatch/i.test(msg)) {
      for (const record of records) {
        await addRecordToGas(webAppUrl, token, sheetName, record);
      }
      return { insertedCount: records.length };
    }
    throw err;
  }
}

export async function updateRecordInGas(
  webAppUrl: string,
  token: string,
  sheetName: SheetTabName,
  rowIndex: number,
  record: Record<string, unknown>
): Promise<{
  rowIndex: number;
  record: Record<string, unknown>;
  batchColumnsSaved?: boolean;
  govtregColumnsSaved?: boolean;
  headers?: string[];
}> {
  return postGas(webAppUrl, {
    action: 'updateRecord',
    token,
    sheetName,
    rowIndex,
    record,
  });
}

export async function deleteRecordFromGas(
  webAppUrl: string,
  token: string,
  sheetName: SheetTabName,
  rowIndex: number,
  deletePassword: string
): Promise<{ deletedRowIndex: number }> {
  return postGas(webAppUrl, {
    action: 'deleteRecord',
    token,
    sheetName,
    rowIndex,
    deletePassword,
  });
}

export async function verifyDeletePasswordInGas(
  webAppUrl: string,
  token: string,
  deletePassword: string
): Promise<{ ok: boolean }> {
  return postGas(webAppUrl, {
    action: 'verifyDeletePassword',
    token,
    deletePassword,
  });
}

export async function saveAttendanceToGas(
  webAppUrl: string,
  token: string,
  records: Array<Record<string, unknown>>
): Promise<{ savedCount: number }> {
  return postGas(webAppUrl, {
    action: 'saveAttendance',
    token,
    records,
  });
}

export async function addSettingToGas(
  webAppUrl: string,
  token: string,
  column: 'incomeCategory' | 'expenseCategory' | 'course',
  value: string,
  description?: string,
  price?: string,
  color?: string
): Promise<{ rowIndex: number }> {
  return postGas(webAppUrl, {
    action: 'addSetting',
    token,
    column,
    value,
    description: description || '',
    price: price ?? '',
    color: color || '',
  });
}

export async function updateSettingInGas(
  webAppUrl: string,
  token: string,
  column: 'incomeCategory' | 'expenseCategory' | 'course',
  rowIndex: number,
  value: string,
  description?: string,
  price?: string,
  color?: string
): Promise<void> {
  await postGas(webAppUrl, {
    action: 'updateSetting',
    token,
    column,
    rowIndex,
    value,
    description: description || '',
    price: price ?? '',
    color: color !== undefined ? color : undefined,
  });
}

export async function updateCourseColorInGas(
  webAppUrl: string,
  token: string,
  courseName: string,
  rowIndex: number | undefined,
  color: string
): Promise<{ rowIndex?: number; color?: string }> {
  const res = await postGas<{ rowIndex?: number; color?: string }>(webAppUrl, {
    action: 'updateCourseColor',
    token,
    courseName,
    rowIndex,
    color,
  });
  return { rowIndex: res.rowIndex, color: res.color };
}

export async function deleteSettingFromGas(
  webAppUrl: string,
  token: string,
  column: 'incomeCategory' | 'expenseCategory' | 'course',
  rowIndex: number,
  deletePassword: string
): Promise<void> {
  await postGas(webAppUrl, {
    action: 'deleteSetting',
    token,
    column,
    rowIndex,
    deletePassword,
  });
}

export async function runSetupSheetsInGas(
  webAppUrl: string,
  token: string
): Promise<void> {
  await postGas(webAppUrl, {
    action: 'setupSheets',
    token,
  });
}

export async function saveTeacherAttendanceToGas(
  webAppUrl: string,
  token: string,
  records: Array<Record<string, unknown>>
): Promise<{ savedCount: number }> {
  return postGas(webAppUrl, {
    action: 'saveTeacherAttendance',
    token,
    records,
  });
}

export async function setStudentPortalControlsInGas(
  webAppUrl: string,
  token: string,
  params: {
    studentRowIndex: number;
    portalLocked?: boolean;
    certificateLocked?: boolean;
    receiptLocked?: boolean;
    downloadDisabled?: boolean;
    govtInfoLocked?: boolean;
    groupChatLocked?: boolean;
    accessExpiryDate?: string;
  }
): Promise<{
  ok: boolean;
  studentRowIndex: number;
  updated: Record<string, string>;
}> {
  return postGas(webAppUrl, {
    action: 'setStudentPortalControls',
    token,
    ...params,
  });
}

export async function setTeacherPortalControlsInGas(
  webAppUrl: string,
  token: string,
  params: {
    teacherRowIndex: number;
    portalLocked: boolean;
  }
): Promise<{
  ok: boolean;
  teacherRowIndex: number;
  updated: Record<string, string>;
}> {
  return postGas(webAppUrl, {
    action: 'setTeacherPortalControls',
    token,
    ...params,
  });
}

export async function setStudentCertificateTakenInGas(
  webAppUrl: string,
  token: string,
  params: {
    studentRowIndex: number;
    taken: boolean;
    takenDate?: string;
    receiver?: string;
    note?: string;
  }
): Promise<{
  ok: boolean;
  studentRowIndex: number;
  updated: Record<string, string>;
}> {
  return postGas(webAppUrl, {
    action: 'setStudentCertificateTaken',
    token,
    ...params,
  });
}

export async function fetchTeacherMessagesFromGas(
  webAppUrl: string,
  token: string
): Promise<{ ok: boolean; messages: ChatMessageRecord[] }> {
  const res = await postGas<{ ok: boolean; messages: unknown }>(webAppUrl, {
    action: 'getTeacherMessages',
    token,
  });
  return {
    ok: res.ok,
    messages: normalizePlainTextRows<ChatMessageRecord>(res.messages),
  };
}

export async function sendTeacherMessageToGas(
  webAppUrl: string,
  token: string,
  payload: {
    studentRow?: number | string;
    studentId?: string;
    studentName: string;
    message: string;
  }
): Promise<{ ok: boolean; message: ChatMessageRecord }> {
  return postGas(webAppUrl, {
    action: 'sendTeacherMessage',
    token,
    ...payload,
  });
}

export async function fetchGroupMessagesFromGas(
  webAppUrl: string,
  token: string
): Promise<{
  ok: boolean;
  enabled: boolean;
  locked: boolean;
  messages: GroupMessageRecord[];
}> {
  const res = await postGas<{
    ok: boolean;
    enabled?: boolean;
    locked?: boolean;
    messages?: unknown;
  }>(webAppUrl, {
    action: 'getGroupMessages',
    token,
  });
  return {
    ok: res.ok,
    enabled: Boolean(res.enabled),
    locked: Boolean(res.locked),
    messages: normalizePlainTextRows<GroupMessageRecord>(res.messages),
  };
}

export async function sendGroupMessageToGas(
  webAppUrl: string,
  token: string,
  message: string
): Promise<{ ok: boolean; message: GroupMessageRecord }> {
  return postGas(webAppUrl, {
    action: 'sendGroupMessage',
    token,
    message,
  });
}

export async function setGroupChatSettingsInGas(
  webAppUrl: string,
  token: string,
  enabled: boolean
): Promise<{ ok: boolean; enabled: boolean }> {
  return postGas(webAppUrl, {
    action: 'setGroupChatSettings',
    token,
    enabled,
  });
}

export async function fetchLandingConfigFromGas(
  webAppUrl: string
): Promise<{ ok: boolean; config: Record<string, unknown> | null }> {
  return postGas(webAppUrl, {
    action: 'getLandingConfig',
  });
}

export async function saveLandingConfigToGas(
  webAppUrl: string,
  token: string,
  config: Record<string, unknown>
): Promise<{ ok: boolean; updatedAt?: string; config?: Record<string, unknown> }> {
  return postGas(webAppUrl, {
    action: 'saveLandingConfig',
    token,
    config,
  });
}

export interface VerifiedCertificateInfo {
  status: string;
  studentName: string;
  studentId: string;
  course: string;
  certNo: string;
  issueDate: string;
  startDate: string;
  endDate: string;
  grade: string;
  photo: string;
  verifiedAt: string;
}

export async function verifyCertificateFromGas(
  webAppUrl: string,
  certNo: string,
  studentId?: string
): Promise<{
  ok: boolean;
  found: boolean;
  disabled?: boolean;
  locked?: boolean;
  message?: string;
  certificate?: VerifiedCertificateInfo;
}> {
  return postGas(webAppUrl, {
    action: 'verifyCertificate',
    certNo,
    studentId: studentId || '',
  });
}
