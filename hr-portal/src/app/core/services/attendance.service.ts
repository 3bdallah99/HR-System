import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResponse,
  PaginatedResult,
  AttendancePaginatedResult,
  AttendanceRecord,
  AttendanceStatus,
  EmployeeAttendanceRecord,
  DepartmentAttendance,
  TardinessSummary,
  CreateAttendanceDto,
  UpdateAttendanceDto,
  UploadAttendanceSheetResult,
  MonthlyAttendanceMatrix
} from '../models';
import { unwrap } from '../http/api-response';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AttendanceService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/attendance`;

  getAll(
    page: number,
    pageSize: number,
    employeeId?: number,
    from?: string,
    to?: string,
    status?: AttendanceStatus | ''
  ): Observable<AttendancePaginatedResult<AttendanceRecord>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (employeeId) params = params.set('employeeId', employeeId);
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    if (status) params = params.set('status', status);
    return this.http
      .get<ApiResponse<AttendancePaginatedResult<AttendanceRecord>>>(this.baseUrl, { params })
      .pipe(unwrap());
  }

  getByEmployee(
    employeeId: number,
    from?: string,
    to?: string,
    page = 1,
    pageSize = 31
  ): Observable<PaginatedResult<EmployeeAttendanceRecord>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http
      .get<ApiResponse<PaginatedResult<EmployeeAttendanceRecord>>>(
        `${this.baseUrl}/employee/${employeeId}`,
        { params }
      )
      .pipe(unwrap());
  }

  getDepartmentByDate(departmentId: number, date: string): Observable<DepartmentAttendance> {
    return this.http
      .get<ApiResponse<DepartmentAttendance>>(`${this.baseUrl}/department/${departmentId}/date/${date}`)
      .pipe(unwrap());
  }

  getTardiness(employeeId: number, year: number, month: number): Observable<TardinessSummary> {
    const params = new HttpParams().set('year', year).set('month', month);
    return this.http
      .get<ApiResponse<TardinessSummary>>(`${this.baseUrl}/tardiness/${employeeId}`, { params })
      .pipe(unwrap());
  }

  getMonthlyMatrix(
    year: number,
    month: number,
    departmentId?: number,
    isPayrollCycle = false
  ): Observable<MonthlyAttendanceMatrix> {
    let params = new HttpParams()
      .set('year', year)
      .set('month', month)
      .set('isPayrollCycle', isPayrollCycle);
    if (departmentId) params = params.set('departmentId', departmentId);
    return this.http
      .get<ApiResponse<MonthlyAttendanceMatrix>>(`${this.baseUrl}/monthly-matrix`, { params })
      .pipe(unwrap());
  }

  /** Returns the new record's id. */
  create(dto: CreateAttendanceDto): Observable<number> {
    return this.http.post<ApiResponse<number>>(this.baseUrl, dto).pipe(unwrap());
  }

  update(id: number, dto: UpdateAttendanceDto): Observable<string> {
    return this.http.put<ApiResponse<string>>(`${this.baseUrl}/${id}`, dto).pipe(unwrap());
  }

  delete(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${this.baseUrl}/${id}`).pipe(unwrap());
  }

  uploadAttendanceSheet(file: File): Observable<UploadAttendanceSheetResult> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http
      .post<ApiResponse<UploadAttendanceSheetResult>>(`${this.baseUrl}/upload`, formData)
      .pipe(unwrap());
  }

  /** The template file itself (not wrapped in ApiResponse). */
  downloadTemplate(format: 'excel' | 'csv' = 'excel'): Observable<Blob> {
    const params = new HttpParams().set('format', format);
    return this.http.get(`${this.baseUrl}/template`, { params, responseType: 'blob' });
  }
}
