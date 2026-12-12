import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { ApiResponse, ChangePasswordDto, LoginDto, ResetEmployeePasswordDto } from '../models';
import { unwrap } from '../http/api-response';

import { environment } from '../../../environments/environment';

export interface UserSession {
  userId: string;
  email: string;
  role: 'HR' | 'Employee';
  employeeId?: number;
  /** The linked employee's name (FullName claim); absent for HR accounts with no employee. */
  fullName?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private readonly TOKEN_KEY = 'hrms_token';
  
  currentUser = signal<UserSession | null>(this.loadUserFromStorage());
  isAuthenticated = computed(() => !!this.currentUser());
  isHR = computed(() => this.currentUser()?.role === 'HR');

  /** Stores the JWT and the decoded session; emits the token. */
  login(email: string, password: string): Observable<string> {
    const body: LoginDto = { email, password };
    return this.http.post<ApiResponse<string>>(`${environment.apiUrl}/auth/login`, body).pipe(
      unwrap(),
      tap(token => {
        localStorage.setItem(this.TOKEN_KEY, token);
        this.currentUser.set(this.decodeToken(token));
      })
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<string> {
    const body: ChangePasswordDto = { currentPassword, newPassword };
    return this.http
      .post<ApiResponse<string>>(`${environment.apiUrl}/auth/change-password`, body)
      .pipe(unwrap());
  }

  /** HR sets a new password for an employee (creates the account if it is missing). */
  resetEmployeePassword(employeeId: number, newPassword: string): Observable<string> {
    const body: ResetEmployeePasswordDto = { employeeId, newPassword };
    return this.http
      .post<ApiResponse<string>>(`${environment.apiUrl}/auth/reset-password`, body)
      .pipe(unwrap());
  }

  logout() {
    localStorage.removeItem(this.TOKEN_KEY);
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  getRole(): 'HR' | 'Employee' | null {
    return this.currentUser()?.role ?? null;
  }

  getEmployeeId(): number | null {
    return this.currentUser()?.employeeId ?? null;
  }

  private loadUserFromStorage(): UserSession | null {
    const token = this.getToken();
    if (!token) return null;
    return this.decodeToken(token);
  }

  private decodeToken(token: string): UserSession | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;

      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      
      // Check expiration
      if (payload.exp && Date.now() >= payload.exp * 1000) {
        localStorage.removeItem(this.TOKEN_KEY);
        return null;
      }

      // Role claim can be 'role', 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role', etc.
      // A user with several roles gets an array; HR wins so the HR guard still passes.
      const rawRole = payload['role'] ||
        payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] ||
        'Employee';
      const roleClaim = Array.isArray(rawRole) ? (rawRole.includes('HR') ? 'HR' : rawRole[0]) : rawRole;

      // NameIdentifier / sub
      const userId = payload['sub'] || 
        payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] || 
        payload['nameid'] || '';

      // Email
      const email = payload['email'] || 
        payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] || 
        '';

      // EmployeeId claim
      const rawEmpId = payload['EmployeeId'] || payload['employeeId'];
      const employeeId = rawEmpId ? parseInt(rawEmpId, 10) : undefined;

      return {
        userId,
        email,
        role: roleClaim as 'HR' | 'Employee',
        employeeId: isNaN(employeeId as number) ? undefined : employeeId,
        fullName: payload['FullName'] || undefined
      };
    } catch {
      return null;
    }
  }
}
