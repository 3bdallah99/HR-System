import { HttpErrorResponse } from '@angular/common/http';
import { OperatorFunction, map } from 'rxjs';
import { ApiResponse } from '../models';

/** Thrown by `unwrap()` when the server answered 2xx but with `success: false`. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly errors: string[] = []
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Every service pipes its HttpClient call through this, so components receive the payload
 * (`Observable<PaginatedResult<Employee>>`) instead of the `ApiResponse` envelope.
 * A `success: false` body becomes an `ApiError` in the error channel, like an HTTP error.
 * HTTP errors pass through untouched (the error interceptor has already toasted them).
 */
export function unwrap<T>(): OperatorFunction<ApiResponse<T>, T> {
  return map(res => {
    if (!res.success) {
      throw new ApiError(res.message ?? 'Request failed', res.errors ?? []);
    }
    // success: true always carries data for the endpoints this app calls.
    return res.data as T;
  });
}

/** The server's own message for a failed call, from either error type; null if it sent none. */
export function serverMessage(err: unknown): string | null {
  if (err instanceof ApiError) return err.message || null;
  if (err instanceof HttpErrorResponse) {
    const body: unknown = err.error;
    if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') {
      return body.message || null;
    }
  }
  return null;
}
