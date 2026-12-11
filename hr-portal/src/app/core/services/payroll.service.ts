import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResponse,
  PaginatedResult,
  SalaryStructure,
  SetSalaryStructureDto,
  PayrollSlip,
  PayrollMonthSummary,
  RunPayrollDto,
  RunPayrollResult,
  UpdatePayrollDto
} from '../models';
import { unwrap } from '../http/api-response';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PayrollService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/payroll`;

  // ─── Salary structures ─────────────────────────────────────────────

  getAllSalaryStructures(): Observable<SalaryStructure[]> {
    return this.http
      .get<ApiResponse<SalaryStructure[]>>(`${this.baseUrl}/salary-structures`)
      .pipe(unwrap());
  }

  getSalaryStructure(employeeId: number): Observable<SalaryStructure> {
    return this.http
      .get<ApiResponse<SalaryStructure>>(`${this.baseUrl}/salary-structure/${employeeId}`)
      .pipe(unwrap());
  }

  /** Creates the structure; `dto.employeeId` is required by this endpoint. */
  createSalaryStructure(dto: SetSalaryStructureDto & { employeeId: number }): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(`${this.baseUrl}/salary-structure`, dto)
      .pipe(unwrap());
  }

  /** Creates or replaces the structure of one employee. */
  setSalaryStructure(employeeId: number, dto: SetSalaryStructureDto): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(`${this.baseUrl}/salary-structure/${employeeId}`, dto)
      .pipe(unwrap());
  }

  deleteSalaryStructure(employeeId: number): Observable<string> {
    return this.http
      .delete<ApiResponse<string>>(`${this.baseUrl}/salary-structure/${employeeId}`)
      .pipe(unwrap());
  }

  // ─── Payslips ──────────────────────────────────────────────────────

  getByEmployee(
    employeeId: number,
    year?: number,
    page = 1,
    pageSize = 12
  ): Observable<PaginatedResult<PayrollSlip>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (year) params = params.set('year', year);
    return this.http
      .get<ApiResponse<PaginatedResult<PayrollSlip>>>(`${this.baseUrl}/employee/${employeeId}`, {
        params
      })
      .pipe(unwrap());
  }

  getByMonth(month: number, year: number, departmentId?: number): Observable<PayrollMonthSummary> {
    let params = new HttpParams();
    if (departmentId) params = params.set('departmentId', departmentId);
    return this.http
      .get<ApiResponse<PayrollMonthSummary>>(`${this.baseUrl}/month/${month}/year/${year}`, {
        params
      })
      .pipe(unwrap());
  }

  // ─── Run / adjust ──────────────────────────────────────────────────

  run(dto: RunPayrollDto): Observable<RunPayrollResult> {
    return this.http.post<ApiResponse<RunPayrollResult>>(`${this.baseUrl}/run`, dto).pipe(unwrap());
  }

  update(id: number, dto: UpdatePayrollDto): Observable<string> {
    return this.http.put<ApiResponse<string>>(`${this.baseUrl}/${id}`, dto).pipe(unwrap());
  }

  delete(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${this.baseUrl}/${id}`).pipe(unwrap());
  }
}
