import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../services/toast.service';
import { TranslationService } from '../services/translation.service';

/**
 * Pulls a human-readable message out of an ApiResponse / ProblemDetails body.
 * Model-binding failures (`$.leaveType`, "The dto field is required") describe the JSON, not
 * the form, so they are replaced by `invalidData` instead of being shown to the user.
 */
function extractServerMessage(error: HttpErrorResponse, invalidData: string): string | null {
  const body = error.error;
  if (!body) return null;
  if (typeof body === 'string') return body || null;

  if (body.message) {
    if (Array.isArray(body.errors) && body.errors.length > 0) {
      return `${body.message}: ${body.errors.join(', ')}`;
    }
    return body.message;
  }

  if (body.errors && typeof body.errors === 'object') {
    // ASP.NET ValidationProblemDetails
    const keys = Object.keys(body.errors);
    const isBindingError = keys.some(k => k.startsWith('$') || k === 'dto' || k === 'command');
    if (isBindingError) return invalidData;
    const validationErrors = Object.values(body.errors).flat();
    if (validationErrors.length > 0) return validationErrors.join(' ');
  }

  return body.title || null;
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const toastService = inject(ToastService);
  const router = inject(Router);
  const ts = inject(TranslationService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // The login page shows its own inline error; a toast on top would repeat it.
      if (req.url.endsWith('/auth/login')) {
        return throwError(() => error);
      }

      const t = ts.t().errors;

      if (error.status === 401) {
        authService.logout();
        router.navigate(['/login']);
        toastService.reportHttpError(t.sessionExpired, t.unauthorizedTitle, t.sessionExpired);
        return throwError(() => error);
      }

      if (error.status === 403) {
        toastService.reportHttpError(t.forbidden, t.forbiddenTitle, t.forbidden);
        return throwError(() => error);
      }

      if (error.status === 0) {
        toastService.reportHttpError(t.network, t.title, t.network);
        return throwError(() => error);
      }

      const serverMessage = extractServerMessage(error, t.invalidData);
      const fallback = error.status >= 500 ? t.server : t.unexpected;
      toastService.reportHttpError(serverMessage || fallback, t.title, serverMessage);
      return throwError(() => error);
    })
  );
};
