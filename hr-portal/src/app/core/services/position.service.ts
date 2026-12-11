import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse, PaginatedResult, Position, SavePositionDto } from '../models';
import { unwrap } from '../http/api-response';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PositionService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/position`;

  getAll(
    page = 1,
    pageSize = 20,
    title?: string,
    departmentId?: number
  ): Observable<PaginatedResult<Position>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (title) params = params.set('title', title);
    if (departmentId) params = params.set('departmentId', departmentId);
    return this.http
      .get<ApiResponse<PaginatedResult<Position>>>(this.baseUrl, { params })
      .pipe(unwrap());
  }

  getById(id: number): Observable<Position> {
    return this.http.get<ApiResponse<Position>>(`${this.baseUrl}/${id}`).pipe(unwrap());
  }

  /** Returns the new position's id. */
  create(dto: SavePositionDto): Observable<number> {
    return this.http.post<ApiResponse<number>>(this.baseUrl, dto).pipe(unwrap());
  }

  /** Returns the position's id. */
  update(id: number, dto: SavePositionDto): Observable<number> {
    return this.http.put<ApiResponse<number>>(`${this.baseUrl}/${id}`, dto).pipe(unwrap());
  }

  delete(id: number): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(`${this.baseUrl}/${id}`).pipe(unwrap());
  }
}
