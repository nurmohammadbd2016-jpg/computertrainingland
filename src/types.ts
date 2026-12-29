export type TransactionType =
  | 'Income'
  | 'Expense'
  | 'Receive Payment Students Fee Collection'
  | 'Invoice';

export type SheetTabName =
  | 'Income Data'
  | 'Expense Data'
  | 'Student Info'
  | 'Invoice Data'
  | 'Attendance'
  | 'Teachers'
  | 'Teacher Payroll'
  | 'CRM Customers'
  | 'Vendors'
  | 'Vendor Bills'
  | 'Govtreg'
  | 'Notices'
  | 'Quizzes'
  | 'Quiz Results'
  | 'Classroom Notes'
  | 'Messages'
  | 'Teacher Attendance'
  | 'Tasks'
  | 'Group Messages'
  | 'Promo Posts';

export type UserRole = 'Admin' | 'User' | 'Student' | 'Teacher';

export type NavSection =
  | 'dashboard'
  | 'transactions'
  | 'fees'
  | 'calendar'
  | 'tasks'
  | 'students'
  | 'govtreg'
  | 'teachers'
  | 'crm'
  | 'vendors'
  | 'courses'
  | 'attendance'
  | 'portal'
  | 'homepage'
  | 'reports'
  | 'setup';

export interface SettingItem {
  rowIndex: number;
  value: string;
}

export interface CourseItem {
  rowIndex: number;
  name: string;
  description: string;
  price: string; // Empty string '' when blank in Settings Column E
  color?: string; // Hex color from Settings Column F
}

export interface SettingsData {
  incomeCategories: SettingItem[];
  expenseCategories: SettingItem[];
  courses: CourseItem[];
  courseColors?: Record<string, string>;
  hasPriceColumn?: boolean;
  settingsTabFound?: boolean;
  hasDeletePassword?: boolean;
  deletePasswordSupported?: boolean;
}

export interface IncomeRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  Type: string;
  'Received From': string;
  'Received By Item': string;
  Amount: number | string;
  'Recipient No': string;
  Note: string;
}

export interface ExpenseRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  Type: string;
  Category: string;
  Amount: number | string;
  'Recipient No': string;
  Note: string;
}

export interface StudentRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  Type: string;
  'Course Category': string;
  'Student ID': string;
  'Student Name': string;
  "Father's Name": string;
  "Mother's Name": string;
  Address: string;
  'Mobile Number': string;
  'Other Contact': string;
  Email: string;
  NID: string;
  'Date of Birth': string;
  'Marital Status': string;
  Religion: string;
  Gender: string;
  'Course Starting Date': string;
  'Course Ending Date': string;
  'Student Status': string;
  Note: string;
  'Student Photo'?: string;
  'Batch Start Time'?: string;
  'Batch End Time'?: string;
  'Batch Days'?: string;
  'Certificate No'?: string;
  'Certificate Issue Date'?: string;
  'Certificate Grade'?: string;
  'Certificate Courses JSON'?: string;
  'Portal Locked'?: string;
  'Certificate Locked'?: string;
  'Receipt Locked'?: string;
  'Download Disabled'?: string;
  'Govt Info Locked'?: string;
  'Access Expiry Date'?: string;
  'Certificate Taken'?: string;
  'Certificate Taken Date'?: string;
  'Certificate Receiver'?: string;
  'Certificate Handover Note'?: string;
  'Group Chat Locked'?: string;
  'Examination Name'?: string;
  'Subject/Department'?: string;
  Board?: string;
  'Passing Year'?: string;
  Result?: string;
}

export interface CertificateCourseEntry {
  course: string;
  certNo: string;
  issueDate: string;
  grade: string;
  startDate?: string;
  endDate?: string;
}

export interface InvoiceRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  Type: string;
  'Course Name': string;
  'Course Description': string;
  'Course Price': number | string;
  Quantity: number | string;
  Discount: number | string;
  Amount: number | string;
  Note: string;
  'Student Photo': string;
}

export interface AttendanceRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  'Course Name': string;
  'Student ID': string;
  'Student Name': string;
  Status: 'Present' | 'Absent' | 'Late' | string;
  Note: string;
}

export interface TeacherAttendanceRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  'Teacher ID': string;
  'Teacher Name': string;
  'Assigned Course': string;
  Status: 'Present' | 'Absent' | 'Late' | string;
  Note: string;
}

export interface TeacherRecord {
  rowIndex: number;
  Timestamp: string;
  'Teacher ID': string;
  'Teacher Name': string;
  Phone: string;
  Email: string;
  'Assigned Course': string;
  'Monthly Salary': number | string;
  'Joining Date': string;
  Status: string;
  Note: string;
  'Teacher Photo'?: string;
  'Starting Date'?: string;
  'Ending Date'?: string;
  'Batch Start Time'?: string;
  'Batch End Time'?: string;
  'Batch Days'?: string;
  'Room / Lab'?: string;
  'Portal Locked'?: string;
}

export interface TeacherPayrollRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  Month: string;
  'Teacher ID': string;
  'Teacher Name': string;
  'Base Salary': number | string;
  Bonus: number | string;
  Deduction: number | string;
  'Net Paid': number | string;
  'Payment Method': string;
  Status: string;
  Note: string;
}

export interface CrmCustomerRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  'Customer ID': string;
  'Customer Name': string;
  'Customer Type': string;
  Mobile: string;
  Email: string;
  Company: string;
  Address: string;
  Source: string;
  Stage: string;
  'Follow-Up Date': string;
  'Estimated Value': number | string;
  Note: string;
  'Customer Photo'?: string;
}

export interface VendorRecord {
  rowIndex: number;
  Timestamp: string;
  'Vendor ID': string;
  'Vendor Name': string;
  Category: string;
  'Contact Person': string;
  Mobile: string;
  Email: string;
  Address: string;
  Status: string;
  Note: string;
}

export interface VendorBillRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  'Bill No': string;
  'Vendor ID': string;
  'Vendor Name': string;
  Description: string;
  Amount: number | string;
  'Paid Amount': number | string;
  'Due Amount': number | string;
  'Payment Method': string;
  Status: string;
  Note: string;
}

export interface GovtRegRecord {
  rowIndex: number;
  Timestamp: string;
  'Reg Date': string;
  'Roll No': string;
  'Registration No': string;
  Session: string;
  Batch: string;
  'Student Name': string;
  "Father's Name": string;
  "Mother's Name": string;
  'Date of Birth': string;
  Gender: string;
  'Mobile Number': string;
  'NID / Birth Reg': string;
  Address: string;
  'Course Name': string;
  'Written Marks'?: number | string;
  'Practical Marks'?: number | string;
  'Viva Marks'?: number | string;
  'Total Marks'?: number | string;
  'Result / Grade': string;
  'Grade Point'?: string;
  'Certificate No': string;
  Status: string;
  'Student Photo': string;
  Note: string;
  'SSC Board'?: string;
  'SSC Passing Year'?: string;
  'Paid Status'?: string;
  'Registration Institute Name'?: string;
  'Course Registration No'?: string;
  'Certificate Taken'?: string;
  'Certificate Taken Date'?: string;
  'Certificate Receiver'?: string;
  'Certificate Handover Note'?: string;
}

export interface NoticeRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  Title: string;
  Message: string;
  Audience: string;
  Priority: 'Normal' | 'Important' | 'Urgent' | string;
  Status: 'Active' | 'Archived' | string;
  'Posted By': string;
}

export interface QuizQuestion {
  id: string;
  type?: 'mcq' | 'short';
  question: string;
  options: string[];
  correctIndex?: number;
  expectedAnswer?: string;
}

export interface QuizRecord {
  rowIndex: number;
  Timestamp: string;
  'Quiz ID': string;
  Title: string;
  Course: string;
  'Duration Min': number | string;
  'Pass Score': number | string;
  Status: 'Active' | 'Draft' | 'Archived' | string;
  'Questions JSON': string;
  'Created By': string;
}

export interface QuizResultRecord {
  rowIndex: number;
  Timestamp: string;
  Date: string;
  'Quiz ID': string;
  'Quiz Title': string;
  'Student ID': string;
  'Student Name': string;
  'Mobile Number': string;
  Course: string;
  Score: number | string;
  Total: number | string;
  Percentage: number | string;
  Grade: string;
  Status: string;
  'Answers JSON'?: string;
}

export interface ClassroomNoteRecord {
  rowIndex: number;
  Timestamp: string;
  'Note ID': string;
  Date: string;
  Course: string;
  Topic: string;
  Title: string;
  Content: string;
  'Attachment Label'?: string;
  'Attachment URL'?: string;
  'Posted By': string;
  Pinned?: string;
  Status: 'Active' | 'Archived' | string;
}

export interface ChatMessageRecord {
  rowIndex: number;
  Timestamp: string;
  'Message ID': string;
  'Student Row'?: number | string;
  'Student ID': string;
  'Student Name': string;
  'Mobile Number': string;
  'Sender Role': 'Student' | 'Admin' | string;
  'Sender Name': string;
  Message: string;
  'Read Status'?: string;
}

export interface StudentPortalQuiz {
  rowIndex: number;
  quizId: string;
  title: string;
  course: string;
  durationMin: number;
  passScore: number;
  questionCount: number;
  questions: Array<{
    id: string;
    type?: 'mcq' | 'short';
    question: string;
    options: string[];
  }>;
}

export interface QuizAttemptResponse {
  quizId: string;
  quizTitle: string;
  date: string;
  score: number;
  total: number;
  percentage: number;
  grade: string;
  status: string;
  passScore: number;
  review: Array<{
    id: string;
    type?: 'mcq' | 'short';
    question: string;
    chosenIndex: number;
    correctIndex: number;
    studentAnswer?: string;
    expectedAnswer?: string;
    isCorrect: boolean;
    needsReview?: boolean;
  }>;
}

export interface TaskRecord {
  rowIndex: number;
  Timestamp: string;
  'Task ID': string;
  Title: string;
  Note: string;
  Category: string;
  Priority: 'Low' | 'Normal' | 'High' | 'Urgent' | string;
  Status: 'Pending' | 'In Progress' | 'Completed' | string;
  'Due Date': string;
  'Start Time': string;
  'End Time': string;
  'Assigned To': string;
  'Completed Date': string;
}

export interface GroupMessageRecord {
  rowIndex: number;
  Timestamp: string;
  'Message ID': string;
  'Sender Role': 'Student' | 'Teacher' | 'Admin' | string;
  'Sender ID': string;
  'Sender Name': string;
  Course: string;
  Message: string;
  Status?: string;
}

export interface PromoPostRecord {
  rowIndex: number;
  Timestamp: string;
  'Post ID': string;
  Title: string;
  Caption: string;
  'Image URL': string;
  'Link URL': string;
  'CTA Label': string;
  Audience: string;
  Priority: 'Normal' | 'Important' | 'Featured' | string;
  'Start Date': string;
  'End Date': string;
  Status: 'Active' | 'Draft' | 'Archived' | string;
  'Posted By': string;
}

export interface StudentPortalData {
  timezone: string;
  fetchedAt: string;
  student: StudentRecord;
  courseInfo: CourseItem | null;
  invoices: InvoiceRecord[];
  payments: IncomeRecord[];
  billingSummary: {
    totalBilled: number;
    totalPaid: number;
    totalDue: number;
    isPaidInFull: boolean;
  };
  attendance: AttendanceRecord[];
  notices: NoticeRecord[];
  quizzes: StudentPortalQuiz[];
  quizResults: QuizResultRecord[];
  notes: ClassroomNoteRecord[];
  messages: ChatMessageRecord[];
  promoPosts?: PromoPostRecord[];
  groupChat?: {
    enabled: boolean;
    locked?: boolean;
    messages: GroupMessageRecord[];
  };
  govtRegRecord?: GovtRegRecord | null;
  certificateAccess?: {
    locked: boolean;
  };
  portalAccess?: {
    certificateLocked: boolean;
    receiptLocked: boolean;
    downloadDisabled: boolean;
    govtInfoLocked: boolean;
    groupChatLocked?: boolean;
    accessExpiryDate?: string;
    isGovtStudent: boolean;
  };
}

export interface TeacherPortalData {
  timezone: string;
  fetchedAt: string;
  teacher: TeacherRecord | null;
  teachers: TeacherRecord[];
  students: Partial<StudentRecord>[];
  attendance?: TeacherAttendanceRecord[];
  notices: NoticeRecord[];
  courses: CourseItem[];
  courseColors?: Record<string, string>;
  messages?: ChatMessageRecord[];
  groupChat?: {
    enabled: boolean;
    messages: GroupMessageRecord[];
  };
}

export interface WorkspaceData {
  user: string;
  role?: UserRole;
  timezone: string;
  fetchedAt: string;
  settings: SettingsData;
  income: IncomeRecord[];
  expense: ExpenseRecord[];
  students: StudentRecord[];
  invoices: InvoiceRecord[];
  attendance: AttendanceRecord[];
  teachers: TeacherRecord[];
  teacherPayroll: TeacherPayrollRecord[];
  teacherAttendance?: TeacherAttendanceRecord[];
  crmCustomers: CrmCustomerRecord[];
  vendors: VendorRecord[];
  vendorBills: VendorBillRecord[];
  govtreg: GovtRegRecord[];
  notices: NoticeRecord[];
  quizzes: QuizRecord[];
  quizResults: QuizResultRecord[];
  classroomNotes: ClassroomNoteRecord[];
  messages: ChatMessageRecord[];
  tasks?: TaskRecord[];
  groupMessages?: GroupMessageRecord[];
  promoPosts?: PromoPostRecord[];
  groupChatEnabled?: boolean;
}

export interface UnifiedTransaction {
  id: string;
  sheetName: 'Income Data' | 'Expense Data' | 'Invoice Data';
  rowIndex: number;
  date: string;
  type: TransactionType;
  category: string;
  party: string;
  recipientNo: string;
  amount: number;
  note: string;
  invoiceRef?: string;
  raw: IncomeRecord | ExpenseRecord | InvoiceRecord;
}

export interface InvoiceGroupItem {
  rowIndex: number;
  courseName: string;
  courseDescription: string;
  coursePrice: string;
  quantity: number;
  discount: number;
  amount: number;
  paidAmount: number;
  dueAmount: number;
  note: string;
}

export interface InvoiceGroup {
  invoiceRef: string;
  date: string;
  studentName: string;
  studentId: string;
  mobileNumber: string;
  items: InvoiceGroupItem[];
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
}

export interface CalendarCourseEvent {
  id: string;
  studentRowIndex: number;
  studentName: string;
  studentId: string;
  mobileNumber: string;
  courseName: string;
  courseDescription: string;
  startDate: string;
  endDate: string;
  status: string;
  note: string;
  colorIndex: number;
  batchStartTime?: string;
  batchEndTime?: string;
  batchDays?: string;
}
