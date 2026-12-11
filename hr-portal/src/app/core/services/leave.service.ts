import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResponse,
  PaginatedResult,
  LeaveRequest,
  LeaveStatus,
  EmployeeLeaveRequest,
  LeaveBalance,
  SubmitLeaveDto,
  RejectLeaveDto,
  SetLeaveBalanceDto
} from '../models';
import { unwrap } from '../http/api-response';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class LeaveService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/leave`;

  getByEmployee(
    employeeId: number,
    status?: LeaveStatus,
    year?: number,
    page = 1,
    pageSize = 20
  ): Observable<PaginatedResult<EmployeeLeaveRequest>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (status) params = params.set('status', status);
    if (year) params = params.set('year', year);
    return this.http
      .get<ApiResponse<PaginatedResult<EmployeeLeaveRequest>>>(
        `${this.baseUrl}/requests/employee/${employeeId}`,
        { params }
      )
      .pipe(unwrap());
  }

  getAll(
    status?: LeaveStatus,
    departmentId?: number,
    page = 1,
    pageSize = 20
  ): Observable<PaginatedResult<LeaveRequest>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (status) params = params.set('status', status);
    if (departmentId) params = params.set('departmentId', departmentId);
    return this.http
      .get<ApiResponse<PaginatedResult<LeaveRequest>>>(`${this.baseUrl}/requests`, { params })
      .pipe(unwrap());
  }

  getBalances(employeeId: number, year?: number): Observable<LeaveBalance[]> {
    let params = new HttpParams();
    if (year) params = params.set('year', year);
    return this.http
      .get<ApiResponse<LeaveBalance[]>>(`${this.baseUrl}/balances/${employeeId}`, { params })
      .pipe(unwrap());
  }

  /** Returns the new request's id. */
  submit(dto: SubmitLeaveDto): Observable<number> {
    return this.http.post<ApiResponse<number>>(`${this.baseUrl}/requests`, dto).pipe(unwrap());
  }

  approve(id: number): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(`${this.baseUrl}/requests/${id}/approve`, {})
      .pipe(unwrap());
  }

  reject(id: number, rejectionNote: string | null): Observable<string> {
    const body: RejectLeaveDto = { rejectionNote };
    return this.http
      .post<ApiResponse<string>>(`${this.baseUrl}/requests/${id}/reject`, body)
      .pipe(unwrap());
  }

  cancel(id: number, employeeId: number): Observable<string> {
    const params = new HttpParams().set('employeeId', employeeId);
    return this.http
      .delete<ApiResponse<string>>(`${this.baseUrl}/requests/${id}`, { params })
      .pipe(unwrap());
  }

  setBalance(dto: SetLeaveBalanceDto): Observable<string> {
    return this.http.post<ApiResponse<string>>(`${this.baseUrl}/balances`, dto).pipe(unwrap());
  }
}
