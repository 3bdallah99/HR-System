// ─── API envelope ────────────────────────────────────────────────────
// Mirrors Appllication/Common/ApiResponse.cs and PaginatedResult.cs.
// The backend serialises with the default System.Text.Json options: camelCase
// property names, no JsonStringEnumConverter (enums in *responses* are already
// strings because the DTOs call .ToString(); enums in *requests* must be numbers).
// DateTime → "2026-12-11T09:30:00", DateOnly → "2026-12-11".

/** Every endpoint except the attendance template download returns this. */
export interface ApiResponse<T> {
  success: boolean;
  message: string | null;
  errors: string[] | null;
  /** null when `success` is false. */
  data: T | null;
}

export interface PaginatedResult<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

/** ISO date-time string from a C# DateTime, e.g. "2026-12-11T09:30:00". */
export type IsoDateTime = string;
/** ISO date string from a C# DateOnly, e.g. "2026-12-11". */
export type IsoDate = string;

/**
 * Marks fields the UI reads but the backend DTO never returns, so they are always
 * `undefined` at runtime. Used only in feature-local view types, never in the
 * DTO interfaces, so every use is a visible, greppable contract mismatch.
 * The full list is in hr-portal/docs/contract-mismatches.md.
 */
export type NotInContract<K extends string> = { readonly [P in K]?: never };
