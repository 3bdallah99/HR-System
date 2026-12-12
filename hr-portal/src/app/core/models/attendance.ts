/**
 * Attendance endpoints (PL.API/Controllers/AttendanceController.cs).
 * DTOs: Appllication/Features/Attendance/{Queries,Commands}/**.
 */
import { IsoDate, IsoDateTime, PaginatedResult } from './api';

/** Domain.Enums.AttendanceStatus as it appears in responses (`.ToString()`). */
/** `Weekend` is the weekly day off (Friday), neither present nor absent. */
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'HalfDay' | 'OnLeave' | 'Weekend';

/** Domain.Enums.AttendanceStatus as it must be sent in request bodies (numeric). */
export const AttendanceStatusCode = { Present: 0, Absent: 1, Late: 2, HalfDay: 3, OnLeave: 4, Weekend: 5 } as const;
export type AttendanceStatusCode = (typeof AttendanceStatusCode)[AttendanceStatus];

/** GetAllAttendanceRecordsDto (GET /attendance). */
export interface AttendanceRecord {
  id: number;
  employeeId: number;
  employeeName: string;
  badgeNumber: string | null;
  date: IsoDate;
  status: AttendanceStatus;
  clockIn: IsoDateTime | null;
  clockOut: IsoDateTime | null;
  lateMinutes: number;
  note: string | null;
}

/** AttendanceSummaryDto: counts for the whole filtered range, not just the current page. */
export interface AttendanceSummary {
  present: number;
  late: number;
  absent: number;
  onLeave: number;
}

/** AttendancePaginatedResult<T> (GET /attendance). */
export interface AttendancePaginatedResult<T> extends PaginatedResult<T> {
  summary: AttendanceSummary;
}

/** GetAttendanceByEmployeeDto (GET /attendance/employee/{id}). Note: no lateMinutes. */
export interface EmployeeAttendanceRecord {
  id: number;
  date: IsoDate;
  status: AttendanceStatus;
  clockIn: IsoDateTime | null;
  clockOut: IsoDateTime | null;
  lateMinutes: number;
  note: string | null;
}

/** GetDepartmentAttendanceByDateDto (GET /attendance/department/{id}/date/{date}). */
export interface DepartmentAttendance {
  departmentId: number;
  departmentName: string;
  date: IsoDate;
  employees: EmployeeAttendance[];
}

export interface EmployeeAttendance {
  employeeId: number;
  employeeName: string;
  /** null when the employee has no record for that day. */
  attendanceRecordId: number | null;
  status: AttendanceStatus | null;
  clockIn: IsoDateTime | null;
  clockOut: IsoDateTime | null;
  note: string | null;
}

/** TardinessSummaryDto (GET /attendance/tardiness/{employeeId}). */
export interface TardinessSummary {
  employeeId: number;
  employeeName: string;
  year: number;
  month: number;
  lateOccurrences: number;
  totalLateMinutes: number;
  allowedMinutes: number;
  deductibleMinutes: number;
}

// ─── Monthly matrix (GET /attendance/monthly-matrix) ─────────────────

/** Status of one matrix cell: an AttendanceStatus or a synthetic value computed by the handler. */
export type MatrixCellStatus = AttendanceStatus | 'Weekend' | 'Future' | 'None';

export interface MonthlyAttendanceMatrix {
  year: number;
  month: number;
  isPayrollCycle: boolean;
  startDate: IsoDate;
  endDate: IsoDate;
  days: MatrixDay[];
  employees: EmployeeMatrixRow[];
  summary: MatrixOverallSummary;
}

export interface MatrixDay {
  date: IsoDate;
  /** Same as date, `yyyy-MM-dd`; the key used in EmployeeMatrixRow.days. */
  dateString: string;
  dayNumber: number;
  dayName: string;
  isWeekend: boolean;
}

export interface EmployeeMatrixRow {
  employeeId: number;
  employeeName: string;
  badgeNumber: string | null;
  departmentId: number;
  departmentName: string;
  /** Keyed by MatrixDay.dateString. */
  days: Record<string, DayAttendanceStatus>;
  totalPresent: number;
  totalLate: number;
  totalLateMinutes: number;
  totalAbsent: number;
  totalLeaves: number;
  totalWeekends: number;
}

export interface DayAttendanceStatus {
  recordId: number | null;
  date: IsoDate;
  status: MatrixCellStatus;
  clockIn: IsoDateTime | null;
  clockOut: IsoDateTime | null;
  lateMinutes: number;
  note: string | null;
}

export interface MatrixOverallSummary {
  totalEmployees: number;
  totalPresentDays: number;
  totalLateOccurrences: number;
  totalLateMinutes: number;
  totalAbsentDays: number;
  totalLeaveDays: number;
}

// ─── Upload (POST /attendance/upload) ────────────────────────────────

/** UploadAttendanceSheetResultDto. */
export interface UploadAttendanceSheetResult {
  totalRows: number;
  processedCount: number;
  createdCount: number;
  updatedCount: number;
  failedCount: number;
  errors: UploadRowError[];
  message: string;
}

export interface UploadRowError {
  rowIndex: number;
  identifier: string | null;
  error: string;
}

// ─── Commands ────────────────────────────────────────────────────────

/** POST /attendance → ApiResponse<int>. */
export interface CreateAttendanceDto {
  employeeId: number;
  date: IsoDate;
  status: AttendanceStatusCode;
  clockIn: IsoDateTime | null;
  clockOut: IsoDateTime | null;
  lateMinutes: number;
  note: string | null;
}

/** PUT /attendance/{id} → ApiResponse<string>. */
export interface UpdateAttendanceDto {
  status: AttendanceStatusCode;
  clockIn: IsoDateTime | null;
  clockOut: IsoDateTime | null;
  lateMinutes: number;
  note: string | null;
}
