/**
 * Payroll endpoints (PL.API/Controllers/PayrollController.cs).
 * DTOs: Appllication/Features/Payroll/{Queries,Commands}/**.
 */
import { IsoDateTime } from './api';

/** SalaryStructureDto (GET /payroll/salary-structures and /payroll/salary-structure/{employeeId}). */
export interface SalaryStructure {
  employeeId: number;
  employeeName: string;
  basicSalary: number;
  housingAllowance: number;
  transportationAllowance: number;
  mealAllowance: number;
  otherAllowances: number;
  overtimePay: number;
  totalEarnings: number;
  socialInsurance: number;
  taxAmount: number;
  otherDeductions: number;
  totalFixedDeductions: number;
  estimatedGross: number;
  lastUpdatedAt: IsoDateTime;
}

/**
 * SetSalaryStructureDto: POST /payroll/salary-structure/{employeeId} or POST /payroll/salary-structure
 * (the latter requires employeeId in the body). → ApiResponse<string>.
 */
export interface SetSalaryStructureDto {
  basicSalary: number;
  housingAllowance: number;
  transportationAllowance: number;
  mealAllowance: number;
  otherAllowances: number;
  overtimePay: number;
  socialInsurance: number;
  taxAmount: number;
  otherDeductions: number;
  employeeId?: number | null;
}

/** GetPayrollByEmployeeDto (GET /payroll/employee/{employeeId}, paginated). */
export interface PayrollSlip {
  id: number;
  month: number;
  year: number;
  paymentDate: IsoDateTime;
  basicSalary: number;
  housingAllowance: number;
  transportationAllowance: number;
  mealAllowance: number;
  otherAllowances: number;
  overtimePay: number;
  grossPay: number;
  absenceDeduction: number;
  tardinessDeductionMinutes: number;
  tardinessDeduction: number;
  socialInsurance: number;
  taxAmount: number;
  otherDeductions: number;
  totalDeductions: number;
  netPay: number;
  workingDaysInMonth: number;
  daysPresent: number;
  daysAbsent: number;
  approvedLeaveDays: number;
  totalLateMinutes: number;
}

/** GetPayrollByMonthDto (GET /payroll/month/{month}/year/{year}). */
export interface PayrollMonthSummary {
  month: number;
  year: number;
  totalBasicSalary: number;
  totalGrossPay: number;
  totalOvertimePay: number;
  totalDeductions: number;
  totalNetPay: number;
  payslipsCount: number;
  payslips: PayrollSummaryItem[];
}

/** PayrollSummaryDto: one row of PayrollMonthSummary.payslips. */
export interface PayrollSummaryItem {
  id: number;
  employeeId: number;
  employeeName: string;
  departmentName: string;
  positionTitle: string;
  basicSalary: number;
  grossPay: number;
  overtimePay: number;
  housingAllowance: number;
  transportationAllowance: number;
  mealAllowance: number;
  otherAllowances: number;
  absenceDeduction: number;
  tardinessDeduction: number;
  socialInsurance: number;
  taxAmount: number;
  otherDeductions: number;
  totalDeductions: number;
  netPay: number;
  daysPresent: number;
  daysAbsent: number;
  paymentDate: IsoDateTime;
}

/** RunPayrollDto (POST /payroll/run). WorkingDaysInMonth defaults to 22 server-side. */
export interface RunPayrollDto {
  month: number;
  year: number;
  employeeId?: number | null;
  departmentId?: number | null;
  workingDaysInMonth?: number;
}

/** RunPayrollResultDto. */
export interface RunPayrollResult {
  processedCount: number;
  skippedCount: number;
  totalNetPay: number;
}

/** UpdatePayrollDto (PUT /payroll/{id} → ApiResponse<string>). */
export interface UpdatePayrollDto {
  overtimePay: number;
  otherDeductions: number;
}
