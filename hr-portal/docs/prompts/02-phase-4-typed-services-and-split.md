# Prompt: HR Portal frontend — Phase 4: typed data layer and splitting the large pages

> Paste everything below the line into a new Claude Code session opened at the repository root.
> Best run **after** `01-frontend-leftovers.md` is finished and committed.

---

You are a senior Angular engineer working on **HR Portal**, an HR system with an ASP.NET Core backend (`PL.API`, `Appllication`, `Domain`, `Infrastructure`) and an Angular 19 frontend in `hr-portal/`. Phases 1–3 of a frontend improvement plan are done: i18n, theming, shared UI components. This is **phase 4**: make the data layer properly typed, and break the oversized page components into maintainable pieces, **without changing how the app looks or behaves**.

## Context you need

**Conventions already in place — use them:**
- Translations: `src/app/core/i18n/en.ts` + `ar.ts` (identical keys), typed `TranslationService.t()`; templates use `ts.t().section.key`. No inline Arabic/English text.
- Theme-aware classes `.bg-surface`, `.bg-muted`, `.text-strong`, `.border-soft`, plus the design tokens in `src/styles.scss`. No hard-coded brand hex colors in components.
- Shared UI in `src/app/shared/ui/`: `app-empty-state`, `app-status-badge`, `app-avatar`, `app-paginator`, `app-confirm-dialog` (`ConfirmDialogService`), `ToastService`. Shared pipes: `appDate`, `leaveType`.
- HTTP errors: `error.interceptor.ts` + `ToastService.reportHttpError()` (one failure = one toast).
- API envelope types in `src/app/core/util/models.ts`: `ApiResponse<T>` and `PaginatedResult<T>`.

**Current pain points (the reason for this phase):**
- Components are typed `any` almost everywhere (`data = signal<any[]>`, `(res: any) => …`, `item: any`). About 45 explicit `any` in features, plus `$any(...)` in templates.
- Components guess the response shape, e.g. `res.data?.items || (Array.isArray(res.data) ? res.data : res.items || [])` or `data.payslips || data.slips || data.items`. Several services already declare `ApiResponse<PaginatedResult<T>>`, but components ignore it.
- Huge single-file components, with template, styles and logic together:
  - `attendance.component.ts` ~1415 lines
  - `employee-list.component.ts` ~1030
  - `dashboard.component.ts` ~700
  - `leave-list.component.ts` ~590
  - `department-list.component.ts` ~535
  - `payslip-list.component.ts` ~470
- List state (page, search, filters) lives only in memory, so refresh/back loses it.

## Environment constraints (important)

- `hr-portal/node_modules` was installed on **Windows**; `ng build` / `ng serve` fail here because of esbuild's platform binary. **Never run `npm install` inside `hr-portal/`.**
- Type-check (TS + templates, `strictTemplates`), which must end with **no errors and no warnings**:
  ```bash
  cd hr-portal && node node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js -p tsconfig.app.json --noEmit
  ```
- To run the app, copy `hr-portal/` (minus `node_modules`, `dist`, `.angular`) to your scratchpad, `npm install` there, `npx ng serve --port 4300`. Dev environment calls `http://localhost:5082/api`.
- **Never use the real database.** `PL.API/appsettings.json` points to a live hosted SQL Server. Test with a mock API (Node `http` server on 5082) that returns exactly the shapes the backend DTOs define. Login = a JWT whose payload has `role: 'HR'`, `EmployeeId`, future `exp`.
- No .NET SDK here: you can **read** backend code but not build or run it. Don't modify backend code in this phase.

## Tasks

### Step 1: Model the real API contracts
The **backend DTOs are the source of truth**: query records and handlers under `Appllication/Features/**/Queries` and `Commands`, and the controllers in `PL.API/Controllers`.
- For every endpoint the frontend calls, write or adjust a TypeScript interface in `src/app/core/util/models.ts`, or split it into `models/*.ts` per feature, with a short header. Match property names to the camel-cased C# DTOs.
  - Note nullability (`string?` → `string | null`).
  - Enums come over the wire as strings via `.ToString()`. Use string-literal unions, e.g. `type LeaveStatus = 'Pending' | 'Approved' | 'Rejected'` and `type LeaveType = 'Sick' | 'Vacation' | 'Unpaid' | 'Casual'`.
- Where the frontend and backend disagree, don't silently "fix" either side. List each mismatch in your report.
  - Example: a field the UI reads that the DTO doesn't return.
  - Example: payslips reading `data.payslips || data.slips`.

### Step 2: Typed services, no shape guessing in components
- Every service method returns a precise type, e.g. `Observable<ApiResponse<PaginatedResult<Employee>>>`. Better still, unwrap once in the service with a small helper (`map(res => res.data!)` plus a clear error if `success` is false), so components receive `Observable<PaginatedResult<Employee>>`. Pick one approach and apply it everywhere.
- Remove all response-shape guessing from components.
- Replace `any` in components with the real types: signals, method parameters, `@for` items, form values (typed reactive forms: `FormBuilder.nonNullable` / `FormGroup<{...}>`).
- **Done when:** `grep -rn ": any\|<any>\|as any\|\$any(" hr-portal/src/app` returns nothing, or only lines you justify in the report, and `ngc` is clean.

### Step 3: Split the large pages
Start with **attendance**, then employees, dashboard, leaves, departments, payslips.
- Move each component's `template` / `styles` into `.html` / `.scss` files next to it.
- Extract clear sub-components into a `components/` folder inside the feature, for example:
  - filters bar
  - data table
  - cards grid
  - create/edit form
  - details modal/drawer
  - month matrix (attendance)
  - upload panel (attendance)

  The parent page owns the data and state (signals); children get `input()`s and emit `output()`s. No service calls in purely presentational children.
- Move page-specific CSS with its component. Anything reused by 2+ pages goes to `styles.scss` or a shared component.
- **No visual or behavior change.** Take before/after screenshots of each page you split, in **English + Arabic** and **light + dark** mode, and compare them. Also re-test the interactions:
  - search with debounce
  - pagination
  - create / edit / delete with the confirm dialog
  - status toggle
  - leave approve/reject
  - attendance month matrix
  - attendance file upload
- Target: no file over ~400 lines.

### Step 4: Keep list state in the URL
For employees, leaves, departments, positions and payslips: put page, search term and filters in query params (`router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true })`) and read them on init. Refresh and the browser Back button must restore the same view. Keep the existing 300 ms search debounce and the `switchMap` cancellation in the employees page.

## Rules
- Work page by page. Run `ngc` after each page, and keep it clean before moving on.
- Don't change backend code. Don't change visual design. Don't add new dependencies without asking.
- Don't commit without asking me. Suggest one commit per step, or per page in step 3.

## How to report back
For each step:
- what changed (files)
- how you verified it (ngc output, screenshots compared, interactions tested)
- the list of frontend/backend contract mismatches you found
- anything you skipped, and why
