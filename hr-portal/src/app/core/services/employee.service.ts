import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiResponse,
  PaginatedResult,
  Employee,
  EmployeeDetail,
  CreateEmployeeDto,
  UpdateEmployeeDto
} from '../models';
import { unwrap } from '../http/api-response';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class EmployeeService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/employee`;

  getAll(
    page = 1,
    pageSize = 10,
    name?: string,
    email?: string,
    departmentId?: number
  ): Observable<PaginatedResult<Employee>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (name) params = params.set('name', name);
    if (email) params = params.set('email', email);
    if (departmentId) params = params.set('departmentId', departmentId);
    return this.http
      .get<ApiResponse<PaginatedResult<Employee>>>(this.baseUrl, { params })
      .pipe(unwrap());
  }

  getById(id: number): Observable<EmployeeDetail> {
    return this.http.get<ApiResponse<EmployeeDetail>>(`${this.baseUrl}/${id}`).pipe(unwrap());
  }

  /** Returns the new employee's id. */
  create(dto: CreateEmployeeDto): Observable<number> {
    return this.http.post<ApiResponse<number>>(this.baseUrl, dto).pipe(unwrap());
  }

  update(id: number, dto: UpdateEmployeeDto): Observable<string> {
    return this.http.put<ApiResponse<string>>(`${this.baseUrl}/${id}`, dto).pipe(unwrap());
  }

  delete(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${this.baseUrl}/${id}`).pipe(unwrap());
  }
}
