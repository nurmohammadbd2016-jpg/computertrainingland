/**
 * ============================================================================
 * Computer Training Land — Google Apps Script Backend (Code.gs)
 * Google Sheet ID: 1IE3acwCahjoeqZ-CixSVgrgJwLYU2NNSa8_Y6Vbd3sU
 * ============================================================================
 *
 * SETUP INSTRUCTIONS:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Delete any existing code in Code.gs and paste this entire script.
 * 3. Save (Ctrl+S).
 * 4. Optional: Select `setupSheets` from the top toolbar and click Run once
 *    to create any missing tabs and verify headers (does NOT overwrite data).
 * 5. Click Deploy -> Manage deployments -> Edit (pencil) -> New version -> Deploy.
 *    (First time? Deploy -> New deployment -> Web app -> Execute as: Me -> Anyone)
 *
 * NOTE ON SETTINGS TAB (Columns A–G):
 * - Col A: Income Category
 * - Col B: Expenses Category
 * - Col C: Course List
 * - Col D: Course Description
 * - Col E: Course Price (kept blank when empty)
 * - Col F: Course Color (hex color for Course Calendar, e.g. #0EA5E9)
 * - Col G: Delete Password (Cell G2 is required to confirm ANY deletion)
 *
 * NEW TABS AUTO-CREATED BY setupSheets():
 * - Teachers, Teacher Payroll, CRM Customers, Vendors, Vendor Bills, Govtreg
 * - Notices, Quizzes, Quiz Results, Classroom Notes, Messages
 *
 * SPEED OPTIMIZATIONS (FAST EVERY TIME):
 * - Single-pass `getSpreadsheet_()` & sheet map per execution
 * - Single `getValues()` read per sheet (cuts Google Sheets RPC calls in half)
 * - Chunked `CacheService` caching with versioned instant invalidation on any write
 * - `getOrder()` fast ordered bundle loader + optional `warmCache()` trigger function
 * - Batched attendance writes & streamlined add/update without redundant re-reads
 */

const SHEET_ID = '1IE3acwCahjoeqZ-CixSVgrgJwLYU2NNSa8_Y6Vbd3sU';
const SESSION_TTL_SECONDS = 21600; // 6 hours
const DATA_CACHE_TTL_SECONDS = 300; // 5 minutes (invalidated instantly on any write)
const CACHE_CHUNK_SIZE = 85000; // safely below CacheService 100KB per-key limit
const CACHE_MAX_CHUNKS = 8; // up to ~680KB cached payload
const API_VERSION = '2026-12-29-ctl-v14';

// Per-execution in-memory caches (avoid repeated RPC calls inside one request)
let _execSpreadsheet = null;
let _execSheetsMap = null;
let _execTimezone = null;

const TABS = {
  LOGIN: 'Login',
  INCOME: 'Income Data',
  EXPENSE: 'Expense Data',
  STUDENT: 'Student Info',
  INVOICE: 'Invoice Data',
  SETTINGS: 'Settings',
  ATTENDANCE: 'Attendance',
  TEACHERS: 'Teachers',
  TEACHER_PAYROLL: 'Teacher Payroll',
  CRM: 'CRM Customers',
  VENDORS: 'Vendors',
  VENDOR_BILLS: 'Vendor Bills',
  GOVTREG: 'Govtreg',
  NOTICES: 'Notices',
  QUIZZES: 'Quizzes',
  QUIZ_RESULTS: 'Quiz Results',
  CLASSROOM_NOTES: 'Classroom Notes',
  MESSAGES: 'Messages',
  TEACHER_ATTENDANCE: 'Teacher Attendance',
  TASKS: 'Tasks',
  GROUP_MESSAGES: 'Group Messages',
  PROMO_POSTS: 'Promo Posts',
};

const SCHEMAS = {
  'Login': ['Username', 'Password', 'Role'],
  'Income Data': [
    'Timestamp',
    'Date',
    'Type',
    'Received From',
    'Received By Item',
    'Amount',
    'Recipient No',
    'Note',
  ],
  'Expense Data': [
    'Timestamp',
    'Date',
    'Type',
    'Category',
    'Amount',
    'Recipient No',
    'Note',
  ],
  'Student Info': [
    'Timestamp',
    'Date',
    'Type',
    'Course Category',
    'Student ID',
    'Student Name',
    "Father's Name",
    "Mother's Name",
    'Address',
    'Mobile Number',
    'Other Contact',
    'Email',
    'NID',
    'Date of Birth',
    'Marital Status',
    'Religion',
    'Gender',
    'Course Starting Date',
    'Course Ending Date',
    'Student Status',
    'Note',
    'Batch Start Time',
    'Batch End Time',
    'Batch Days',
    'Student Photo',
    'Certificate No',
    'Certificate Issue Date',
    'Certificate Grade',
    'Certificate Courses JSON',
    'Portal Locked',
    'Certificate Locked',
    'Receipt Locked',
    'Download Disabled',
    'Govt Info Locked',
    'Access Expiry Date',
    'Certificate Taken',
    'Certificate Taken Date',
    'Certificate Receiver',
    'Certificate Handover Note',
    'Group Chat Locked',
    'Examination Name',
    'Subject/Department',
    'Board',
    'Passing Year',
    'Result',
  ],
  'Invoice Data': [
    'Timestamp',
    'Date',
    'Type',
    'Course Name',
    'Course Description',
    'Course Price',
    'Quantity',
    'Discount',
    'Amount',
    'Note',
    'Student Photo',
  ],
  'Settings': [
    'Income Category',
    'Expenses Category',
    'Course List',
    'Course Description',
    'Course Price',
    'Course Color',
    'Delete Password',
  ],
  'Attendance': [
    'Timestamp',
    'Date',
    'Course Name',
    'Student ID',
    'Student Name',
    'Status',
    'Note',
  ],
  'Teachers': [
    'Timestamp',
    'Teacher ID',
    'Teacher Name',
    'Phone',
    'Email',
    'Assigned Course',
    'Monthly Salary',
    'Joining Date',
    'Status',
    'Note',
    'Teacher Photo',
    'Starting Date',
    'Ending Date',
    'Batch Start Time',
    'Batch End Time',
    'Batch Days',
    'Room / Lab',
    'Portal Locked',
  ],
  'Teacher Payroll': [
    'Timestamp',
    'Date',
    'Month',
    'Teacher ID',
    'Teacher Name',
    'Base Salary',
    'Bonus',
    'Deduction',
    'Net Paid',
    'Payment Method',
    'Status',
    'Note',
  ],
  'CRM Customers': [
    'Timestamp',
    'Date',
    'Customer ID',
    'Customer Name',
    'Customer Type',
    'Mobile',
    'Email',
    'Company',
    'Address',
    'Source',
    'Stage',
    'Follow-Up Date',
    'Estimated Value',
    'Note',
    'Customer Photo',
  ],
  'Vendors': [
    'Timestamp',
    'Vendor ID',
    'Vendor Name',
    'Category',
    'Contact Person',
    'Mobile',
    'Email',
    'Address',
    'Status',
    'Note',
  ],
  'Vendor Bills': [
    'Timestamp',
    'Date',
    'Bill No',
    'Vendor ID',
    'Vendor Name',
    'Description',
    'Amount',
    'Paid Amount',
    'Due Amount',
    'Payment Method',
    'Status',
    'Note',
  ],
  'Govtreg': [
    'Timestamp',
    'Reg Date',
    'Roll No',
    'Registration No',
    'Session',
    'Batch',
    'Student Name',
    "Father's Name",
    "Mother's Name",
    'Date of Birth',
    'Gender',
    'Mobile Number',
    'NID / Birth Reg',
    'Address',
    'Course Name',
    'Written Marks',
    'Practical Marks',
    'Viva Marks',
    'Total Marks',
    'Result / Grade',
    'Certificate No',
    'Status',
    'Student Photo',
    'Note',
    'SSC Board',
    'SSC Passing Year',
    'Paid Status',
    'Registration Institute Name',
    'Course Registration No',
    'Grade Point',
    'Certificate Taken',
    'Certificate Taken Date',
    'Certificate Receiver',
    'Certificate Handover Note',
  ],
  'Notices': [
    'Timestamp',
    'Date',
    'Title',
    'Message',
    'Audience',
    'Priority',
    'Status',
    'Posted By',
  ],
  'Quizzes': [
    'Timestamp',
    'Quiz ID',
    'Title',
    'Course',
    'Duration Min',
    'Pass Score',
    'Status',
    'Questions JSON',
    'Created By',
  ],
  'Quiz Results': [
    'Timestamp',
    'Date',
    'Quiz ID',
    'Quiz Title',
    'Student ID',
    'Student Name',
    'Mobile Number',
    'Course',
    'Score',
    'Total',
    'Percentage',
    'Grade',
    'Status',
    'Answers JSON',
  ],
  'Classroom Notes': [
    'Timestamp',
    'Note ID',
    'Date',
    'Course',
    'Topic',
    'Title',
    'Content',
    'Attachment Label',
    'Attachment URL',
    'Posted By',
    'Pinned',
    'Status',
  ],
  'Messages': [
    'Timestamp',
    'Message ID',
    'Student Row',
    'Student ID',
    'Student Name',
    'Mobile Number',
    'Sender Role',
    'Sender Name',
    'Message',
    'Read Status',
  ],
  'Teacher Attendance': [
    'Timestamp',
    'Date',
    'Teacher ID',
    'Teacher Name',
    'Assigned Course',
    'Status',
    'Note',
  ],
  'Tasks': [
    'Timestamp',
    'Task ID',
    'Title',
    'Note',
    'Category',
    'Priority',
    'Status',
    'Due Date',
    'Start Time',
    'End Time',
    'Assigned To',
    'Completed Date',
  ],
  'Group Messages': [
    'Timestamp',
    'Message ID',
    'Sender Role',
    'Sender ID',
    'Sender Name',
    'Course',
    'Message',
    'Status',
  ],
  'Promo Posts': [
    'Timestamp',
    'Post ID',
    'Title',
    'Caption',
    'Image URL',
    'Link URL',
    'CTA Label',
    'Audience',
    'Priority',
    'Start Date',
    'End Date',
    'Status',
    'Posted By',
  ],
};

const MUTABLE_TABS = [
  TABS.INCOME,
  TABS.EXPENSE,
  TABS.STUDENT,
  TABS.INVOICE,
  TABS.ATTENDANCE,
  TABS.TEACHERS,
  TABS.TEACHER_PAYROLL,
  TABS.TEACHER_ATTENDANCE,
  TABS.CRM,
  TABS.VENDORS,
  TABS.VENDOR_BILLS,
  TABS.GOVTREG,
  TABS.NOTICES,
  TABS.QUIZZES,
  TABS.QUIZ_RESULTS,
  TABS.CLASSROOM_NOTES,
  TABS.MESSAGES,
  TABS.TASKS,
  TABS.GROUP_MESSAGES,
  TABS.PROMO_POSTS,
];

function resolveMutableTab_(rawName) {
  const cleaned = String(rawName || '').replace(/\u00A0/g, ' ').trim();
  if (!cleaned) return '';
  if (MUTABLE_TABS.indexOf(cleaned) !== -1) return cleaned;
  const lower = cleaned.toLowerCase();
  if (
    lower === 'govtreg' ||
    lower === 'govt reg' ||
    lower === 'govt ms office' ||
    lower === 'govt_reg'
  ) {
    return TABS.GOVTREG;
  }
  if (lower === 'student info' || lower === 'students') return TABS.STUDENT;
  for (let i = 0; i < MUTABLE_TABS.length; i++) {
    if (MUTABLE_TABS[i].toLowerCase() === lower) return MUTABLE_TABS[i];
  }
  return '';
}

const NUMERIC_FIELDS = {
  Amount: true,
  'Course Price': true,
  Quantity: true,
  Discount: true,
  'Monthly Salary': true,
  'Base Salary': true,
  Bonus: true,
  Deduction: true,
  'Net Paid': true,
  'Estimated Value': true,
  'Paid Amount': true,
  'Due Amount': true,
  'Written Marks': true,
  'Practical Marks': true,
  'Viva Marks': true,
  'Total Marks': true,
  'Duration Min': true,
  'Pass Score': true,
  Score: true,
  Total: true,
  Percentage: true,
  'Student Row': true,
};

/**
 * Columns always stored & returned strictly as Plain Text ('@') so mobile numbers
 * like 01712345678 never lose their leading zero or turn into scientific notation.
 */
const PLAIN_TEXT_FIELDS = {
  'Mobile Number': true,
  'Other Contact': true,
  'Recipient No': true,
  Phone: true,
  Mobile: true,
  'Student ID': true,
  NID: true,
  'NID / Birth Reg': true,
  'Roll No': true,
  'Registration No': true,
  'Course Registration No': true,
  'SSC Passing Year': true,
  'Passing Year': true,
  'Grade Point': true,
  'Certificate No': true,
  'Teacher ID': true,
  'Customer ID': true,
  'Vendor ID': true,
  'Bill No': true,
  'Quiz ID': true,
  'Note ID': true,
  'Message ID': true,
  'Room / Lab': true,
  'Batch Start Time': true,
  'Batch End Time': true,
  'Batch Days': true,
};

const TIME_FIELDS = {
  'Batch Start Time': true,
  'Batch End Time': true,
};

function ensureSheetColumns_(sheet, minCols) {
  const maxCols = sheet.getMaxColumns();
  if (maxCols < minCols) {
    sheet.insertColumnsAfter(maxCols, minCols - maxCols);
  }
}

/**
 * Ensures every header defined in SCHEMAS[tabName] exists in row 1 without
 * shifting or overwriting any existing columns. Returns the active header list.
 */
function normalizeHeaderKey_(h) {
  return String(h || '')
    .replace(/\u00A0/g, ' ')
    .replace(/[:_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const STUDENT_HEADER_ALIASES = {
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
  'grade': 'Certificate Grade',
  'certificate courses json': 'Certificate Courses JSON',
  'certificate courses': 'Certificate Courses JSON',
  'examination name': 'Examination Name',
  'exam name': 'Examination Name',
  'last examination': 'Examination Name',
  'subject/department': 'Subject/Department',
  'subject department': 'Subject/Department',
  subject: 'Subject/Department',
  department: 'Subject/Department',
  board: 'Board',
  'education board': 'Board',
  'passing year': 'Passing Year',
  'pass year': 'Passing Year',
  result: 'Result',
  gpa: 'Result',
};

const GOVTREG_HEADER_ALIASES = {
  'reg date': 'Reg Date',
  'registration date': 'Reg Date',
  date: 'Reg Date',
  'roll no': 'Roll No',
  'ssc roll': 'Roll No',
  'ssc roll no': 'Roll No',
  roll: 'Roll No',
  'roll number': 'Roll No',
  'registration no': 'Registration No',
  'ssc registration': 'Registration No',
  'ssc registration no': 'Registration No',
  'ssc reg': 'Registration No',
  'ssc reg no': 'Registration No',
  'reg no': 'Registration No',
  'reg number': 'Registration No',
  'registration number': 'Registration No',
  'ssc board': 'SSC Board',
  'ssc passing year': 'SSC Passing Year',
  'passing year': 'SSC Passing Year',
  'paid status': 'Paid Status',
  'payment status': 'Paid Status',
  session: 'Session',
  batch: 'Batch',
  'student name': 'Student Name',
  name: 'Student Name',
  'candidate name': 'Student Name',
  "father's name": "Father's Name",
  'father name': "Father's Name",
  fathersname: "Father's Name",
  "mother's name": "Mother's Name",
  'mother name': "Mother's Name",
  mothersname: "Mother's Name",
  'date of birth': 'Date of Birth',
  dob: 'Date of Birth',
  'birth date': 'Date of Birth',
  gender: 'Gender',
  sex: 'Gender',
  'mobile number': 'Mobile Number',
  mobile: 'Mobile Number',
  phone: 'Mobile Number',
  'phone number': 'Mobile Number',
  'nid / birth reg': 'NID / Birth Reg',
  'nid birth reg': 'NID / Birth Reg',
  'nid/ birth registration': 'NID / Birth Reg',
  'nid / birth registration': 'NID / Birth Reg',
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
  cgpa: 'Grade Point',
  'registration institute name': 'Registration Institute Name',
  'institute name': 'Registration Institute Name',
  'reg institute name': 'Registration Institute Name',
  'course registration no': 'Course Registration No',
  'course reg no': 'Course Registration No',
  'course registration': 'Course Registration No',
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
  remarks: 'Note',
};

function getCanonicalHeader_(rawHeader, tabName) {
  const key = normalizeHeaderKey_(rawHeader);
  if (!key) return '';
  if (tabName === TABS.STUDENT && STUDENT_HEADER_ALIASES[key]) {
    return STUDENT_HEADER_ALIASES[key];
  }
  if (tabName === TABS.GOVTREG && GOVTREG_HEADER_ALIASES[key]) {
    return GOVTREG_HEADER_ALIASES[key];
  }
  const schema = SCHEMAS[tabName] || [];
  for (let i = 0; i < schema.length; i++) {
    if (normalizeHeaderKey_(schema[i]) === key) {
      return schema[i];
    }
  }
  return String(rawHeader || '').replace(/\u00A0/g, ' ').trim();
}

/**
 * Dynamically maps Settings/Setting tab column headers to 1-based column indices
 * so Course Color and Delete Password always read/write directly to the exact
 * column where the user placed them (falling back to F=6 and G=7 if absent).
 */
function getSettingsColumnMap_(sheet) {
  const map = {
    incomeCategory: 1,
    expenseCategory: 2,
    course: 3,
    courseDescription: 4,
    coursePrice: 5,
    courseColor: 6,
    deletePassword: 7,
  };
  if (!sheet || sheet.getLastRow() === 0) return map;
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const row1 = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  row1.forEach(function (cell, idx) {
    const k = normalizeHeaderKey_(cell);
    if (!k) return;
    const col1 = idx + 1;
    if (k === 'income category' || k === 'income categories') {
      map.incomeCategory = col1;
    } else if (
      k === 'expenses category' ||
      k === 'expense category' ||
      k === 'expenses categories'
    ) {
      map.expenseCategory = col1;
    } else if (k === 'course list' || k === 'course name' || k === 'courses') {
      map.course = col1;
    } else if (k === 'course description' || k === 'description') {
      map.courseDescription = col1;
    } else if (k === 'course price' || k === 'price' || k === 'course fee') {
      map.coursePrice = col1;
    } else if (k === 'course color' || k === 'course colour' || k === 'color') {
      map.courseColor = col1;
    } else if (k === 'delete password' || k === 'delete pass' || k === 'password') {
      map.deletePassword = col1;
    }
  });
  return map;
}

function getSheetForTab_(ss, tabName) {
  if (tabName === TABS.SETTINGS) {
    return findSheet_(ss, TABS.SETTINGS, ['Setting', 'Course Settings']);
  }
  if (tabName === TABS.GOVTREG) {
    return findSheet_(ss, TABS.GOVTREG, ['GovtReg', 'Govt Reg', 'govtreg', 'Govt MS Office']);
  }
  if (tabName === TABS.STUDENT) {
    return findSheet_(ss, TABS.STUDENT, ['student info', 'Students']);
  }
  return findSheet_(ss, tabName, []);
}

/**
 * Ensures every header defined in SCHEMAS[tabName] exists in row 1 without
 * shifting, duplicating, or overwriting any existing columns. Returns the
 * active canonical header list matching the sheet's actual column positions.
 */
function ensureHeaders_(sheet, tabName) {
  const schema = SCHEMAS[tabName] || [];
  if (!sheet || schema.length === 0) return schema;

  if (sheet.getLastRow() === 0) {
    ensureSheetColumns_(sheet, schema.length);
    sheet.getRange(1, 1, 1, schema.length).setValues([schema]);
    sheet.getRange(1, 1, 1, schema.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    applyPlainTextFormatToSheet_(sheet, tabName, schema);
    return schema.slice();
  }

  const lastCol = Math.max(sheet.getLastColumn(), 1);
  ensureSheetColumns_(sheet, Math.max(lastCol, schema.length));
  const rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const headers = rawHeaders.map(function (h) {
    return getCanonicalHeader_(h, tabName);
  });

  // For Settings/Setting tab preserve user's existing header positions and only add missing ones
  if (tabName === TABS.SETTINGS) {
    const colMap = getSettingsColumnMap_(sheet);
    const needed = [
      [colMap.incomeCategory, 'Income Category'],
      [colMap.expenseCategory, 'Expenses Category'],
      [colMap.course, 'Course List'],
      [colMap.courseDescription, 'Course Description'],
      [colMap.coursePrice, 'Course Price'],
      [colMap.courseColor, 'Course Color'],
      [colMap.deletePassword, 'Delete Password'],
    ];
    let maxCol = Math.max(lastCol, 7);
    needed.forEach(function (pair) {
      if (pair[0] > maxCol) maxCol = pair[0];
    });
    ensureSheetColumns_(sheet, maxCol);
    needed.forEach(function (pair) {
      const existing = String(sheet.getRange(1, pair[0]).getValue() || '').trim();
      if (!existing) {
        sheet.getRange(1, pair[0]).setValue(pair[1]).setFontWeight('bold');
      }
    });
    return sheet.getRange(1, 1, 1, maxCol).getValues()[0].map(function (h) {
      return getCanonicalHeader_(h, tabName);
    });
  }

  // Case-insensitive & whitespace-normalized set of existing headers
  const existingSet = {};
  headers.forEach(function (h, i) {
    const k = normalizeHeaderKey_(h);
    if (k) existingSet[k] = i;
  });

  let updated = false;
  schema.forEach(function (expected, idx) {
    const key = normalizeHeaderKey_(expected);
    if (existingSet[key] !== undefined) return;

    // If canonical position is blank, fill it; otherwise append cleanly to the right
    if (idx < headers.length && !headers[idx]) {
      headers[idx] = expected;
      sheet.getRange(1, idx + 1).setValue(expected).setFontWeight('bold');
      existingSet[key] = idx;
      updated = true;
    } else {
      headers.push(expected);
      ensureSheetColumns_(sheet, headers.length);
      sheet.getRange(1, headers.length).setValue(expected).setFontWeight('bold');
      existingSet[key] = headers.length - 1;
      updated = true;
    }
  });

  if (updated) {
    applyPlainTextFormatToSheet_(sheet, tabName, headers);
  }
  return headers;
}

function applyPlainTextFormatToSheet_(sheet, tabName, activeHeaders) {
  const headers = activeHeaders || SCHEMAS[tabName] || [];
  if (!sheet || headers.length === 0) return;
  const maxRows = Math.max(sheet.getMaxRows(), 2);
  headers.forEach(function (rawH, idx) {
    const h = getCanonicalHeader_(rawH, tabName);
    if (PLAIN_TEXT_FIELDS[h]) {
      sheet.getRange(2, idx + 1, maxRows - 1, 1).setNumberFormat('@');
    }
  });
}

function getSpreadsheet_() {
  if (!_execSpreadsheet) {
    _execSpreadsheet = SpreadsheetApp.openById(SHEET_ID);
  }
  return _execSpreadsheet;
}

function getSheetsMap_(ss) {
  if (_execSheetsMap) return _execSheetsMap;
  const map = {};
  const all = ss.getSheets();
  for (let i = 0; i < all.length; i++) {
    const nm = String(all[i].getName() || '').trim().toLowerCase();
    if (nm && !map[nm]) map[nm] = all[i];
  }
  _execSheetsMap = map;
  return map;
}

function resetExecSheetCache_() {
  _execSheetsMap = null;
}

function getTimezone_() {
  if (_execTimezone) return _execTimezone;
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get('ctl:tz');
    if (cached) {
      _execTimezone = cached;
      return cached;
    }
    const tz = getSpreadsheet_().getSpreadsheetTimeZone() || 'Asia/Dhaka';
    cache.put('ctl:tz', tz, 21600);
    _execTimezone = tz;
    return tz;
  } catch (err) {
    return 'Asia/Dhaka';
  }
}

function findSheet_(ss, exactName, aliases) {
  const map = getSheetsMap_(ss);
  const exactKey = String(exactName || '').trim().toLowerCase();
  if (map[exactKey]) return map[exactKey];
  if (aliases && aliases.length) {
    for (let i = 0; i < aliases.length; i++) {
      const k = String(aliases[i] || '').trim().toLowerCase();
      if (map[k]) return map[k];
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Fast Chunked CacheService Layer (instant invalidation via version counter)
// ---------------------------------------------------------------------------
function getDataVersion_() {
  try {
    const cache = CacheService.getScriptCache();
    let v = cache.get('ctl:data_ver');
    if (!v) {
      v = '1';
      cache.put('ctl:data_ver', v, 21600);
    }
    return v;
  } catch (err) {
    return '0';
  }
}

function bumpDataVersion_() {
  try {
    const cache = CacheService.getScriptCache();
    const next = String(new Date().getTime());
    cache.put('ctl:data_ver', next, 21600);
    return next;
  } catch (err) {
    return '0';
  }
}

function getChunkedCache_(baseKey) {
  try {
    const cache = CacheService.getScriptCache();
    const metaRaw = cache.get(baseKey + ':m');
    if (!metaRaw) return null;
    const count = Number(metaRaw);
    if (!count || count < 1 || count > CACHE_MAX_CHUNKS) return null;
    const keys = [];
    for (let i = 0; i < count; i++) {
      keys.push(baseKey + ':' + i);
    }
    const parts = cache.getAll(keys);
    let combined = '';
    for (let i = 0; i < count; i++) {
      const chunk = parts[baseKey + ':' + i];
      if (chunk === undefined || chunk === null) return null;
      combined += chunk;
    }
    return JSON.parse(combined);
  } catch (err) {
    return null;
  }
}

function putChunkedCache_(baseKey, obj, ttlSeconds) {
  try {
    const json = JSON.stringify(obj);
    const totalLen = json.length;
    const count = Math.ceil(totalLen / CACHE_CHUNK_SIZE);
    if (count < 1 || count > CACHE_MAX_CHUNKS) {
      return false; // payload too large for script cache; skip cleanly
    }
    const entries = {};
    for (let i = 0; i < count; i++) {
      entries[baseKey + ':' + i] = json.slice(
        i * CACHE_CHUNK_SIZE,
        (i + 1) * CACHE_CHUNK_SIZE
      );
    }
    entries[baseKey + ':m'] = String(count);
    CacheService.getScriptCache().putAll(entries, ttlSeconds || DATA_CACHE_TTL_SECONDS);
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * Fast ordered snapshot loader (`getOrder()`).
 * Reads all sheets once per cache window, caches them in ScriptCache in chunks,
 * and returns data in a clean deterministic order. Automatically invalidated
 * whenever any record/setting/message/quiz is added, updated, or deleted.
 */
function getOrder(forceRefresh) {
  const ver = forceRefresh ? bumpDataVersion_() : getDataVersion_();
  const cacheKey = 'ctl:order:v' + ver;
  if (!forceRefresh) {
    const cached = getChunkedCache_(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const snapshot = {
    ok: true,
    version: API_VERSION,
    cacheVersion: ver,
    timezone: tz,
    fetchedAt: new Date().toISOString(),
    settings: readSettings_(ss),
    income: readTabRows_(ss, TABS.INCOME, tz),
    expense: readTabRows_(ss, TABS.EXPENSE, tz),
    students: readTabRows_(ss, TABS.STUDENT, tz),
    invoices: readTabRows_(ss, TABS.INVOICE, tz),
    attendance: readTabRows_(ss, TABS.ATTENDANCE, tz),
    teachers: readTabRows_(ss, TABS.TEACHERS, tz),
    teacherPayroll: readTabRows_(ss, TABS.TEACHER_PAYROLL, tz),
    teacherAttendance: readTabRows_(ss, TABS.TEACHER_ATTENDANCE, tz),
    crmCustomers: readTabRows_(ss, TABS.CRM, tz),
    vendors: readTabRows_(ss, TABS.VENDORS, tz),
    vendorBills: readTabRows_(ss, TABS.VENDOR_BILLS, tz),
    govtreg: readTabRows_(ss, TABS.GOVTREG, tz),
    notices: readTabRows_(ss, TABS.NOTICES, tz),
    quizzes: readTabRows_(ss, TABS.QUIZZES, tz),
    quizResults: readTabRows_(ss, TABS.QUIZ_RESULTS, tz),
    classroomNotes: readTabRows_(ss, TABS.CLASSROOM_NOTES, tz),
    messages: readTabRows_(ss, TABS.MESSAGES, tz),
    tasks: readTabRows_(ss, TABS.TASKS, tz),
    groupMessages: readTabRows_(ss, TABS.GROUP_MESSAGES, tz),
    promoPosts: readTabRows_(ss, TABS.PROMO_POSTS, tz),
    groupChatEnabled: getGroupChatEnabled_(),
  };

  putChunkedCache_(cacheKey, snapshot, DATA_CACHE_TTL_SECONDS);
  return snapshot;
}

/**
 * Optional warm-up function. Set a 5-minute time-driven trigger on `warmCache`
 * in Apps Script so the app opens instantaneously even on the very first load!
 */
function warmCache() {
  const snap = getOrder(true);
  return {
    ok: true,
    warmedAt: snap.fetchedAt,
    students: snap.students.length,
    teachers: snap.teachers.length,
    income: snap.income.length,
    expense: snap.expense.length,
  };
}

/**
 * Creates any missing tabs and writes missing column headers without overwriting data.
 */
function setupSheets() {
  const ss = getSpreadsheet_();
  Object.keys(SCHEMAS).forEach(function (tabName) {
    let sheet = getSheetForTab_(ss, tabName);

    if (!sheet) {
      sheet = ss.insertSheet(tabName);
      resetExecSheetCache_();
    }
    const activeHeaders = ensureHeaders_(sheet, tabName);
    applyPlainTextFormatToSheet_(sheet, tabName, activeHeaders);
  });
  bumpDataVersion_();
  return {
    ok: true,
    message: 'All tabs (including Teachers schedule columns, Classroom Notes, Messages, Govtreg, Payroll, CRM, Vendors), Plain Text mobile columns, and Settings G2 Delete Password verified.',
  };
}

function hashAllLoginPasswords() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(TABS.LOGIN);
  if (!sheet || sheet.getLastRow() < 2) return;
  const range = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1);
  const values = range.getValues();
  const updated = values.map(function (row) {
    const raw = String(row[0] || '').trim();
    if (!raw || raw.indexOf('sha256:') === 0) return [raw];
    return ['sha256:' + sha256Hex_(raw)];
  });
  range.setValues(updated);
}

function sha256Hex_(input) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(input),
    Utilities.Charset.UTF_8
  );
  return digest
    .map(function (byte) {
      const v = byte < 0 ? byte + 256 : byte;
      return ('0' + v.toString(16)).slice(-2);
    })
    .join('');
}

function timingSafeEqual_(a, b) {
  const strA = String(a);
  const strB = String(b);
  if (strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

function verifyPassword_(storedValue, inputPassword) {
  const stored = String(storedValue || '').trim();
  const provided = String(inputPassword || '');
  if (!stored || !provided) return false;
  if (stored.indexOf('sha256:') === 0) {
    const expectedHash = stored.slice(7).trim().toLowerCase();
    return timingSafeEqual_(expectedHash, sha256Hex_(provided));
  }
  return timingSafeEqual_(stored, provided);
}

/**
 * Verifies the delete confirmation password stored in Settings/Setting tab Cell G2.
 * Never returns the stored password to the client.
 */
function verifyDeletePassword_(ss, inputPassword) {
  const sheet = getSheetForTab_(ss, TABS.SETTINGS);
  if (!sheet) {
    return {
      ok: false,
      code: 'SETTINGS_NOT_FOUND',
      error: 'Settings/Setting tab not found. Please add a "Setting" tab with "Delete Password" column.',
    };
  }
  const colMap = getSettingsColumnMap_(sheet);
  const stored = String(
    sheet.getRange(2, colMap.deletePassword).getValue() || ''
  ).trim();
  if (!stored) {
    return {
      ok: false,
      code: 'DELETE_PASSWORD_NOT_SET',
      error: 'Delete password is not configured in the "Delete Password" column (row 2) of your Setting tab.',
    };
  }
  if (!verifyPassword_(stored, inputPassword)) {
    return {
      ok: false,
      code: 'INVALID_DELETE_PASSWORD',
      error: 'Incorrect delete password. Please enter the password from the "Delete Password" column (row 2).',
    };
  }
  return { ok: true };
}

function normalizeRole_(rawRole) {
  const r = String(rawRole || '').trim().toLowerCase();
  if (r === 'student') return 'Student';
  if (r === 'teacher' || r === 'instructor') return 'Teacher';
  if (r === 'user' || r === 'viewer' || r === 'staff') return 'User';
  return 'Admin';
}

function normalizePhoneDigits_(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 11 && digits.indexOf('880') === 0) {
    digits = digits.slice(2);
  }
  return digits;
}

function createSession_(sessionPayload) {
  const token = Utilities.getUuid() + '-' + Utilities.getUuid();
  const cache = CacheService.getScriptCache();
  const payload =
    typeof sessionPayload === 'string'
      ? { username: sessionPayload, role: 'Admin' }
      : sessionPayload;
  cache.put('session:' + token, JSON.stringify(payload), SESSION_TTL_SECONDS);
  return token;
}

function validateSession_(token) {
  if (!token || typeof token !== 'string') return null;
  const cache = CacheService.getScriptCache();
  const raw = cache.get('session:' + token);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.username) {
      parsed.role = normalizeRole_(parsed.role);
      return parsed;
    }
  } catch (err) {
    // Legacy string session entry -> treat as Admin
  }
  return { username: String(raw), role: 'Admin' };
}

function destroySession_(token) {
  if (!token) return;
  CacheService.getScriptCache().remove('session:' + token);
}

function sanitizeForSheet_(val, isNumericField, isPlainTextField, alreadyTextFormatted) {
  if (val === null || val === undefined || val === '') return '';
  if (isPlainTextField) {
    const clean = String(val).replace(/\u00A0/g, ' ').trim().replace(/^'+/, '');
    if (!clean) return '';
    // When the target cell already has '@' Plain Text format and we write via setValues,
    // store pure text without a leading apostrophe so no literal quote appears.
    return alreadyTextFormatted ? clean : "'" + clean;
  }
  if (isNumericField) {
    const n = Number(val);
    return isNaN(n) ? '' : n;
  }
  const str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function formatCellValue_(val, header, tz) {
  if (val instanceof Date) {
    const lower = String(header || '').toLowerCase();
    if (lower === 'timestamp') {
      return Utilities.formatDate(val, tz, 'yyyy-MM-dd HH:mm:ss');
    }
    if (TIME_FIELDS[header]) {
      return Utilities.formatDate(val, tz, 'HH:mm');
    }
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  }
  if (val === null || val === undefined) return '';
  if (PLAIN_TEXT_FIELDS[header]) {
    return String(val).replace(/\u00A0/g, ' ').trim().replace(/^'+/, '');
  }
  return val;
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (params.action === 'ping') {
    return jsonResponse_({
      ok: true,
      service: 'Computer Training Land Google Sheets API',
      version: API_VERSION,
      sheetId: SHEET_ID,
      timestamp: new Date().toISOString(),
    });
  }
  if (params.action === 'getOrder') {
    const session = validateSession_(params.token);
    if (!session || session.role !== 'Admin') {
      return jsonResponse_({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'Valid Admin session token required.',
      });
    }
    return jsonResponse_(getOrder(params.refresh === '1'));
  }
  try {
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('Computer Training Land — Management System')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return jsonResponse_({
      ok: true,
      version: API_VERSION,
      message: 'Computer Training Land Web App API is live.',
    });
  }
}

function doPost(e) {
  let body;
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    body = JSON.parse(raw);
  } catch (err) {
    return jsonResponse_({ ok: false, error: 'Invalid JSON request body.' });
  }

  const action = String(body.action || '').trim();

  try {
    if (action === 'ping') {
      return jsonResponse_({
        ok: true,
        service: 'Computer Training Land Google Sheets API',
        version: API_VERSION,
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'getLandingConfig') {
      return jsonResponse_(handleGetLandingConfig_());
    }

    if (action === 'verifyCertificate') {
      return jsonResponse_(handleVerifyCertificate_(body.certNo, body.studentId));
    }

    if (action === 'login') {
      return jsonResponse_(handleLogin_(body.username, body.password));
    }

    if (action === 'studentLogin') {
      return jsonResponse_(handleStudentLogin_(body.studentName, body.mobileNumber));
    }

    if (action === 'teacherLogin') {
      return jsonResponse_(handleTeacherLogin_(body.teacherName, body.phone));
    }

    if (action === 'logout') {
      destroySession_(body.token);
      return jsonResponse_({ ok: true });
    }

    if (action === 'verifyDeletePassword') {
      const hasValidSession = !!validateSession_(body.token);
      const cache = CacheService.getScriptCache();
      const failKey = 'ctl:dpw_fail';
      if (!hasValidSession) {
        const fails = Number(cache.get(failKey) || '0');
        if (fails >= 10) {
          return jsonResponse_({
            ok: false,
            code: 'RATE_LIMITED',
            error: 'Too many incorrect password attempts. Please wait 5 minutes and try again.',
          });
        }
      }
      const res = verifyDeletePassword_(getSpreadsheet_(), body.deletePassword);
      if (!hasValidSession) {
        if (res.ok) {
          cache.remove(failKey);
        } else {
          cache.put(failKey, String(Number(cache.get(failKey) || '0') + 1), 300);
        }
      }
      return jsonResponse_(res);
    }

    const session = validateSession_(body.token);
    if (!session) {
      return jsonResponse_({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'Session expired or invalid. Please sign in again.',
      });
    }

    // Teacher portal actions
    if (action === 'getTeacherPortalData') {
      if (session.role !== 'Teacher' && session.role !== 'Admin') {
        return jsonResponse_({
          ok: false,
          code: 'FORBIDDEN',
          error: 'Teacher portal access requires a Teacher account.',
        });
      }
      return jsonResponse_(handleGetTeacherPortalData_(session));
    }
    if (action === 'getTeacherMessages') {
      if (session.role !== 'Teacher') {
        return jsonResponse_({
          ok: false,
          code: 'FORBIDDEN',
          error: 'Only teachers can load teacher chat messages.',
        });
      }
      return jsonResponse_(handleGetTeacherMessages_(session));
    }
    if (action === 'sendTeacherMessage') {
      if (session.role !== 'Teacher') {
        return jsonResponse_({
          ok: false,
          code: 'FORBIDDEN',
          error: 'Only teachers can send teacher chat messages.',
        });
      }
      return jsonResponse_(handleSendTeacherMessage_(session, body));
    }

    // Group chat actions (Student, Teacher, Admin — Admin controls on/off & student mute)
    if (action === 'getGroupMessages') {
      return jsonResponse_(handleGetGroupMessages_(session));
    }
    if (action === 'sendGroupMessage') {
      return jsonResponse_(handleSendGroupMessage_(session, body.message));
    }

    // Student portal actions
    if (action === 'getStudentPortalData') {
      return jsonResponse_(handleGetStudentPortalData_(session));
    }
    if (action === 'submitQuizAttempt') {
      return jsonResponse_(
        handleSubmitQuizAttempt_(session, body.quizId, body.answers)
      );
    }
    if (action === 'sendStudentMessage') {
      if (session.role !== 'Student') {
        return jsonResponse_({
          ok: false,
          code: 'FORBIDDEN',
          error: 'Only students can send messages from the Student Portal.',
        });
      }
      return jsonResponse_(handleSendStudentMessage_(session, body.message));
    }
    if (action === 'getStudentMessages') {
      if (session.role !== 'Student') {
        return jsonResponse_({
          ok: false,
          code: 'FORBIDDEN',
          error: 'Only students can load their portal chat thread.',
        });
      }
      return jsonResponse_(handleGetStudentMessages_(session));
    }

    // Block students & teachers from admin/staff APIs
    if (session.role === 'Student') {
      return jsonResponse_({
        ok: false,
        code: 'FORBIDDEN',
        error: 'Student accounts can only access the Student Portal.',
      });
    }
    if (session.role === 'Teacher') {
      return jsonResponse_({
        ok: false,
        code: 'FORBIDDEN',
        error: 'Teacher accounts can only access the Teacher Portal.',
      });
    }

    if (action === 'getAllData') {
      return jsonResponse_(handleGetAllData_(session, !!body.forceRefresh));
    }
    if (action === 'getOrder') {
      if (session.role !== 'Admin') {
        return jsonResponse_({
          ok: false,
          code: 'FORBIDDEN',
          error: 'Only Admin can call getOrder.',
        });
      }
      return jsonResponse_(getOrder(!!body.forceRefresh));
    }

    // Enforce Admin-only permissions for ALL write / delete / setup actions
    if (session.role !== 'Admin') {
      return jsonResponse_({
        ok: false,
        code: 'FORBIDDEN',
        error: 'Your account has limited User (view-only) rights. Contact Admin to edit or delete records.',
      });
    }

    switch (action) {
      case 'addRecord':
        return jsonResponse_(handleAddRecord_(body.sheetName, body.record));
      case 'addRecordsBatch':
        return jsonResponse_(handleAddRecordsBatch_(body.sheetName, body.records));
      case 'updateRecord':
        return jsonResponse_(
          handleUpdateRecord_(body.sheetName, body.rowIndex, body.record)
        );
      case 'deleteRecord':
        return jsonResponse_(
          handleDeleteRecord_(body.sheetName, body.rowIndex, body.deletePassword)
        );
      case 'verifyDeletePassword':
        return jsonResponse_(
          verifyDeletePassword_(getSpreadsheet_(), body.deletePassword)
        );
      case 'saveAttendance':
        return jsonResponse_(handleSaveAttendance_(body.records));
      case 'saveTeacherAttendance':
        return jsonResponse_(handleSaveTeacherAttendance_(body.records));
      case 'setStudentPortalControls':
        return jsonResponse_(handleSetStudentPortalControls_(body));
      case 'setTeacherPortalControls':
        return jsonResponse_(handleSetTeacherPortalControls_(body));
      case 'setStudentCertificateTaken':
        return jsonResponse_(handleSetStudentCertificateTaken_(body));
      case 'addSetting':
        return jsonResponse_(
          handleAddSetting_(
            body.column,
            body.value,
            body.description,
            body.price,
            body.color
          )
        );
      case 'updateSetting':
        return jsonResponse_(
          handleUpdateSetting_(
            body.column,
            body.rowIndex,
            body.value,
            body.description,
            body.price,
            body.color
          )
        );
      case 'updateCourseColor':
        return jsonResponse_(
          handleUpdateCourseColor_(body.courseName, body.rowIndex, body.color)
        );
      case 'deleteSetting':
        return jsonResponse_(
          handleDeleteSetting_(body.column, body.rowIndex, body.deletePassword)
        );
      case 'setupSheets':
        return jsonResponse_(setupSheets());
      case 'getCoursePrice':
        return jsonResponse_(handleGetCoursePrice_(body.courseName));
      case 'sendAdminMessage':
        return jsonResponse_(handleSendAdminMessage_(session, body));
      case 'setGroupChatSettings':
        return jsonResponse_(handleSetGroupChatSettings_(body));
      case 'saveLandingConfig':
        return jsonResponse_(handleSaveLandingConfig_(body.config));
      default:
        return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function findStudentForLogin_(ss, tz, studentName, mobileNumber) {
  const targetName = String(studentName || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const targetDigits = normalizePhoneDigits_(mobileNumber);
  if (!targetName || !targetDigits) return null;

  const students = readTabRows_(ss, TABS.STUDENT, tz);
  for (let i = 0; i < students.length; i++) {
    const st = students[i];
    const rowName = String(st['Student Name'] || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const rowMob = normalizePhoneDigits_(st['Mobile Number']);
    const rowOther = normalizePhoneDigits_(st['Other Contact']);
    if (
      rowName === targetName &&
      ((rowMob && rowMob === targetDigits) || (rowOther && rowOther === targetDigits))
    ) {
      return st;
    }
  }
  return null;
}

function handleStudentLogin_(studentName, mobileNumber) {
  const nameClean = String(studentName || '').replace(/\s+/g, ' ').trim();
  const mobileClean = String(mobileNumber || '').trim();
  if (!nameClean || !mobileClean) {
    return {
      ok: false,
      error: 'Please enter your Student Name and Mobile Number.',
    };
  }
  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const matched = findStudentForLogin_(ss, tz, nameClean, mobileClean);
  if (!matched) {
    return {
      ok: false,
      error: 'No matching student found. Enter your exact Student Name as username and registered Mobile Number as password.',
    };
  }
  if (isYesFlag_(matched['Portal Locked'])) {
    return {
      ok: false,
      code: 'PORTAL_LOCKED',
      error: 'Your student portal account has been locked by Computer Training Land. Please contact the office.',
    };
  }
  const expiryStr = normalizeIsoDateSafe_(matched['Access Expiry Date']);
  const todayStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  if (expiryStr && expiryStr < todayStr) {
    return {
      ok: false,
      code: 'PORTAL_EXPIRED',
      error: 'Your student portal access expired on ' + expiryStr + '. Please contact Computer Training Land.',
    };
  }
  const sessionObj = {
    username: String(matched['Student Name'] || nameClean),
    role: 'Student',
    studentRowIndex: matched.rowIndex,
    studentId: String(matched['Student ID'] || ''),
    studentName: String(matched['Student Name'] || ''),
    mobile: String(matched['Mobile Number'] || mobileClean),
  };
  const token = createSession_(sessionObj);
  return {
    ok: true,
    username: sessionObj.username,
    role: 'Student',
    studentId: sessionObj.studentId,
    studentRowIndex: sessionObj.studentRowIndex,
    token: token,
    expiresIn: SESSION_TTL_SECONDS,
  };
}

function findTeacherForLogin_(ss, tz, teacherName, phone) {
  const targetName = String(teacherName || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const targetDigits = normalizePhoneDigits_(phone);
  if (!targetName || !targetDigits) return null;

  const teachers = readTabRows_(ss, TABS.TEACHERS, tz);
  for (let i = 0; i < teachers.length; i++) {
    const t = teachers[i];
    const rowName = String(t['Teacher Name'] || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const rowId = String(t['Teacher ID'] || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const rowPhone = normalizePhoneDigits_(t.Phone);
    if ((rowName === targetName || (rowId && rowId === targetName)) && rowPhone && rowPhone === targetDigits) {
      return t;
    }
  }
  return null;
}

function handleTeacherLogin_(teacherName, phone) {
  const nameClean = String(teacherName || '').replace(/\s+/g, ' ').trim();
  const phoneClean = String(phone || '').trim();
  if (!nameClean || !phoneClean) {
    return {
      ok: false,
      error: 'Please enter your Teacher Name and registered Phone Number.',
    };
  }
  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const matched = findTeacherForLogin_(ss, tz, nameClean, phoneClean);
  if (!matched) {
    return {
      ok: false,
      error: 'No matching teacher found. Enter your exact Teacher Name as username and registered Phone Number as password.',
    };
  }
  if (isYesFlag_(matched['Portal Locked'])) {
    return {
      ok: false,
      code: 'PORTAL_LOCKED',
      error: 'Your teacher portal account has been locked by Computer Training Land Admin. Please contact the office.',
    };
  }
  const sessionObj = {
    username: String(matched['Teacher Name'] || nameClean),
    role: 'Teacher',
    teacherRowIndex: matched.rowIndex,
    teacherId: String(matched['Teacher ID'] || ''),
    teacherName: String(matched['Teacher Name'] || ''),
    phone: String(matched.Phone || phoneClean),
  };
  const token = createSession_(sessionObj);
  return {
    ok: true,
    username: sessionObj.username,
    role: 'Teacher',
    teacherId: sessionObj.teacherId,
    teacherRowIndex: sessionObj.teacherRowIndex,
    token: token,
    expiresIn: SESSION_TTL_SECONDS,
  };
}

function handleGetTeacherPortalData_(session) {
  const snap = getOrder(false);
  const tz = snap.timezone;
  const teachers = snap.teachers || [];

  let teacher = null;
  if (session.teacherRowIndex) {
    teacher = teachers.find(function (t) {
      return t.rowIndex === Number(session.teacherRowIndex);
    });
  }
  if (!teacher && session.teacherName) {
    const nmL = String(session.teacherName).trim().toLowerCase();
    const phD = normalizePhoneDigits_(session.phone);
    teacher = teachers.find(function (t) {
      return (
        String(t['Teacher Name'] || '').trim().toLowerCase() === nmL &&
        (!phD || normalizePhoneDigits_(t.Phone) === phD)
      );
    });
  }
  if (!teacher && session.role === 'Teacher' && session.username) {
    const uL = String(session.username).trim().toLowerCase();
    teacher = teachers.find(function (t) {
      return (
        String(t['Teacher Name'] || '').trim().toLowerCase() === uL ||
        String(t['Teacher ID'] || '').trim().toLowerCase() === uL
      );
    });
  }

  if (teacher && isYesFlag_(teacher['Portal Locked'])) {
    return {
      ok: false,
      code: 'PORTAL_LOCKED',
      error: 'Your teacher portal account has been locked by Computer Training Land Admin. Please contact the office.',
    };
  }

  const settings = snap.settings || {};
  const allStudents = snap.students || [];
  const assignedKey = teacher ? normalizeCourseKey_(teacher['Assigned Course'] || '') : '';

  const myStudents = assignedKey
    ? allStudents.filter(function (s) {
        const sk = normalizeCourseKey_(s['Course Category'] || '');
        return sk === assignedKey || sk.indexOf(assignedKey) !== -1 || assignedKey.indexOf(sk) !== -1;
      })
    : allStudents;

  const safeStudents = myStudents.map(function (s) {
    return {
      rowIndex: s.rowIndex,
      'Student ID': s['Student ID'] || '',
      'Student Name': s['Student Name'] || '',
      'Course Category': s['Course Category'] || '',
      'Mobile Number': s['Mobile Number'] || '',
      'Course Starting Date': s['Course Starting Date'] || '',
      'Course Ending Date': s['Course Ending Date'] || '',
      'Batch Start Time': s['Batch Start Time'] || '',
      'Batch End Time': s['Batch End Time'] || '',
      'Batch Days': s['Batch Days'] || '',
      'Student Status': s['Student Status'] || '',
    };
  });

  const allNotices = snap.notices || [];
  const teacherNotices = allNotices.filter(function (n) {
    const st = String(n.Status || 'Active').trim().toLowerCase();
    if (st !== 'active' && st !== '') return false;
    const aud = normalizeCourseKey_(n.Audience || 'All');
    return (
      !aud ||
      aud === 'all' ||
      aud === 'all students' ||
      aud === 'teachers' ||
      aud === 'all teachers' ||
      (assignedKey && aud === assignedKey)
    );
  });

  const allTeacherAttendance = snap.teacherAttendance || [];
  const tIdL = teacher ? String(teacher['Teacher ID'] || '').trim().toLowerCase() : '';
  const tNameL = teacher ? String(teacher['Teacher Name'] || '').trim().toLowerCase() : '';
  const myAttendance = teacher
    ? allTeacherAttendance.filter(function (rec) {
        const rId = String(rec['Teacher ID'] || '').trim().toLowerCase();
        const rName = String(rec['Teacher Name'] || '').trim().toLowerCase();
        return (tIdL && rId === tIdL) || (tNameL && rName === tNameL);
      })
    : [];

  const allMessages = snap.messages || [];
  const myMessages = filterMessagesForStudentList_(allMessages, myStudents);
  const groupEnabled = getGroupChatEnabled_();
  const groupMessages = filterGroupMessages_(snap.groupMessages || []);

  return {
    ok: true,
    timezone: tz,
    fetchedAt: snap.fetchedAt,
    teacher: teacher,
    teachers: teachers,
    students: safeStudents,
    attendance: myAttendance,
    notices: teacherNotices,
    courses: settings.courses || [],
    courseColors: settings.courseColors || {},
    messages: myMessages,
    groupChat: {
      enabled: groupEnabled,
      messages: groupMessages,
    },
  };
}

function handleLogin_(username, password) {
  const inputUser = String(username || '').trim();
  const inputPass = String(password || '');

  if (!inputUser || !inputPass) {
    return { ok: false, error: 'Username and password are required.' };
  }

  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const sheet = ss.getSheetByName(TABS.LOGIN);
  if (!sheet) {
    return {
      ok: false,
      error: 'Tab "Login" not found in Google Sheet. Run setupSheets() first.',
    };
  }

  ensureHeaders_(sheet, TABS.LOGIN);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) {
    return {
      ok: false,
      error: 'No user accounts found in the "Login" tab.',
    };
  }

  const headerRow = values[0].map(function (h) {
    return normalizeHeaderKey_(h);
  });
  const roleColIdx = headerRow.indexOf('role');

  for (let i = 1; i < values.length; i++) {
    const rowUser = String(values[i][0] || '').trim();
    const rowPass = values[i][1];
    const rawRole = roleColIdx >= 0 ? values[i][roleColIdx] : '';
    if (
      rowUser &&
      rowUser.toLowerCase() === inputUser.toLowerCase() &&
      verifyPassword_(rowPass, inputPass)
    ) {
      const role = normalizeRole_(rawRole);
      const sessionObj = { username: rowUser, role: role };
      if (role === 'Student') {
        const matchedStudent = findStudentForLogin_(ss, tz, rowUser, inputPass);
        if (matchedStudent) {
          sessionObj.studentRowIndex = matchedStudent.rowIndex;
          sessionObj.studentId = String(matchedStudent['Student ID'] || '');
          sessionObj.studentName = String(matchedStudent['Student Name'] || '');
          sessionObj.mobile = String(matchedStudent['Mobile Number'] || '');
        } else {
          // Try matching student by Student ID or Student Name even if login password differs
          const students = readTabRows_(ss, TABS.STUDENT, tz);
          const uLow = rowUser.toLowerCase();
          const byNameOrId = students.find(function (s) {
            return (
              String(s['Student Name'] || '').trim().toLowerCase() === uLow ||
              String(s['Student ID'] || '').trim().toLowerCase() === uLow
            );
          });
          if (byNameOrId) {
            sessionObj.studentRowIndex = byNameOrId.rowIndex;
            sessionObj.studentId = String(byNameOrId['Student ID'] || '');
            sessionObj.studentName = String(byNameOrId['Student Name'] || '');
            sessionObj.mobile = String(byNameOrId['Mobile Number'] || '');
          } else {
            return {
              ok: false,
              error: 'This Student account does not match any record in the "Student Info" tab. Use Student Name as Username.',
            };
          }
        }
      } else if (role === 'Teacher') {
        const matchedTeacher = findTeacherForLogin_(ss, tz, rowUser, inputPass);
        if (matchedTeacher) {
          sessionObj.teacherRowIndex = matchedTeacher.rowIndex;
          sessionObj.teacherId = String(matchedTeacher['Teacher ID'] || '');
          sessionObj.teacherName = String(matchedTeacher['Teacher Name'] || '');
          sessionObj.phone = String(matchedTeacher.Phone || '');
        } else {
          const teachers = readTabRows_(ss, TABS.TEACHERS, tz);
          const uLow = rowUser.toLowerCase();
          const byNameOrId = teachers.find(function (t) {
            return (
              String(t['Teacher Name'] || '').trim().toLowerCase() === uLow ||
              String(t['Teacher ID'] || '').trim().toLowerCase() === uLow
            );
          });
          if (byNameOrId) {
            sessionObj.teacherRowIndex = byNameOrId.rowIndex;
            sessionObj.teacherId = String(byNameOrId['Teacher ID'] || '');
            sessionObj.teacherName = String(byNameOrId['Teacher Name'] || '');
            sessionObj.phone = String(byNameOrId.Phone || '');
          }
        }
      }
      const token = createSession_(sessionObj);
      return {
        ok: true,
        username: rowUser,
        role: role,
        studentId: sessionObj.studentId || '',
        studentRowIndex: sessionObj.studentRowIndex || 0,
        teacherId: sessionObj.teacherId || '',
        teacherRowIndex: sessionObj.teacherRowIndex || 0,
        token: token,
        expiresIn: SESSION_TTL_SECONDS,
      };
    }
  }

  return { ok: false, error: 'Invalid username or password.' };
}

function normalizePlainTextCell_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    if (!isFinite(val)) return '';
    // Avoid scientific notation for large integer IDs/phone numbers
    return val.toFixed(0);
  }
  return String(val).replace(/\u00A0/g, ' ').trim().replace(/^'+/, '');
}

function readTabRows_(ss, tabName, tz, aliases) {
  const expectedHeaders = SCHEMAS[tabName] || [];
  const sheet = aliases
    ? findSheet_(ss, tabName, aliases)
    : getSheetForTab_(ss, tabName);
  if (!sheet) {
    return [];
  }
  // Single RPC read (no duplicate getDisplayValues call) -> 2x faster!
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) {
    return [];
  }
  const headers = values[0].map(function (h, idx) {
    const cleaned = getCanonicalHeader_(h, tabName);
    return cleaned || expectedHeaders[idx] || 'Column' + (idx + 1);
  });

  const numCols = headers.length;
  const rows = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    let hasAnyValue = false;
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      if (cell !== '' && cell !== null && cell !== undefined) {
        hasAnyValue = true;
        break;
      }
    }
    if (!hasAnyValue) continue;

    const obj = { rowIndex: r + 1 };
    for (let c = 0; c < numCols; c++) {
      const h = headers[c];
      const cell = row[c];
      if (TIME_FIELDS[h]) {
        obj[h] =
          cell instanceof Date
            ? Utilities.formatDate(cell, tz, 'HH:mm')
            : normalizePlainTextCell_(cell);
      } else if (PLAIN_TEXT_FIELDS[h]) {
        obj[h] = normalizePlainTextCell_(cell);
      } else {
        obj[h] = formatCellValue_(cell, h, tz);
      }
    }
    rows.push(obj);
  }
  return rows;
}

function normalizeCourseKey_(name) {
  return String(name || '')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function convertBengaliDigits_(str) {
  const bn = '০১২৩৪৫৬৭৮৯';
  return String(str).replace(/[০-৯]/g, function (ch) {
    return String(bn.indexOf(ch));
  });
}

function normalizePriceValue_(rawPrice) {
  if (rawPrice === '' || rawPrice === null || rawPrice === undefined) return '';
  if (typeof rawPrice === 'number') {
    return isNaN(rawPrice) ? '' : String(rawPrice);
  }
  const str = convertBengaliDigits_(String(rawPrice).replace(/\u00A0/g, ' ')).trim();
  if (!str) return '';
  const cleaned = str.replace(/[৳,\s]|BDT|Tk\.?/gi, '');
  if (!cleaned) return '';
  const num = Number(cleaned);
  return isNaN(num) ? str : String(num);
}

/**
 * Reads Settings tab Columns A–F in ONE single RPC call and checks if G2 (Delete Password)
 * is configured. Never returns the actual delete password string.
 */
function readSettings_(ss) {
  const sheet = getSheetForTab_(ss, TABS.SETTINGS);
  const result = {
    incomeCategories: [],
    expenseCategories: [],
    courses: [],
    coursePrices: {},
    courseColors: {},
    settingsTabFound: !!sheet,
    settingsTabName: sheet ? sheet.getName() : '',
    hasPriceColumn: true,
    hasDeletePassword: false,
    deletePasswordSupported: true,
  };
  if (!sheet) return result;

  const allValues = sheet.getDataRange().getValues();
  if (allValues.length === 0) return result;

  const colMap = {
    incomeCategory: 1,
    expenseCategory: 2,
    course: 3,
    courseDescription: 4,
    coursePrice: 5,
    courseColor: 6,
    deletePassword: 7,
  };
  const row1 = allValues[0] || [];
  row1.forEach(function (cell, idx) {
    const k = normalizeHeaderKey_(cell);
    if (!k) return;
    const col1 = idx + 1;
    if (k === 'income category' || k === 'income categories') {
      colMap.incomeCategory = col1;
    } else if (
      k === 'expenses category' ||
      k === 'expense category' ||
      k === 'expenses categories'
    ) {
      colMap.expenseCategory = col1;
    } else if (k === 'course list' || k === 'course name' || k === 'courses') {
      colMap.course = col1;
    } else if (k === 'course description' || k === 'description') {
      colMap.courseDescription = col1;
    } else if (k === 'course price' || k === 'price' || k === 'course fee') {
      colMap.coursePrice = col1;
    } else if (k === 'course color' || k === 'course colour' || k === 'color') {
      colMap.courseColor = col1;
    } else if (k === 'delete password' || k === 'delete pass' || k === 'password') {
      colMap.deletePassword = col1;
    }
  });

  if (allValues.length < 2) return result;

  const g2Val = String((allValues[1] && allValues[1][colMap.deletePassword - 1]) || '').trim();
  result.hasDeletePassword = !!g2Val;

  const incI = colMap.incomeCategory - 1;
  const expI = colMap.expenseCategory - 1;
  const crsI = colMap.course - 1;
  const dscI = colMap.courseDescription - 1;
  const prcI = colMap.coursePrice - 1;
  const clrI = colMap.courseColor - 1;

  for (let r = 1; r < allValues.length; r++) {
    const rowIndex = r + 1;
    const row = allValues[r] || [];
    const inc = String(row[incI] !== undefined && row[incI] !== null ? row[incI] : '').trim();
    const exp = String(row[expI] !== undefined && row[expI] !== null ? row[expI] : '').trim();
    const course = String(row[crsI] !== undefined && row[crsI] !== null ? row[crsI] : '')
      .replace(/\u00A0/g, ' ')
      .trim();
    const desc = String(row[dscI] !== undefined && row[dscI] !== null ? row[dscI] : '').trim();
    const priceStr = normalizePriceValue_(row[prcI]);
    const colorStr = String(row[clrI] !== undefined && row[clrI] !== null ? row[clrI] : '').trim();

    if (inc) result.incomeCategories.push({ rowIndex: rowIndex, value: inc });
    if (exp) result.expenseCategories.push({ rowIndex: rowIndex, value: exp });
    if (course) {
      result.courses.push({
        rowIndex: rowIndex,
        name: course,
        description: desc,
        price: priceStr,
        color: colorStr,
      });
      const key = normalizeCourseKey_(course);
      result.coursePrices[key] = priceStr;
      if (colorStr) result.courseColors[key] = colorStr;
    }
  }
  return result;
}

function handleGetCoursePrice_(courseName) {
  const ss = getSpreadsheet_();
  const key = normalizeCourseKey_(courseName);
  if (!key) return { ok: true, courseName: '', price: '' };
  const settings = readSettings_(ss);
  const price = settings.coursePrices[key] !== undefined ? settings.coursePrices[key] : '';
  return { ok: true, courseName: String(courseName || '').trim(), price: price };
}

function applyInvoiceCoursePrice_(ss, record, settingsCache) {
  if (!record || typeof record !== 'object') return record;
  const courseName = record['Course Name'];
  if (!courseName) return record;

  const existingPrice = record['Course Price'];
  const isPriceBlank =
    existingPrice === '' || existingPrice === null || existingPrice === undefined;
  if (!isPriceBlank) return record;

  const settings = settingsCache || readSettings_(ss);
  const matched = settings.coursePrices[normalizeCourseKey_(courseName)];
  if (matched === undefined || matched === '') return record;

  const copy = Object.assign({}, record);
  copy['Course Price'] = matched;
  const isAmountBlank =
    copy.Amount === '' || copy.Amount === null || copy.Amount === undefined;
  if (isAmountBlank) {
    const pNum = Number(matched);
    const qty = Math.max(1, Number(copy.Quantity) || 1);
    const disc = Number(copy.Discount) || 0;
    if (!isNaN(pNum)) {
      copy.Amount = Math.max(0, pNum * qty - disc);
    }
  }
  return copy;
}

function extractInvoiceRefFromNote_(noteStr) {
  const m = String(noteStr || '').match(/\[Ref:\s*([^\]]+)\]/i);
  return m ? m[1].trim() : '';
}

function handleGetStudentPortalData_(session) {
  const snap = getOrder(false);
  const tz = snap.timezone;
  const students = snap.students || [];

  let student = null;
  if (session.studentRowIndex) {
    student = students.find(function (s) {
      return s.rowIndex === Number(session.studentRowIndex);
    });
  }
  if (!student && session.studentName) {
    const nmL = String(session.studentName).trim().toLowerCase();
    const mbD = normalizePhoneDigits_(session.mobile);
    student = students.find(function (s) {
      return (
        String(s['Student Name'] || '').trim().toLowerCase() === nmL &&
        (!mbD || normalizePhoneDigits_(s['Mobile Number']) === mbD)
      );
    });
  }
  if (!student) {
    return {
      ok: false,
      code: 'STUDENT_NOT_FOUND',
      error: 'Your student profile could not be found. Please sign in again.',
    };
  }
  if (isYesFlag_(student['Portal Locked'])) {
    return {
      ok: false,
      code: 'PORTAL_LOCKED',
      error: 'Your student portal account has been locked by Computer Training Land. Please contact the office.',
    };
  }
  const expiryStr = normalizeIsoDateSafe_(student['Access Expiry Date']);
  const todayStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  if (expiryStr && expiryStr < todayStr) {
    return {
      ok: false,
      code: 'PORTAL_EXPIRED',
      error: 'Your student portal access expired on ' + expiryStr + '. Please contact Computer Training Land.',
    };
  }

  const nameL = String(student['Student Name'] || '').trim().toLowerCase();
  const idL = String(student['Student ID'] || '').trim().toLowerCase();
  const mobDigits = normalizePhoneDigits_(student['Mobile Number']);
  const courseName = String(student['Course Category'] || '').trim();
  const courseKey = normalizeCourseKey_(courseName);

  // Filter student's own invoices
  const allInvoices = snap.invoices || [];
  const myInvoices = allInvoices.filter(function (inv) {
    const noteStr = String(inv.Note || '');
    const noteLow = noteStr.toLowerCase();
    if (idL && noteLow.indexOf(idL) !== -1) return true;
    if (nameL && noteLow.indexOf(nameL) !== -1) return true;
    if (mobDigits && normalizePhoneDigits_(noteStr).indexOf(mobDigits) !== -1) return true;
    return false;
  });
  const myRefs = {};
  myInvoices.forEach(function (inv) {
    const ref = extractInvoiceRefFromNote_(inv.Note);
    if (ref) myRefs[ref.toLowerCase()] = true;
  });

  // Filter student's own fee payments
  const allIncome = snap.income || [];
  const myPayments = allIncome.filter(function (inc) {
    const typeLow = String(inc.Type || '').toLowerCase();
    if (typeLow.indexOf('fee') === -1 && typeLow.indexOf('receive payment') === -1) {
      return false;
    }
    const ref = extractInvoiceRefFromNote_(inc.Note);
    if (ref && myRefs[ref.toLowerCase()]) return true;
    if (nameL && String(inc['Received From'] || '').trim().toLowerCase() === nameL) return true;
    if (mobDigits && normalizePhoneDigits_(inc['Recipient No']) === mobDigits) return true;
    if (idL && String(inc.Note || '').toLowerCase().indexOf(idL) !== -1) return true;
    return false;
  });

  const totalBilled = myInvoices.reduce(function (s, r) {
    return s + (Number(r.Amount) || 0);
  }, 0);
  const totalPaid = myPayments.reduce(function (s, r) {
    return s + (Number(r.Amount) || 0);
  }, 0);
  const totalDue = Math.max(0, totalBilled - totalPaid);
  const isPaidInFull = totalPaid > 0 && totalDue <= 0;

  // Filter student's own attendance
  const allAttendance = snap.attendance || [];
  const myAttendance = allAttendance.filter(function (att) {
    const aId = String(att['Student ID'] || '').trim().toLowerCase();
    const aName = String(att['Student Name'] || '').trim().toLowerCase();
    return (idL && aId === idL) || (nameL && aName === nameL);
  });

  // Course info from Settings
  const settings = snap.settings || { courses: [] };
  const courseInfo =
    (settings.courses || []).find(function (c) {
      return normalizeCourseKey_(c.name) === courseKey;
    }) || null;

  // Active notices matching All Students or this student's course
  const allNotices = snap.notices || [];
  const myNotices = allNotices.filter(function (n) {
    const st = String(n.Status || 'Active').trim().toLowerCase();
    if (st !== 'active' && st !== '') return false;
    const aud = normalizeCourseKey_(n.Audience || 'All Students');
    return !aud || aud === 'all students' || aud === 'all' || aud === courseKey;
  });

  // Active quizzes matching All Courses or this student's course (strip correctIndex!)
  const allQuizzes = snap.quizzes || [];
  const myQuizzes = allQuizzes
    .filter(function (q) {
      const st = String(q.Status || 'Active').trim().toLowerCase();
      if (st !== 'active' && st !== '') return false;
      const qCourse = normalizeCourseKey_(q.Course || 'All Courses');
      return !qCourse || qCourse === 'all courses' || qCourse === 'all' || qCourse === courseKey;
    })
    .map(function (q) {
      let safeQuestions = [];
      try {
        const parsed = JSON.parse(String(q['Questions JSON'] || '[]'));
        if (Array.isArray(parsed)) {
          safeQuestions = parsed.map(function (item, idx) {
            const qType = String(item.type || 'mcq').trim().toLowerCase() === 'short' ? 'short' : 'mcq';
            return {
              id: String(item.id || idx + 1),
              type: qType,
              question: String(item.question || ''),
              options: qType === 'short' ? [] : (Array.isArray(item.options) ? item.options.map(String) : []),
            };
          });
        }
      } catch (err) {
        safeQuestions = [];
      }
      return {
        rowIndex: q.rowIndex,
        quizId: String(q['Quiz ID'] || ''),
        title: String(q.Title || ''),
        course: String(q.Course || 'All Courses'),
        durationMin: Number(q['Duration Min']) || 15,
        passScore: Number(q['Pass Score']) || 50,
        questionCount: safeQuestions.length,
        questions: safeQuestions,
      };
    });

  // Student's own quiz results
  const allResults = snap.quizResults || [];
  const myQuizResults = allResults.filter(function (res) {
    const rId = String(res['Student ID'] || '').trim().toLowerCase();
    const rName = String(res['Student Name'] || '').trim().toLowerCase();
    const rMob = normalizePhoneDigits_(res['Mobile Number']);
    return (
      (idL && rId === idL) ||
      (nameL && rName === nameL && (!mobDigits || rMob === mobDigits))
    );
  });

  // Active Classroom Notes matching All Courses or this student's course
  const allNotes = snap.classroomNotes || [];
  const myNotes = allNotes.filter(function (n) {
    const st = String(n.Status || 'Active').trim().toLowerCase();
    if (st !== 'active' && st !== '') return false;
    const nCourse = normalizeCourseKey_(n.Course || 'All Courses');
    return !nCourse || nCourse === 'all courses' || nCourse === 'all' || nCourse === courseKey;
  });

  // Student's own direct chat messages with Computer Training Land
  const allMessages = snap.messages || [];
  const myMessages = filterMessagesForStudent_(allMessages, student);

  // Direct Admin Lock/Unlock controls (OTP removed)
  const certLocked = !isNoFlag_(student['Certificate Locked']);
  const receiptLocked = isYesFlag_(student['Receipt Locked']);
  const downloadDisabled = isYesFlag_(student['Download Disabled']);
  const govtInfoLocked = isYesFlag_(student['Govt Info Locked']);
  const studentTypeUpper = String(student.Type || '').trim().toUpperCase();
  const isGovtStudent = studentTypeUpper === 'GOVT';

  // Match Govt MS Office registration & result ONLY for GOVT students when not locked by Admin
  let govtRegRecord = null;
  if (isGovtStudent && !govtInfoLocked) {
    const allGovt = snap.govtreg || [];
    const nmL = String(student['Student Name'] || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const mobDigits = normalizePhoneDigits_(student['Mobile Number']);
    const nidDigits = normalizePhoneDigits_(student.NID);
    const idL = String(student['Student ID'] || '').trim().toLowerCase();
    govtRegRecord = allGovt.find(function (g) {
      const gName = String(g['Student Name'] || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const gMob = normalizePhoneDigits_(g['Mobile Number']);
      const gNid = normalizePhoneDigits_(g['NID / Birth Reg']);
      const gRoll = String(g['Roll No'] || '').trim().toLowerCase();
      const gReg = String(g['Registration No'] || '').trim().toLowerCase();
      if (idL && (gRoll === idL || gReg === idL)) return true;
      if (nidDigits && gNid && nidDigits === gNid) return true;
      if (nmL && gName && nmL === gName && (!mobDigits || !gMob || mobDigits === gMob)) return true;
      return false;
    }) || null;
  }

  // Strip certificate metadata if locked by Admin
  const safeStudent = Object.assign({}, student);
  if (certLocked) {
    safeStudent['Certificate No'] = '';
    safeStudent['Certificate Issue Date'] = '';
    safeStudent['Certificate Grade'] = '';
    safeStudent['Certificate Courses JSON'] = '';
  }

  const groupChatEnabled = getGroupChatEnabled_();
  const groupChatLocked = isYesFlag_(student['Group Chat Locked']);
  const groupMessages = filterGroupMessages_(snap.groupMessages || []);
  const promoPosts = filterActivePromosForStudent_(snap.promoPosts || [], student, tz);

  return {
    ok: true,
    timezone: tz,
    fetchedAt: snap.fetchedAt,
    student: safeStudent,
    courseInfo: courseInfo,
    invoices: myInvoices,
    payments: myPayments,
    billingSummary: {
      totalBilled: totalBilled,
      totalPaid: totalPaid,
      totalDue: totalDue,
      isPaidInFull: isPaidInFull,
    },
    attendance: myAttendance,
    notices: myNotices,
    quizzes: myQuizzes,
    quizResults: myQuizResults,
    notes: myNotes,
    messages: myMessages,
    promoPosts: promoPosts,
    groupChat: {
      enabled: groupChatEnabled,
      locked: groupChatLocked,
      messages: groupMessages,
    },
    govtRegRecord: govtRegRecord,
    certificateAccess: {
      locked: certLocked,
    },
    portalAccess: {
      certificateLocked: certLocked,
      receiptLocked: receiptLocked,
      downloadDisabled: downloadDisabled,
      govtInfoLocked: govtInfoLocked,
      groupChatLocked: groupChatLocked,
      accessExpiryDate: expiryStr || '',
      isGovtStudent: isGovtStudent,
    },
  };
}

function filterMessagesForStudent_(allMessages, student) {
  const rowNum = Number(student.rowIndex) || 0;
  const idL = String(student['Student ID'] || '').trim().toLowerCase();
  const nameL = String(student['Student Name'] || '').trim().toLowerCase();
  const mobDigits = normalizePhoneDigits_(student['Mobile Number']);
  return allMessages.filter(function (m) {
    const mRow = Number(m['Student Row']) || 0;
    const mId = String(m['Student ID'] || '').trim().toLowerCase();
    const mName = String(m['Student Name'] || '').trim().toLowerCase();
    const mMob = normalizePhoneDigits_(m['Mobile Number']);
    if (rowNum && mRow && rowNum === mRow) return true;
    if (idL && mId && idL === mId) return true;
    if (nameL && mName && nameL === mName && (!mobDigits || !mMob || mobDigits === mMob)) {
      return true;
    }
    return false;
  });
}

function handleGetStudentMessages_(session) {
  const snap = getOrder(false);
  const students = snap.students || [];
  let student = null;
  if (session.studentRowIndex) {
    student = students.find(function (s) {
      return s.rowIndex === Number(session.studentRowIndex);
    });
  }
  if (!student && session.studentName) {
    const nmL = String(session.studentName).trim().toLowerCase();
    student = students.find(function (s) {
      return String(s['Student Name'] || '').trim().toLowerCase() === nmL;
    });
  }
  if (!student) {
    return { ok: true, messages: [] };
  }
  const allMessages = snap.messages || [];
  return { ok: true, messages: filterMessagesForStudent_(allMessages, student) };
}

function appendChatMessageRow_(ss, tz, recordObj) {
  const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = ensureSheet_(ss, TABS.MESSAGES);
    const headers = ensureHeaders_(sheet, TABS.MESSAGES);
    const rowValues = buildRowArrayForHeaders_(headers, recordObj, nowStr, tz, null);
    const newRowIndex = Math.max(sheet.getLastRow() + 1, 2);
    ensureSheetColumns_(sheet, headers.length);
    headers.forEach(function (header, idx) {
      if (PLAIN_TEXT_FIELDS[header]) {
        sheet.getRange(newRowIndex, idx + 1).setNumberFormat('@');
      }
    });
    sheet.getRange(newRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
    bumpDataVersion_();
    return Object.assign({ rowIndex: newRowIndex }, recordObj);
  } finally {
    lock.releaseLock();
  }
}

function handleSendStudentMessage_(session, rawMessage) {
  const text = String(rawMessage || '').trim();
  if (!text) {
    return { ok: false, error: 'Message text cannot be empty.' };
  }
  if (text.length > 2000) {
    return { ok: false, error: 'Message is too long (max 2000 characters).' };
  }
  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
  const msgId = 'MSG-' + new Date().getTime().toString(36).toUpperCase();
  const saved = appendChatMessageRow_(ss, tz, {
    Timestamp: nowStr,
    'Message ID': msgId,
    'Student Row': Number(session.studentRowIndex) || '',
    'Student ID': String(session.studentId || ''),
    'Student Name': String(session.studentName || session.username || ''),
    'Mobile Number': String(session.mobile || ''),
    'Sender Role': 'Student',
    'Sender Name': String(session.studentName || session.username || 'Student'),
    Message: text,
    'Read Status': 'Unread',
  });
  return { ok: true, message: saved };
}

function handleSendAdminMessage_(session, body) {
  const text = String(body.message || '').trim();
  if (!text) {
    return { ok: false, error: 'Reply text cannot be empty.' };
  }
  if (text.length > 2000) {
    return { ok: false, error: 'Message is too long (max 2000 characters).' };
  }
  const studentName = String(body.studentName || '').trim();
  if (!studentName && !body.studentId && !body.studentRow) {
    return { ok: false, error: 'Please select a student conversation first.' };
  }
  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
  const msgId = 'MSG-' + new Date().getTime().toString(36).toUpperCase();
  const saved = appendChatMessageRow_(ss, tz, {
    Timestamp: nowStr,
    'Message ID': msgId,
    'Student Row': body.studentRow ? Number(body.studentRow) : '',
    'Student ID': String(body.studentId || ''),
    'Student Name': studentName,
    'Mobile Number': String(body.mobileNumber || ''),
    'Sender Role': 'Admin',
    'Sender Name': String(session.username || 'Computer Training Land'),
    Message: text,
    'Read Status': 'Read',
  });
  return { ok: true, message: saved };
}

function getGroupChatEnabled_() {
  try {
    const val = PropertiesService.getScriptProperties().getProperty('CTL_GROUP_CHAT_ENABLED');
    return isYesFlag_(val);
  } catch (err) {
    return false;
  }
}

function handleSetGroupChatSettings_(body) {
  const enabled = !!body.enabled;
  PropertiesService.getScriptProperties().setProperty(
    'CTL_GROUP_CHAT_ENABLED',
    enabled ? 'Yes' : 'No'
  );
  bumpDataVersion_();
  return { ok: true, enabled: enabled };
}

function isSafeHttpUrlGs_(url) {
  const s = String(url || '').trim();
  return /^https?:\/\//i.test(s);
}

function isSafeImageUrlGs_(url) {
  const s = String(url || '').trim();
  return /^https?:\/\//i.test(s) || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s);
}

function filterGroupMessages_(all) {
  const list = (all || []).filter(function (m) {
    const st = String(m.Status || 'Active').trim().toLowerCase();
    return st !== 'deleted' && st !== 'hidden' && String(m.Message || '').trim() !== '';
  });
  return list.slice(-150);
}

function filterActivePromosForStudent_(allPromos, student, tz) {
  const todayStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const studentType = String(student.Type || '').trim().toUpperCase();
  const isGovt = studentType === 'GOVT' || studentType === 'GOVERNMENT';
  const courseKey = normalizeCourseKey_(student['Course Category'] || '');

  return (allPromos || [])
    .filter(function (p) {
      const st = String(p.Status || 'Active').trim().toLowerCase();
      if (st !== 'active') return false;
      const start = normalizeIsoDateSafe_(p['Start Date']);
      const end = normalizeIsoDateSafe_(p['End Date']);
      if (start && todayStr < start) return false;
      if (end && todayStr > end) return false;
      if (!isSafeImageUrlGs_(p['Image URL'])) return false;
      const audRaw = String(p.Audience || 'All Students').trim();
      const audKey = normalizeCourseKey_(audRaw);
      if (!audKey || audKey === 'all' || audKey === 'all students') return true;
      if (audKey === 'govt' || audKey === 'govt students') return isGovt;
      if (audKey === 'non govt' || audKey === 'non-govt' || audKey === 'nongovt' || audKey === 'non-govt students') return !isGovt;
      return courseKey && (courseKey === audKey || courseKey.indexOf(audKey) !== -1 || audKey.indexOf(courseKey) !== -1);
    })
    .map(function (p) {
      const copy = Object.assign({}, p);
      if (!isSafeHttpUrlGs_(copy['Link URL'])) {
        copy['Link URL'] = '';
      }
      return copy;
    })
    .sort(function (a, b) {
      const score = function (x) {
        const pr = String(x.Priority || 'Normal').toLowerCase();
        return pr === 'featured' || pr === 'urgent' ? 3 : pr === 'high' || pr === 'important' ? 2 : 1;
      };
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return String(b.Timestamp || '').localeCompare(String(a.Timestamp || ''));
    });
}

function findTeacherForSession_(snap, session) {
  const teachers = snap.teachers || [];
  let teacher = null;
  if (session.teacherRowIndex) {
    teacher = teachers.find(function (t) {
      return t.rowIndex === Number(session.teacherRowIndex);
    });
  }
  if (!teacher && session.teacherName) {
    const nmL = String(session.teacherName).trim().toLowerCase();
    const phD = normalizePhoneDigits_(session.phone);
    teacher = teachers.find(function (t) {
      return (
        String(t['Teacher Name'] || '').trim().toLowerCase() === nmL &&
        (!phD || normalizePhoneDigits_(t.Phone) === phD)
      );
    });
  }
  if (!teacher && session.role === 'Teacher' && session.username) {
    const uL = String(session.username).trim().toLowerCase();
    teacher = teachers.find(function (t) {
      return (
        String(t['Teacher Name'] || '').trim().toLowerCase() === uL ||
        String(t['Teacher ID'] || '').trim().toLowerCase() === uL
      );
    });
  }
  return teacher;
}

function getTeacherAuthorizedStudents_(snap, teacher) {
  const allStudents = snap.students || [];
  const assignedKey = teacher ? normalizeCourseKey_(teacher['Assigned Course'] || '') : '';
  if (!assignedKey) return allStudents;
  return allStudents.filter(function (s) {
    const sk = normalizeCourseKey_(s['Course Category'] || '');
    return sk === assignedKey || sk.indexOf(assignedKey) !== -1 || assignedKey.indexOf(sk) !== -1;
  });
}

function filterMessagesForStudentList_(allMessages, studentList) {
  const rowSet = {};
  const idSet = {};
  const nameSet = {};
  (studentList || []).forEach(function (st) {
    if (st.rowIndex) rowSet[String(st.rowIndex)] = true;
    const idL = String(st['Student ID'] || '').trim().toLowerCase();
    if (idL) idSet[idL] = true;
    const nmL = String(st['Student Name'] || '').trim().toLowerCase();
    if (nmL) nameSet[nmL] = true;
  });
  return (allMessages || []).filter(function (m) {
    const mRow = String(m['Student Row'] || '').trim();
    const mId = String(m['Student ID'] || '').trim().toLowerCase();
    const mName = String(m['Student Name'] || '').trim().toLowerCase();
    if (mRow && rowSet[mRow]) return true;
    if (mId && idSet[mId]) return true;
    if (mName && nameSet[mName]) return true;
    return false;
  });
}

function handleGetTeacherMessages_(session) {
  const snap = getOrder(false);
  const teacher = findTeacherForSession_(snap, session);
  if (teacher && isYesFlag_(teacher['Portal Locked'])) {
    return { ok: false, code: 'PORTAL_LOCKED', error: 'Your teacher portal account has been locked by Admin.' };
  }
  const myStudents = getTeacherAuthorizedStudents_(snap, teacher);
  const myMessages = filterMessagesForStudentList_(snap.messages || [], myStudents);
  return { ok: true, messages: myMessages };
}

function handleSendTeacherMessage_(session, body) {
  const text = String(body.message || '').trim();
  if (!text) return { ok: false, error: 'Message text cannot be empty.' };
  if (text.length > 2000) return { ok: false, error: 'Message is too long (max 2000 characters).' };

  const snap = getOrder(false);
  const teacher = findTeacherForSession_(snap, session);
  if (!teacher) {
    return { ok: false, error: 'Teacher profile not linked. Contact Admin.' };
  }
  if (isYesFlag_(teacher['Portal Locked'])) {
    return { ok: false, code: 'PORTAL_LOCKED', error: 'Your teacher portal account has been locked by Admin.' };
  }
  const myStudents = getTeacherAuthorizedStudents_(snap, teacher);
  const targetRow = Number(body.studentRow) || 0;
  const targetId = String(body.studentId || '').trim().toLowerCase();
  const targetName = String(body.studentName || '').trim().toLowerCase();

  const student = myStudents.find(function (s) {
    if (targetRow && s.rowIndex === targetRow) return true;
    if (targetId && String(s['Student ID'] || '').trim().toLowerCase() === targetId) return true;
    if (targetName && String(s['Student Name'] || '').trim().toLowerCase() === targetName) return true;
    return false;
  });
  if (!student) {
    return { ok: false, code: 'FORBIDDEN', error: 'You can only message students assigned to your course.' };
  }

  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
  const msgId = 'MSG-' + new Date().getTime().toString(36).toUpperCase();
  const saved = appendChatMessageRow_(ss, tz, {
    Timestamp: nowStr,
    'Message ID': msgId,
    'Student Row': Number(student.rowIndex) || '',
    'Student ID': String(student['Student ID'] || ''),
    'Student Name': String(student['Student Name'] || ''),
    'Mobile Number': String(student['Mobile Number'] || ''),
    'Sender Role': 'Teacher',
    'Sender Name': String(teacher['Teacher Name'] || session.username || 'Teacher'),
    Message: text,
    'Read Status': 'Read',
  });
  return { ok: true, message: saved };
}

function appendGroupMessageRow_(ss, tz, recordObj) {
  const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = ensureSheet_(ss, TABS.GROUP_MESSAGES);
    const headers = ensureHeaders_(sheet, TABS.GROUP_MESSAGES);
    const rowValues = buildRowArrayForHeaders_(headers, recordObj, nowStr, tz, null);
    const newRowIndex = Math.max(sheet.getLastRow() + 1, 2);
    ensureSheetColumns_(sheet, headers.length);
    headers.forEach(function (header, idx) {
      if (PLAIN_TEXT_FIELDS[header]) {
        sheet.getRange(newRowIndex, idx + 1).setNumberFormat('@');
      }
    });
    sheet.getRange(newRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
    bumpDataVersion_();
    return Object.assign({ rowIndex: newRowIndex }, recordObj);
  } finally {
    lock.releaseLock();
  }
}

function handleGetGroupMessages_(session) {
  const snap = getOrder(false);
  const enabled = getGroupChatEnabled_();
  let studentLocked = false;
  if (session.role === 'Student') {
    const student = (snap.students || []).find(function (s) {
      return s.rowIndex === Number(session.studentRowIndex);
    });
    if (student && isYesFlag_(student['Portal Locked'])) {
      return { ok: false, code: 'PORTAL_LOCKED', error: 'Your student portal account has been locked by Admin.' };
    }
    studentLocked = Boolean(student && isYesFlag_(student['Group Chat Locked']));
  } else if (session.role === 'Teacher') {
    const teacher = findTeacherForSession_(snap, session);
    if (teacher && isYesFlag_(teacher['Portal Locked'])) {
      return { ok: false, code: 'PORTAL_LOCKED', error: 'Your teacher portal account has been locked by Admin.' };
    }
  }
  return {
    ok: true,
    enabled: enabled,
    locked: studentLocked,
    messages: filterGroupMessages_(snap.groupMessages || []),
  };
}

function handleSendGroupMessage_(session, rawMessage) {
  const text = String(rawMessage || '').trim();
  if (!text) return { ok: false, error: 'Message text cannot be empty.' };
  if (text.length > 1500) return { ok: false, error: 'Message is too long (max 1500 characters).' };

  const snap = getOrder(false);
  const enabled = getGroupChatEnabled_();

  let senderRole = session.role;
  let senderId = '';
  let senderName = String(session.username || '');
  let course = '';

  if (session.role === 'Student') {
    const student = (snap.students || []).find(function (s) {
      return s.rowIndex === Number(session.studentRowIndex);
    });
    if (!student) {
      return { ok: false, error: 'Student account not found.' };
    }
    if (isYesFlag_(student['Portal Locked'])) {
      return { ok: false, code: 'PORTAL_LOCKED', error: 'Your student portal account is locked by Admin.' };
    }
    if (!enabled) {
      return { ok: false, code: 'GROUP_CHAT_DISABLED', error: 'Student Group Chat is currently disabled by Admin.' };
    }
    if (isYesFlag_(student['Group Chat Locked'])) {
      return { ok: false, code: 'GROUP_CHAT_LOCKED', error: 'Your group chat posting has been muted by Admin.' };
    }
    senderRole = 'Student';
    senderId = String(student['Student ID'] || 'ROW-' + student.rowIndex);
    senderName = String(student['Student Name'] || session.username || 'Student');
    course = String(student['Course Category'] || '');
  } else if (session.role === 'Teacher') {
    const teacher = findTeacherForSession_(snap, session);
    if (teacher && isYesFlag_(teacher['Portal Locked'])) {
      return { ok: false, code: 'PORTAL_LOCKED', error: 'Your teacher portal account is locked by Admin.' };
    }
    if (!enabled) {
      return { ok: false, code: 'GROUP_CHAT_DISABLED', error: 'Group Chat is currently disabled by Admin.' };
    }
    senderRole = 'Teacher';
    senderId = teacher ? String(teacher['Teacher ID'] || '') : '';
    senderName = teacher ? String(teacher['Teacher Name'] || session.username) : String(session.username || 'Teacher');
    course = teacher ? String(teacher['Assigned Course'] || '') : '';
  } else if (session.role === 'Admin') {
    senderRole = 'Admin';
    senderId = 'ADMIN';
    senderName = String(session.username || 'Computer Training Land');
    course = 'Admin';
  } else {
    return { ok: false, code: 'FORBIDDEN', error: 'You do not have permission to post in group chat.' };
  }

  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
  const msgId = 'GRP-' + new Date().getTime().toString(36).toUpperCase();
  const saved = appendGroupMessageRow_(ss, tz, {
    Timestamp: nowStr,
    'Message ID': msgId,
    'Sender Role': senderRole,
    'Sender ID': senderId,
    'Sender Name': senderName,
    Course: course,
    Message: text,
    Status: 'Active',
  });
  return { ok: true, message: saved };
}

function handleSubmitQuizAttempt_(session, quizId, answers) {
  const qIdClean = String(quizId || '').trim();
  if (!qIdClean) {
    return { ok: false, error: 'Quiz ID is required.' };
  }
  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const allQuizzes = readTabRows_(ss, TABS.QUIZZES, tz);
  const quiz = allQuizzes.find(function (q) {
    return String(q['Quiz ID'] || '').trim() === qIdClean;
  });
  if (!quiz) {
    return { ok: false, error: 'Quiz not found.' };
  }

  let questions = [];
  try {
    questions = JSON.parse(String(quiz['Questions JSON'] || '[]'));
  } catch (err) {
    questions = [];
  }
  if (!Array.isArray(questions) || questions.length === 0) {
    return { ok: false, error: 'This quiz has no questions configured.' };
  }

  const submittedMap = answers && typeof answers === 'object' ? answers : {};
  let score = 0;
  let hasManualPending = false;
  const total = questions.length;
  const review = questions.map(function (q, idx) {
    const qKey = String(q.id || idx + 1);
    const qType = String(q.type || 'mcq').trim().toLowerCase() === 'short' ? 'short' : 'mcq';

    if (qType === 'short') {
      const studentAnswer = String(
        submittedMap[qKey] !== undefined && submittedMap[qKey] !== null
          ? submittedMap[qKey]
          : ''
      ).trim();
      const expectedRaw = String(q.expectedAnswer || '').trim();
      if (!expectedRaw) {
        hasManualPending = true;
        return {
          id: qKey,
          type: 'short',
          question: String(q.question || ''),
          chosenIndex: -1,
          correctIndex: -1,
          studentAnswer: studentAnswer,
          expectedAnswer: '',
          isCorrect: false,
          needsReview: true,
        };
      }
      const normAns = studentAnswer.replace(/\s+/g, ' ').toLowerCase();
      const acceptedList = expectedRaw
        .split(/\s*[|,;]\s*/)
        .map(function (s) {
          return s.replace(/\s+/g, ' ').trim().toLowerCase();
        })
        .filter(Boolean);
      const isCorrect = !!normAns && acceptedList.indexOf(normAns) !== -1;
      if (isCorrect) score++;
      return {
        id: qKey,
        type: 'short',
        question: String(q.question || ''),
        chosenIndex: -1,
        correctIndex: -1,
        studentAnswer: studentAnswer,
        expectedAnswer: expectedRaw,
        isCorrect: isCorrect,
        needsReview: false,
      };
    }

    const chosen = Number(
      submittedMap[qKey] !== undefined ? submittedMap[qKey] : -1
    );
    const correct = Number(q.correctIndex);
    const isCorrect = !isNaN(chosen) && chosen === correct;
    if (isCorrect) score++;
    return {
      id: qKey,
      type: 'mcq',
      question: String(q.question || ''),
      chosenIndex: chosen,
      correctIndex: correct,
      isCorrect: isCorrect,
      needsReview: false,
    };
  });

  const percentage = Math.round((score / total) * 100);
  const passScore = Number(quiz['Pass Score']) || 50;
  const status = hasManualPending
    ? 'Pending Review'
    : percentage >= passScore
    ? 'Passed'
    : 'Failed';
  const grade = hasManualPending
    ? 'Pending'
    : percentage >= 80
    ? 'A+'
    : percentage >= 70
    ? 'A'
    : percentage >= 60
    ? 'A-'
    : percentage >= 50
    ? 'B'
    : percentage >= 40
    ? 'C'
    : percentage >= 33
    ? 'D'
    : 'F';

  const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
  const todayStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');

  const record = {
    Timestamp: nowStr,
    Date: todayStr,
    'Quiz ID': qIdClean,
    'Quiz Title': String(quiz.Title || ''),
    'Student ID': String(session.studentId || ''),
    'Student Name': String(session.studentName || session.username || ''),
    'Mobile Number': String(session.mobile || ''),
    Course: String(quiz.Course || ''),
    Score: score,
    Total: total,
    Percentage: percentage,
    Grade: grade,
    Status: status,
    'Answers JSON': JSON.stringify(submittedMap),
  };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = ensureSheet_(ss, TABS.QUIZ_RESULTS);
    const headers = ensureHeaders_(sheet, TABS.QUIZ_RESULTS);
    const rowValues = buildRowArrayForHeaders_(headers, record, nowStr, tz, null);
    const newRowIndex = Math.max(sheet.getLastRow() + 1, 2);
    ensureSheetColumns_(sheet, headers.length);
    headers.forEach(function (header, idx) {
      if (PLAIN_TEXT_FIELDS[header]) {
        sheet.getRange(newRowIndex, idx + 1).setNumberFormat('@');
      }
    });
    sheet.getRange(newRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
    bumpDataVersion_();
  } finally {
    lock.releaseLock();
  }

  return {
    ok: true,
    result: {
      quizId: qIdClean,
      quizTitle: String(quiz.Title || ''),
      date: todayStr,
      score: score,
      total: total,
      percentage: percentage,
      grade: grade,
      status: status,
      passScore: passScore,
      review: review,
    },
  };
}

function handleGetAllData_(session, forceRefresh) {
  const role = session && session.role ? session.role : 'Admin';
  const username = session && session.username ? session.username : String(session || '');

  // Single cached bundle shared across Admin & User loads -> instant response!
  const snap = getOrder(!!forceRefresh);

  // Limited 'User' role receives only summary data needed for Course Calendar, Teachers Summary, Students & Notices
  if (role === 'User') {
    return {
      ok: true,
      user: username,
      role: 'User',
      timezone: snap.timezone,
      fetchedAt: snap.fetchedAt,
      settings: snap.settings,
      income: [],
      expense: [],
      students: snap.students,
      invoices: [],
      attendance: snap.attendance,
      teachers: snap.teachers,
      teacherPayroll: [],
      crmCustomers: [],
      vendors: [],
      vendorBills: [],
      govtreg: [],
      notices: snap.notices,
      quizzes: [],
      quizResults: [],
      classroomNotes: [],
      messages: [],
      tasks: [],
      groupMessages: [],
      promoPosts: [],
      groupChatEnabled: false,
    };
  }

  return Object.assign({}, snap, {
    ok: true,
    user: username,
    role: 'Admin',
  });
}

function buildRowArrayForHeaders_(headers, record, existingTimestamp, tz, existingRowValues) {
  const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
  // Normalized & case-insensitive lookup for incoming record fields
  const lowerMap = {};
  const normMap = {};
  if (record && typeof record === 'object') {
    Object.keys(record).forEach(function (k) {
      const lowerKey = String(k || '').replace(/\u00A0/g, ' ').trim().toLowerCase();
      lowerMap[lowerKey] = record[k];
      normMap[normalizeHeaderKey_(k)] = record[k];
    });
  }

  return headers.map(function (header, colIdx) {
    const cleanHeader = String(header || '').trim();
    if (!cleanHeader) {
      return existingRowValues && existingRowValues[colIdx] !== undefined
        ? existingRowValues[colIdx]
        : '';
    }
    if (cleanHeader === 'Timestamp') {
      return existingTimestamp || nowStr;
    }
    const lower = cleanHeader.toLowerCase();
    const norm = normalizeHeaderKey_(cleanHeader);
    const hasKey =
      (record && Object.prototype.hasOwnProperty.call(record, cleanHeader)) ||
      Object.prototype.hasOwnProperty.call(lowerMap, lower) ||
      Object.prototype.hasOwnProperty.call(normMap, norm);

    // Preserve existing cell value if omitted during a partial update
    if (!hasKey && existingRowValues && existingRowValues[colIdx] !== undefined) {
      return existingRowValues[colIdx];
    }

    const raw =
      record && record[cleanHeader] !== undefined
        ? record[cleanHeader]
        : lowerMap[lower] !== undefined
        ? lowerMap[lower]
        : normMap[norm] !== undefined
        ? normMap[norm]
        : '';
    return sanitizeForSheet_(
      raw,
      !!NUMERIC_FIELDS[cleanHeader],
      !!PLAIN_TEXT_FIELDS[cleanHeader],
      true
    );
  });
}

function buildRowArray_(tabName, record, existingTimestamp) {
  const tz = getTimezone_();
  return buildRowArrayForHeaders_(SCHEMAS[tabName], record, existingTimestamp, tz, null);
}

function ensureSheet_(ss, sheetName) {
  let sheet = getSheetForTab_(ss, sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    resetExecSheetCache_();
  }
  ensureHeaders_(sheet, sheetName);
  return sheet;
}

function handleAddRecord_(sheetName, record) {
  const resolvedSheet = resolveMutableTab_(sheetName);
  if (!resolvedSheet) {
    return { ok: false, error: 'Sheet not allowed: ' + sheetName };
  }
  sheetName = resolvedSheet;
  if (!record || typeof record !== 'object') {
    return { ok: false, error: 'Record object is required.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, sheetName);
    const headers = ensureHeaders_(sheet, sheetName);
    const tz = getTimezone_();
    const enrichedRecord =
      sheetName === TABS.INVOICE ? applyInvoiceCoursePrice_(ss, record, null) : record;
    const rowValues = buildRowArrayForHeaders_(headers, enrichedRecord, null, tz, null);

    const newRowIndex = Math.max(sheet.getLastRow() + 1, 2);
    ensureSheetColumns_(sheet, headers.length);
    // Apply '@' Plain Text format BEFORE writing so mobile numbers & batch times never coerce
    headers.forEach(function (header, idx) {
      if (PLAIN_TEXT_FIELDS[header]) {
        sheet.getRange(newRowIndex, idx + 1).setNumberFormat('@');
      }
    });
    sheet.getRange(newRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
    bumpDataVersion_();

    // Build saved record directly in memory (skips 2 extra slow re-read RPC calls)
    const savedObj = { rowIndex: newRowIndex };
    headers.forEach(function (header, idx) {
      if (!header) return;
      const val = rowValues[idx];
      if (PLAIN_TEXT_FIELDS[header] || TIME_FIELDS[header]) {
        savedObj[header] = normalizePlainTextCell_(val);
      } else {
        savedObj[header] = formatCellValue_(val, header, tz);
      }
    });
    return {
      ok: true,
      rowIndex: newRowIndex,
      record: savedObj,
      batchColumnsSaved:
        sheetName === TABS.STUDENT &&
        headers.indexOf('Batch Start Time') >= 0 &&
        headers.indexOf('Batch End Time') >= 0 &&
        headers.indexOf('Batch Days') >= 0,
      govtregColumnsSaved:
        sheetName === TABS.GOVTREG &&
        SCHEMAS['Govtreg'].every(function (col) {
          return headers.indexOf(col) >= 0;
        }),
      headers: headers,
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAddRecordsBatch_(sheetName, records) {
  const resolvedSheet = resolveMutableTab_(sheetName);
  if (!resolvedSheet) {
    return { ok: false, error: 'Sheet not allowed: ' + sheetName };
  }
  sheetName = resolvedSheet;
  if (!Array.isArray(records) || records.length === 0) {
    return { ok: false, error: 'Non-empty records array is required.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, sheetName);
    const headers = ensureHeaders_(sheet, sheetName);
    const tz = getTimezone_();
    const settingsCache = sheetName === TABS.INVOICE ? readSettings_(ss) : null;
    const rows = records.map(function (rec) {
      const enriched =
        sheetName === TABS.INVOICE
          ? applyInvoiceCoursePrice_(ss, rec, settingsCache)
          : rec;
      return buildRowArrayForHeaders_(headers, enriched, null, tz, null);
    });
    const startRow = Math.max(sheet.getLastRow() + 1, 2);
    ensureSheetColumns_(sheet, headers.length);
    headers.forEach(function (header, idx) {
      if (PLAIN_TEXT_FIELDS[header]) {
        sheet.getRange(startRow, idx + 1, rows.length, 1).setNumberFormat('@');
      }
    });
    sheet.getRange(startRow, 1, rows.length, rows[0].length).setValues(rows);
    bumpDataVersion_();
    return { ok: true, insertedCount: rows.length, startRowIndex: startRow };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateRecord_(sheetName, rowIndex, record) {
  const resolvedSheet = resolveMutableTab_(sheetName);
  if (!resolvedSheet) {
    return { ok: false, error: 'Sheet not allowed: ' + sheetName };
  }
  sheetName = resolvedSheet;
  const idx = Number(rowIndex);
  if (!Number.isInteger(idx) || idx < 2) {
    return { ok: false, error: 'Valid rowIndex (>= 2) is required.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = getSheetForTab_(ss, sheetName);
    if (!sheet || idx > sheet.getLastRow()) {
      return { ok: false, error: 'Record row not found in sheet.' };
    }
    const headers = ensureHeaders_(sheet, sheetName);
    const tz = getTimezone_();
    ensureSheetColumns_(sheet, headers.length);
    const existingRowValues = sheet.getRange(idx, 1, 1, headers.length).getValues()[0];
    const tsColIdx = headers.findIndex(function (h) {
      return String(h || '').trim().toLowerCase() === 'timestamp';
    });
    const existingTs =
      tsColIdx >= 0
        ? formatCellValue_(existingRowValues[tsColIdx], 'Timestamp', tz)
        : '';

    headers.forEach(function (header, colIdx) {
      if (PLAIN_TEXT_FIELDS[header]) {
        sheet.getRange(idx, colIdx + 1).setNumberFormat('@');
      }
    });
    const rowValues = buildRowArrayForHeaders_(
      headers,
      record,
      existingTs,
      tz,
      existingRowValues
    );
    sheet.getRange(idx, 1, 1, rowValues.length).setValues([rowValues]);
    bumpDataVersion_();

    const savedObj = { rowIndex: idx };
    headers.forEach(function (header, i) {
      if (!header) return;
      const val = rowValues[i];
      if (PLAIN_TEXT_FIELDS[header] || TIME_FIELDS[header]) {
        savedObj[header] = normalizePlainTextCell_(val);
      } else {
        savedObj[header] = formatCellValue_(val, header, tz);
      }
    });
    return {
      ok: true,
      rowIndex: idx,
      record: savedObj,
      batchColumnsSaved:
        sheetName === TABS.STUDENT &&
        headers.indexOf('Batch Start Time') >= 0 &&
        headers.indexOf('Batch End Time') >= 0 &&
        headers.indexOf('Batch Days') >= 0,
      govtregColumnsSaved:
        sheetName === TABS.GOVTREG &&
        SCHEMAS['Govtreg'].every(function (col) {
          return headers.indexOf(col) >= 0;
        }),
      headers: headers,
    };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteRecord_(sheetName, rowIndex, deletePassword) {
  const resolvedSheet = resolveMutableTab_(sheetName);
  if (!resolvedSheet) {
    return { ok: false, error: 'Sheet not allowed: ' + sheetName };
  }
  sheetName = resolvedSheet;
  const idx = Number(rowIndex);
  if (!Number.isInteger(idx) || idx < 2) {
    return { ok: false, error: 'Valid rowIndex (>= 2) is required.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const pwCheck = verifyDeletePassword_(ss, deletePassword);
    if (!pwCheck.ok) return pwCheck;

    const sheet = getSheetForTab_(ss, sheetName);
    if (!sheet || idx > sheet.getLastRow()) {
      return { ok: false, error: 'Record row not found in sheet.' };
    }
    sheet.deleteRow(idx);
    bumpDataVersion_();
    return { ok: true, deletedRowIndex: idx };
  } finally {
    lock.releaseLock();
  }
}

function handleSaveAttendance_(records) {
  if (!Array.isArray(records) || records.length === 0) {
    return { ok: false, error: 'Attendance records array is required.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, TABS.ATTENDANCE);
    const tz = getTimezone_();
    const existing = sheet.getDataRange().getValues();
    const keyToRow = {};
    for (let i = 1; i < existing.length; i++) {
      const dateStr = String(formatCellValue_(existing[i][1], 'Date', tz)).trim();
      const course = String(existing[i][2] || '').trim();
      const studentKey = String(existing[i][3] || existing[i][4] || '').trim();
      keyToRow[dateStr + '|' + course + '|' + studentKey] = i + 1;
    }

    const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
    let savedCount = 0;
    const toAppend = [];
    records.forEach(function (rec) {
      const dateStr = String(rec.Date || '').trim();
      const course = String(rec['Course Name'] || '').trim();
      const studentKey = String(
        rec['Student ID'] || rec['Student Name'] || ''
      ).trim();
      if (!dateStr || !studentKey) return;

      const rowValues = [
        nowStr,
        sanitizeForSheet_(dateStr, false, false),
        sanitizeForSheet_(course, false, false),
        sanitizeForSheet_(rec['Student ID'] || '', false, true),
        sanitizeForSheet_(rec['Student Name'] || '', false, false),
        sanitizeForSheet_(rec.Status || 'Present', false, false),
        sanitizeForSheet_(rec.Note || '', false, false),
      ];

      const k = dateStr + '|' + course + '|' + studentKey;
      if (keyToRow[k]) {
        sheet.getRange(keyToRow[k], 1, 1, rowValues.length).setValues([rowValues]);
      } else {
        toAppend.push(rowValues);
        keyToRow[k] = -1; // prevent duplicate appends in same batch
      }
      savedCount++;
    });

    if (toAppend.length > 0) {
      const startRow = Math.max(sheet.getLastRow() + 1, 2);
      sheet.getRange(startRow, 1, toAppend.length, toAppend[0].length).setValues(toAppend);
    }
    bumpDataVersion_();
    return { ok: true, savedCount: savedCount };
  } finally {
    lock.releaseLock();
  }
}

function isYesFlag_(val) {
  const s = String(val || '').trim().toLowerCase();
  return s === 'yes' || s === 'true' || s === '1' || s === 'locked';
}

function isNoFlag_(val) {
  const s = String(val || '').trim().toLowerCase();
  return s === 'no' || s === 'false' || s === '0' || s === 'unlocked';
}

function sha256Hex_(input) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(input || ''),
    Utilities.Charset.UTF_8
  );
  return bytes
    .map(function (b) {
      const v = (b + 256) % 256;
      return (v < 16 ? '0' : '') + v.toString(16);
    })
    .join('');
}

function timingSafeEqualStr_(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function normalizeIsoDateSafe_(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

function ensureColumns_(sheet, requiredCols) {
  const headers = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0].map(function (h) {
    return String(h || '').trim();
  });
  requiredCols.forEach(function (col) {
    if (headers.indexOf(col) === -1) {
      const nextCol = headers.length + 1;
      sheet.getRange(1, nextCol).setValue(col);
      headers.push(col);
    }
  });
  return headers;
}

function handleSetStudentPortalControls_(body) {
  const rowIndex = Number(body.studentRowIndex);
  if (!rowIndex || rowIndex < 2) {
    return { ok: false, error: 'Valid studentRowIndex is required.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, TABS.STUDENT);
    if (rowIndex > sheet.getLastRow()) {
      return { ok: false, error: 'Student row not found.' };
    }
    const headers = ensureColumns_(sheet, [
      'Portal Locked',
      'Certificate Locked',
      'Receipt Locked',
      'Download Disabled',
      'Govt Info Locked',
      'Access Expiry Date',
      'Group Chat Locked',
    ]);

    const patch = {};
    if (body.portalLocked !== undefined) {
      patch['Portal Locked'] = body.portalLocked ? 'Yes' : 'No';
    }
    if (body.certificateLocked !== undefined) {
      patch['Certificate Locked'] = body.certificateLocked ? 'Yes' : 'No';
    }
    if (body.receiptLocked !== undefined) {
      patch['Receipt Locked'] = body.receiptLocked ? 'Yes' : 'No';
    }
    if (body.downloadDisabled !== undefined) {
      patch['Download Disabled'] = body.downloadDisabled ? 'Yes' : 'No';
    }
    if (body.govtInfoLocked !== undefined) {
      patch['Govt Info Locked'] = body.govtInfoLocked ? 'Yes' : 'No';
    }
    if (body.groupChatLocked !== undefined) {
      patch['Group Chat Locked'] = body.groupChatLocked ? 'Yes' : 'No';
    }
    if (body.accessExpiryDate !== undefined) {
      patch['Access Expiry Date'] = normalizeIsoDateSafe_(body.accessExpiryDate);
    }

    Object.keys(patch).forEach(function (col) {
      const idx = headers.indexOf(col);
      if (idx !== -1) {
        sheet.getRange(rowIndex, idx + 1).setValue(patch[col]);
      }
    });

    bumpDataVersion_();
    return {
      ok: true,
      studentRowIndex: rowIndex,
      updated: patch,
    };
  } finally {
    lock.releaseLock();
  }
}

function handleSetTeacherPortalControls_(body) {
  const rowIndex = Number(body.teacherRowIndex);
  if (!rowIndex || rowIndex < 2) {
    return { ok: false, error: 'Valid teacherRowIndex is required.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, TABS.TEACHERS);
    if (rowIndex > sheet.getLastRow()) {
      return { ok: false, error: 'Teacher row not found.' };
    }
    const headers = ensureColumns_(sheet, ['Portal Locked']);
    const patch = {
      'Portal Locked': body.portalLocked ? 'Yes' : 'No',
    };
    const idx = headers.indexOf('Portal Locked');
    if (idx !== -1) {
      sheet.getRange(rowIndex, idx + 1).setValue(patch['Portal Locked']);
    }
    bumpDataVersion_();
    return {
      ok: true,
      teacherRowIndex: rowIndex,
      updated: patch,
    };
  } finally {
    lock.releaseLock();
  }
}

function handleSetStudentCertificateTaken_(body) {
  const rowIndex = Number(body.studentRowIndex);
  if (!rowIndex || rowIndex < 2) {
    return { ok: false, error: 'Valid studentRowIndex is required.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, TABS.STUDENT);
    if (rowIndex > sheet.getLastRow()) {
      return { ok: false, error: 'Student row not found.' };
    }
    const tz = getTimezone_();
    const headers = ensureColumns_(sheet, [
      'Certificate Taken',
      'Certificate Taken Date',
      'Certificate Receiver',
      'Certificate Handover Note',
    ]);
    const isTaken = Boolean(body.taken);
    const todayStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    const patch = {
      'Certificate Taken': isTaken ? 'Yes' : 'No',
      'Certificate Taken Date': isTaken ? (normalizeIsoDateSafe_(body.takenDate) || todayStr) : '',
      'Certificate Receiver': isTaken ? String(body.receiver || 'Self').trim() : '',
      'Certificate Handover Note': isTaken ? String(body.note || '').trim() : '',
    };
    Object.keys(patch).forEach(function (col) {
      const idx = headers.indexOf(col);
      if (idx !== -1) {
        sheet.getRange(rowIndex, idx + 1).setValue(patch[col]);
      }
    });
    bumpDataVersion_();
    return {
      ok: true,
      studentRowIndex: rowIndex,
      updated: patch,
    };
  } finally {
    lock.releaseLock();
  }
}

function handleSaveTeacherAttendance_(records) {
  if (!Array.isArray(records) || records.length === 0) {
    return { ok: false, error: 'Teacher attendance records array is required.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, TABS.TEACHER_ATTENDANCE);
    const tz = getTimezone_();
    const existing = sheet.getDataRange().getValues();
    const keyToRow = {};
    for (let i = 1; i < existing.length; i++) {
      const dateStr = String(formatCellValue_(existing[i][1], 'Date', tz)).trim();
      const teacherKey = String(existing[i][2] || existing[i][3] || '').trim();
      keyToRow[dateStr + '|' + teacherKey] = i + 1;
    }

    const nowStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
    let savedCount = 0;
    const toAppend = [];
    records.forEach(function (rec) {
      const dateStr = String(rec.Date || '').trim();
      const teacherKey = String(rec['Teacher ID'] || rec['Teacher Name'] || '').trim();
      if (!dateStr || !teacherKey) return;

      const rowValues = [
        nowStr,
        sanitizeForSheet_(dateStr, false, false),
        sanitizeForSheet_(rec['Teacher ID'] || '', false, true),
        sanitizeForSheet_(rec['Teacher Name'] || '', false, false),
        sanitizeForSheet_(rec['Assigned Course'] || '', false, false),
        sanitizeForSheet_(rec.Status || 'Present', false, false),
        sanitizeForSheet_(rec.Note || '', false, false),
      ];

      const k = dateStr + '|' + teacherKey;
      if (keyToRow[k]) {
        sheet.getRange(keyToRow[k], 1, 1, rowValues.length).setValues([rowValues]);
      } else {
        toAppend.push(rowValues);
        keyToRow[k] = -1;
      }
      savedCount++;
    });

    if (toAppend.length > 0) {
      const startRow = Math.max(sheet.getLastRow() + 1, 2);
      sheet.getRange(startRow, 1, toAppend.length, toAppend[0].length).setValues(toAppend);
    }
    bumpDataVersion_();
    return { ok: true, savedCount: savedCount };
  } finally {
    lock.releaseLock();
  }
}

function findFirstEmptyRowInColumn_(sheet, colNum) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 2;
  const colValues = sheet.getRange(2, colNum, lastRow - 1, 1).getValues();
  for (let i = 0; i < colValues.length; i++) {
    if (String(colValues[i][0] || '').trim() === '') {
      return i + 2;
    }
  }
  return lastRow + 1;
}

function handleAddSetting_(column, value, description, price, color) {
  if (['incomeCategory', 'expenseCategory', 'course'].indexOf(column) === -1) {
    return { ok: false, error: 'Invalid settings column.' };
  }
  const cleanVal = String(value || '').trim();
  if (!cleanVal) return { ok: false, error: 'Value cannot be empty.' };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, TABS.SETTINGS);
    const colMap = getSettingsColumnMap_(sheet);
    const colNum = colMap[column];
    const targetRow = findFirstEmptyRowInColumn_(sheet, colNum);
    sheet.getRange(targetRow, colNum).setValue(sanitizeForSheet_(cleanVal, false));
    if (column === 'course') {
      ensureSheetColumns_(
        sheet,
        Math.max(colMap.courseDescription, colMap.coursePrice, colMap.courseColor)
      );
      sheet
        .getRange(targetRow, colMap.courseDescription)
        .setValue(sanitizeForSheet_(description || '', false));
      const cleanPrice =
        price === '' || price === null || price === undefined
          ? ''
          : sanitizeForSheet_(price, true);
      sheet.getRange(targetRow, colMap.coursePrice).setValue(cleanPrice);
      if (color) {
        sheet
          .getRange(targetRow, colMap.courseColor)
          .setNumberFormat('@')
          .setValue(String(color).trim());
      }
    }
    bumpDataVersion_();
    return { ok: true, rowIndex: targetRow };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateSetting_(column, rowIndex, value, description, price, color) {
  const idx = Number(rowIndex);
  if (
    ['incomeCategory', 'expenseCategory', 'course'].indexOf(column) === -1 ||
    !Number.isInteger(idx) ||
    idx < 2
  ) {
    return { ok: false, error: 'Invalid settings column or row index.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, TABS.SETTINGS);
    const colMap = getSettingsColumnMap_(sheet);
    const colNum = colMap[column];
    sheet.getRange(idx, colNum).setValue(sanitizeForSheet_(value || '', false));
    if (column === 'course') {
      ensureSheetColumns_(
        sheet,
        Math.max(colMap.courseDescription, colMap.coursePrice, colMap.courseColor)
      );
      sheet
        .getRange(idx, colMap.courseDescription)
        .setValue(sanitizeForSheet_(description || '', false));
      const cleanPrice =
        price === '' || price === null || price === undefined
          ? ''
          : sanitizeForSheet_(price, true);
      sheet.getRange(idx, colMap.coursePrice).setValue(cleanPrice);
      if (color !== undefined) {
        sheet
          .getRange(idx, colMap.courseColor)
          .setNumberFormat('@')
          .setValue(String(color || '').trim());
      }
    }
    bumpDataVersion_();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateCourseColor_(courseName, rowIndex, color) {
  const cleanColor = String(color || '').trim();
  const cleanName = String(courseName || '').replace(/\u00A0/g, ' ').trim();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sheet = ensureSheet_(ss, TABS.SETTINGS);
    const colMap = getSettingsColumnMap_(sheet);
    const colorCol = colMap.courseColor;
    const courseCol = colMap.course;
    ensureSheetColumns_(sheet, Math.max(colorCol, courseCol, colMap.deletePassword));

    const colorHeader = String(sheet.getRange(1, colorCol).getValue() || '').trim();
    if (!colorHeader) {
      sheet.getRange(1, colorCol).setValue('Course Color').setFontWeight('bold');
    }
    const idx = Number(rowIndex);
    if (Number.isInteger(idx) && idx >= 2) {
      sheet.getRange(idx, colorCol).setNumberFormat('@').setValue(cleanColor);
      bumpDataVersion_();
      return { ok: true, rowIndex: idx, color: cleanColor };
    }
    const target = normalizeCourseKey_(cleanName);
    const lastRow = sheet.getLastRow();
    if (target && lastRow >= 2) {
      const names = sheet.getRange(2, courseCol, lastRow - 1, 1).getValues();
      for (let i = 0; i < names.length; i++) {
        if (normalizeCourseKey_(names[i][0]) === target) {
          sheet.getRange(i + 2, colorCol).setNumberFormat('@').setValue(cleanColor);
          bumpDataVersion_();
          return { ok: true, rowIndex: i + 2, color: cleanColor };
        }
      }
    }
    if (cleanName) {
      const targetRow = findFirstEmptyRowInColumn_(sheet, courseCol);
      sheet.getRange(targetRow, courseCol).setValue(cleanName);
      sheet.getRange(targetRow, colorCol).setNumberFormat('@').setValue(cleanColor);
      bumpDataVersion_();
      return { ok: true, rowIndex: targetRow, color: cleanColor, created: true };
    }
    return { ok: false, error: 'Course name is required to save calendar color.' };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteSetting_(column, rowIndex, deletePassword) {
  const idx = Number(rowIndex);
  if (
    ['incomeCategory', 'expenseCategory', 'course'].indexOf(column) === -1 ||
    !Number.isInteger(idx) ||
    idx < 2
  ) {
    return { ok: false, error: 'Invalid settings column or row index.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const pwCheck = verifyDeletePassword_(ss, deletePassword);
    if (!pwCheck.ok) return pwCheck;

    const sheet = ensureSheet_(ss, TABS.SETTINGS);
    const colMap = getSettingsColumnMap_(sheet);
    sheet.getRange(idx, colMap[column]).clearContent();
    if (column === 'course') {
      sheet.getRange(idx, colMap.courseDescription).clearContent();
      sheet.getRange(idx, colMap.coursePrice).clearContent();
      sheet.getRange(idx, colMap.courseColor).clearContent();
    }
    bumpDataVersion_();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * Public Landing Page Configuration (stored chunked in ScriptProperties)
 * ============================================================================ */
const LANDING_CFG_PREFIX = 'CTL_LANDING_CFG_';
const LANDING_CFG_COUNT_KEY = 'CTL_LANDING_CFG_COUNT';
const LANDING_CFG_CHUNK_SIZE = 7500;
const LANDING_CFG_MAX_CHUNKS = 40; // ~300 KB total safety ceiling

function handleGetLandingConfig_() {
  const props = PropertiesService.getScriptProperties();
  const count = Number(props.getProperty(LANDING_CFG_COUNT_KEY) || '0');
  if (!count || count < 1) {
    return { ok: true, config: null };
  }
  let joined = '';
  for (let i = 0; i < count; i++) {
    const part = props.getProperty(LANDING_CFG_PREFIX + i);
    if (part === null || part === undefined) {
      return { ok: true, config: null };
    }
    joined += part;
  }
  try {
    return { ok: true, config: JSON.parse(joined) };
  } catch (err) {
    return { ok: true, config: null };
  }
}

function handleSaveLandingConfig_(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return { ok: false, error: 'Valid landing page config object is required.' };
  }
  const cleanConfig = Object.assign({}, config, {
    updatedAt: new Date().toISOString(),
  });
  const json = JSON.stringify(cleanConfig);
  const chunks = [];
  for (let pos = 0; pos < json.length; pos += LANDING_CFG_CHUNK_SIZE) {
    chunks.push(json.slice(pos, pos + LANDING_CFG_CHUNK_SIZE));
  }
  if (chunks.length > LANDING_CFG_MAX_CHUNKS) {
    return {
      ok: false,
      error: 'Landing page settings are too large. Use image URLs or smaller compressed photos.',
    };
  }
  const props = PropertiesService.getScriptProperties();
  const prevCount = Number(props.getProperty(LANDING_CFG_COUNT_KEY) || '0');
  const payload = {};
  for (let i = 0; i < chunks.length; i++) {
    payload[LANDING_CFG_PREFIX + i] = chunks[i];
  }
  payload[LANDING_CFG_COUNT_KEY] = String(chunks.length);
  props.setProperties(payload, false);
  for (let j = chunks.length; j < prevCount; j++) {
    props.deleteProperty(LANDING_CFG_PREFIX + j);
  }
  return { ok: true, updatedAt: cleanConfig.updatedAt, config: cleanConfig };
}

function handleVerifyCertificate_(rawCertNo, rawStudentId) {
  const certQuery = String(rawCertNo || '').replace(/\s+/g, ' ').trim();
  const idQuery = String(rawStudentId || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!certQuery) {
    return { ok: false, error: 'Please enter a Certificate Number.' };
  }

  // Soft rate limit against bulk scraping
  const cache = CacheService.getScriptCache();
  const rateKey = 'ctl:cert_verify_rl';
  const count = Number(cache.get(rateKey) || '0');
  if (count >= 40) {
    return {
      ok: false,
      code: 'RATE_LIMITED',
      error: 'Too many verification requests. Please wait a minute and try again.',
    };
  }
  cache.put(rateKey, String(count + 1), 60);

  // Respect Admin visibility controls stored in Landing Page config
  const cfgRes = handleGetLandingConfig_();
  const cfg = (cfgRes && cfgRes.config) || {};
  const enabled = cfg.certVerifyEnabled !== false;
  if (!enabled) {
    return {
      ok: true,
      found: false,
      disabled: true,
      message: 'Online certificate verification is currently turned off by Admin.',
    };
  }
  const showGrade = cfg.certVerifyShowGrade !== false;
  const showDates = cfg.certVerifyShowDates !== false;
  const showPhoto = cfg.certVerifyShowPhoto !== false;

  const targetCert = certQuery.toLowerCase();
  const ss = getSpreadsheet_();
  const tz = getTimezone_();
  const students = readTabRows_(ss, TABS.STUDENT, tz);

  let matchedResult = null;
  let matchedLocked = false;

  for (let i = 0; i < students.length; i++) {
    const stu = students[i];
    const stuId = String(stu['Student ID'] || '').trim();
    if (idQuery && stuId.toLowerCase() !== idQuery) {
      continue;
    }

    const isLocked = !isNoFlag_(stu['Certificate Locked']);
    let hit = null;

    // Helper matching frontend buildDefaultCertNoForCourse
    const endDateRaw = String(stu['Course Ending Date'] || '').trim();
    const yearMatch = endDateRaw.match(/^(\d{4})/);
    const certYear = yearMatch ? yearMatch[1] : String(Utilities.formatDate(new Date(), tz, 'yyyy'));
    const idPart = stuId.replace(/[^A-Za-z0-9]/g, '').slice(-4);
    const defaultSeq = idPart || String(i + 1).padStart(3, '0');
    const savedBase = String(stu['Certificate No'] || '').trim();
    const defaultBase = savedBase || ('CTL-' + certYear + '-' + defaultSeq);

    // 1. Check multi-course Certificate Courses JSON first
    const rawJson = String(stu['Certificate Courses JSON'] || '').trim();
    if (rawJson) {
      try {
        const list = JSON.parse(rawJson);
        if (Array.isArray(list)) {
          const firstEntryCert =
            list[0] && String(list[0].certNo || list[0].certificateNo || '').trim();
          const effectiveBase = firstEntryCert || defaultBase;
          for (let j = 0; j < list.length; j++) {
            const entry = list[j] || {};
            const explicitCert = String(entry.certNo || entry.certificateNo || '').trim();
            const computedCert =
              explicitCert || (j <= 0 ? effectiveBase : effectiveBase + '-' + (j + 1));
            if (computedCert && computedCert.toLowerCase() === targetCert) {
              hit = {
                course: String(entry.course || entry.courseTitle || entry.name || stu['Course Category'] || '').trim(),
                certNo: computedCert,
                issueDate: String(entry.issueDate || stu['Certificate Issue Date'] || endDateRaw || '').trim(),
                grade: String(entry.grade || stu['Certificate Grade'] || '').trim(),
                startDate: String(entry.startDate || stu['Course Starting Date'] || '').trim(),
                endDate: String(entry.endDate || endDateRaw || '').trim(),
              };
              break;
            }
          }
        }
      } catch (err) {
        // ignore malformed JSON
      }
    }

    // 2. Fallback to legacy single Certificate No column or deterministic default (e.g. CTL-2027-S469)
    if (!hit) {
      if (defaultBase && defaultBase.toLowerCase() === targetCert) {
        hit = {
          course: String(stu['Course Category'] || '').trim(),
          certNo: defaultBase,
          issueDate: String(stu['Certificate Issue Date'] || endDateRaw || '').trim(),
          grade: String(stu['Certificate Grade'] || 'A+').trim(),
          startDate: String(stu['Course Starting Date'] || '').trim(),
          endDate: endDateRaw,
        };
      }
    }

    if (hit) {
      if (isLocked) {
        matchedLocked = true;
        break;
      }
      matchedResult = {
        status: 'Verified',
        studentName: String(stu['Student Name'] || '').trim(),
        studentId: stuId,
        course: hit.course || 'Computer Training Course',
        certNo: hit.certNo,
        issueDate: showDates ? hit.issueDate : '',
        startDate: showDates ? hit.startDate : '',
        endDate: showDates ? hit.endDate : '',
        grade: showGrade ? hit.grade : '',
        photo: showPhoto ? String(stu['Student Photo'] || '').trim() : '',
        verifiedAt: new Date().toISOString(),
      };
      break;
    }
  }

  if (matchedLocked) {
    return {
      ok: true,
      found: false,
      locked: true,
      message: 'This certificate is not yet published or is currently locked by Admin.',
    };
  }
  if (!matchedResult) {
    return {
      ok: true,
      found: false,
      message: 'No published certificate matched that Certificate Number.',
    };
  }
  return {
    ok: true,
    found: true,
    certificate: matchedResult,
  };
}
