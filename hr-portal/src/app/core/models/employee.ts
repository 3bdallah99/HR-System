// ─── Employee ────────────────────────────────────────────────────────
// Source of truth: Appllication/Features/Employee/** and PL.API/Controllers/EmployeeController.cs
import { IsoDateTime } from './api';

/**
 * GET /api/employee (paged) → GetAllEmployeesDto.
 * GET /api/employee/{id} → GetEmployeeByIdDto has exactly the same fields.
 */
export interface Employee {
  id: number;
  name: string;
  email: string;
  phone: string;
  address: string;
  hireDate: IsoDateTime;
  isActive: boolean;
  positionTitle: string;
  baseSalary: number;
  departmentName: string;
  managerName: string | null;
  badgeNumber: string | null;
  positionId: number;
  departmentId: number;
  managerId: number | null;
}

/** GET /api/employee/{id} → GetEmployeeByIdDto (same fields as the list row). */
export type EmployeeDetail = Employee;

/** POST /api/employee → CreateEmployeeDto. Returns the new id. */
export interface CreateEmployeeDto {
  name: string;
  email: string;
  phone: string;
  address: string;
  /** Sent as "yyyy-MM-dd"; binds to DateTime. */
  hireDate: string;
  positionId: number;
  departmentId: number;
  managerId: number | null;
  isActive?: boolean | null;
}

/** PUT /api/employee/{id} → UpdateEmployeeDto. */
export interface UpdateEmployeeDto {
  name: string;
  email: string;
  phone: string;
  address: string;
  hireDate: string;
  isActive: boolean | null;
  positionId: number;
  departmentId: number;
  managerId?: number | null;
}

/** Query string of GET /api/employee. */
export interface EmployeeQuery {
  page?: number;
  pageSize?: number;
  name?: string;
  email?: string;
  departmentId?: number;
}
