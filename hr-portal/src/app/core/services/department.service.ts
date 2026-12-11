import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse, PaginatedResult, Department, DepartmentDetail, SaveDepartmentDto } from '../models';
import { unwrap } from '../http/api-response';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DepartmentService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/department`;

  getAll(page = 1, pageSize = 10, name?: string): Observable<PaginatedResult<Department>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (name) params = params.set('name', name);
    return this.http
      .get<ApiResponse<PaginatedResult<Department>>>(this.baseUrl, { params })
      .pipe(unwrap());
  }

  getById(id: number): Observable<DepartmentDetail> {
    return this.http.get<ApiResponse<DepartmentDetail>>(`${this.baseUrl}/${id}`).pipe(unwrap());
  }

  /** Returns the new department's id. */
  create(dto: SaveDepartmentDto): Observable<number> {
    return this.http.post<ApiResponse<number>>(this.baseUrl, dto).pipe(unwrap());
  }

  update(id: number, dto: SaveDepartmentDto): Observable<string> {
    return this.http.put<ApiResponse<string>>(`${this.baseUrl}/${id}`, dto).pipe(unwrap());
  }

  delete(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${this.baseUrl}/${id}`).pipe(unwrap());
  }
}
