/**
 * Leave endpoints (PL.API/Controllers/LeaveController.cs).
 * DTOs: Appllication/Features/Leave/{Queries,Commands}/**.
 */
import { IsoDateTime } from './api';

/** Domain.Enums.LeaveStatus as it appears in responses, and in the `status` query parameter. */
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';

/** Domain.Enums.LeaveType as it appears in responses (`.ToString()`). */
export type LeaveType = 'Sick' | 'Vacation' | 'Unpaid' | 'Casual';

/** Domain.Enums.LeaveType as the backend expects it in request bodies (numeric). */
export const LeaveTypeCode = { Sick: 0, Vacation: 1, Unpaid: 2, Casual: 3 } as const;
export type LeaveTypeCode = (typeof LeaveTypeCode)[LeaveType];

/** GetAllLeaveRequestsDto (GET /leave/requests, HR). */
export interface LeaveRequest {
  id: number;
  employeeName: string;
  departmentName: string;
  leaveType: LeaveType;
  startDate: IsoDateTime;
  endDate: IsoDateTime;
  totalDays: number;
  status: LeaveStatus;
  reason: string | null;
  requestedAt: IsoDateTime;
}

/** GetLeaveRequestsByEmployeeDto (GET /leave/requests/employee/{id}). No employee/department names. */
export interface EmployeeLeaveRequest {
  id: number;
  leaveType: LeaveType;
  startDate: IsoDateTime;
  endDate: IsoDateTime;
  totalDays: number;
  status: LeaveStatus;
  reason: string | null;
  rejectionNote: string | null;
  requestedAt: IsoDateTime;
  reviewedAt: IsoDateTime | null;
  reviewedByName: string | null;
}

/** GetLeaveBalancesDto (GET /leave/balances/{employeeId}) — a plain list, not paginated. */
export interface LeaveBalance {
  id: number;
  leaveType: LeaveType;
  year: number;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
}

/**
 * SubmitLeaveRequestDto (POST /leave/requests → ApiResponse<int>).
 * CONTRACT MISMATCH: the backend binds `LeaveType` from JSON without a string-enum converter,
 * so it expects LeaveTypeCode (0–3). The leave form sends the name ('Vacation', …).
 * Typed as what the frontend sends today; see the phase-4 report.
 */
export interface SubmitLeaveDto {
  employeeId: number;
  leaveType: LeaveType;
  startDate: IsoDateTime;
  endDate: IsoDateTime;
  reason: string | null;
}

/** RejectLeaveRequestDto (POST /leave/requests/{id}/reject → ApiResponse<string>). */
export interface RejectLeaveDto {
  rejectionNote: string | null;
}

/** SetLeaveBalanceDto (POST /leave/balances → ApiResponse<string>). */
export interface SetLeaveBalanceDto {
  employeeId: number;
  year: number;
  leaveType: LeaveTypeCode;
  totalDays: number;
}
