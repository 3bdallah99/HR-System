import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';

/**
 * List pages keep their page, search and filters in the query string, so a refresh
 * or Back/Forward brings the same view back.
 *
 * Writes replace the current history entry (typing in a search box must not add one
 * entry per keystroke). Empty values are dropped from the URL: pass '' or null for a
 * default, e.g. null for page 1.
 */
export function writeListState(
  router: Router,
  route: ActivatedRoute,
  state: Record<string, string | number | null | undefined>
): void {
  const queryParams: Params = {};
  for (const [key, value] of Object.entries(state)) {
    queryParams[key] = value === '' || value === undefined ? null : value;
  }
  router.navigate([], { relativeTo: route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
}

/** A positive integer query param, or null when it is missing or not one. */
export function paramInt(params: ParamMap, key: string): number | null {
  const raw = params.get(key);
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** A string query param, '' when missing. */
export function paramStr(params: ParamMap, key: string): string {
  return params.get(key) ?? '';
}

/** A query param that must be one of `allowed`, '' otherwise. */
export function paramOneOf<T extends string>(params: ParamMap, key: string, allowed: readonly T[]): T | '' {
  const raw = params.get(key);
  return raw !== null && (allowed as readonly string[]).includes(raw) ? (raw as T) : '';
}
