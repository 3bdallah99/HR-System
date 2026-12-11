# Prompt: HR Portal frontend — finish the leftovers from phases 1–3

> Paste everything below the line into a new Claude Code session opened at the repository root.

---

You are a senior Angular / UI engineer working on **HR Portal**, an HR system with an ASP.NET Core backend and an Angular 19 frontend in `hr-portal/`. Three improvement phases were just completed on the frontend. Your job is to close the specific gaps those phases left. Do **not** start new redesign work beyond what is listed here.

## Context you need

**Stack.** Angular 19 (standalone components, signals, new control flow `@if/@for`), Bootstrap 5.3, Font Awesome, SCSS. The UI supports English and Arabic (RTL) and light/dark themes.

**What phases 1–3 already established — follow these conventions, don't reinvent them:**
- **Translations:** every UI string lives in `src/app/core/i18n/en.ts` and `ar.ts` (same 540+ keys in both). `TranslationService.t()` is typed (`computed<TranslationKeys>`), so a wrong key is a compile error. In templates use `ts.t().section.key`; never write `isRtl() ? 'عربي' : 'English'`. Both files must keep identical keys.
- **Theme:** `ThemeService` is the single source of truth; it sets `data-theme` and `data-bs-theme` on `<html>`. Theme-aware utility classes in `src/styles.scss`: `.bg-surface`, `.bg-muted`, `.text-strong`, `.border-soft`. Do not use Bootstrap's `bg-white`, `bg-light`, `text-dark` (fixed light colors) except `text-dark` on a fixed yellow/blue background.
- **Shared UI** (`src/app/shared/ui/`): `app-empty-state`, `app-status-badge`, `app-avatar` (+ `initialsOf`, `avatarGradient`), `app-paginator`, `app-confirm-dialog` (via `ConfirmDialogService.confirm()`), toasts via `ToastService`.
- **Shared pipes** (`src/app/shared/pipes/`): `appDate` (date in the UI language, use instead of `date`), `leaveType` (translated leave type).
- **Errors:** `error.interceptor.ts` + `ToastService.reportHttpError()` merge the interceptor's toast with the page's own error toast, so one failure = one toast.

**Current state of the repo:** phases 1–3 may still be **uncommitted** on `master`. Run `git status` first. Never discard, stash or reset existing changes. If they are uncommitted, ask me whether to commit them before you start.

## Environment constraints (important)

- `hr-portal/node_modules` was installed on **Windows**; `ng build` / `ng serve` fail on this Linux machine because of esbuild's platform binary. **Do not run `npm install` inside `hr-portal/`.** That would replace the Windows binaries.
- To **type-check** (TypeScript + templates with `strictTemplates`):
  ```bash
  cd hr-portal && node node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js -p tsconfig.app.json --noEmit
  ```
  This must finish with **no errors and no warnings**.
- To **run the app**, copy `hr-portal/` (without `node_modules`, `dist`, `.angular`) to your scratchpad, run `npm install` there, and `npx ng serve --port 4300`. The dev environment calls `http://localhost:5082/api`.
- **Never point the app at the real database.** `PL.API/appsettings.json` contains a live hosted SQL Server connection. Test against a small mock API (a Node `http` server on port 5082) that returns the backend's `ApiResponse<T>` / `PaginatedResult<T>` shapes from `src/app/core/util/models.ts`. Login: return a JWT whose payload has `role: 'HR'`, `EmployeeId`, and a future `exp` (signature isn't checked client-side).
- There is no .NET SDK on this machine, so backend code can't be compiled or tested here.

## Tasks

### 1. Consolidate the dark-mode CSS in `src/styles.scss`
There are three overlapping `[data-theme='dark']` override blocks (look for "Bootstrap Dark Mode Overrides", "UI Polish for Dark Mode", and "COMPREHENSIVE DARK MODE & THEME SYSTEM OVERRIDES"). They redefine the same selectors (cards, tables, forms, `.btn-light`, `.text-muted`) with different hard-coded hex values and heavy `!important`.
- Merge them into **one** dark block whose effective result is visually the same as today. The later block currently wins for most selectors.
- Prefer tokens (`var(--bg-surface)`, `var(--border-color)`, `var(--text-primary)` …) over hex, and drop `!important` wherever it isn't needed to beat Bootstrap.
- **Done when:** before/after screenshots of every page (dashboard, employees in table + cards view + details modal, departments, positions, leaves + details modal, leave balances, attendance, payroll run, payslips, salary structures + form, settings, login) in **dark** mode look the same, and light mode is unchanged. Take the "before" screenshots first.

### 2. Real error state instead of a misleading empty state
When a list request fails (e.g. server down), pages show "No employees found", which suggests there is no data.
- Add an error variant to `app-empty-state` (or a small `app-error-state`) with a translated message and a **Retry** button that re-runs the load.
- Each list page needs a `loadError` signal that is set in its error handler and cleared on a new load. Show the error state instead of the empty state when it is set.
- Pages: employees, departments, positions, leaves, leave balances, payslips, salary structures, attendance.
- **Done when:** with the mock stopped, each page shows the error state with a working Retry (start the mock, click Retry → data appears), and still only one toast.

### 3. Translation clean-up
- Several keys were auto-generated from English text and have poor names (e.g. `employees.fillInTheBasic`, `employees.manageAndViewAll`, `leaves.areYouSureYou`). Rename unclear keys in **both** `en.ts` and `ar.ts` and all usages; the typed `t()` will catch any you miss.
- Remove keys that are no longer used anywhere (e.g. `employees.showingPage`, `employees.of`, `employees.prev` after the paginator change). Verify each with a search before deleting.
- `src/app/shared/pipes/translate.pipe.ts` is not used by any template. Delete it, unless you find a usage.
- **Done when:** `ngc` is clean and en/ar still have identical key sets.

### 4. Lint and format baseline
`eslint.config.js`, `.prettierrc.json` and the `lint` / `format` npm scripts exist, but the packages were never installed and nothing was run.
- In your scratchpad copy, install and run `npm run lint`. Fix all **errors**; leave `no-explicit-any` **warnings** for phase 4. Report the warning count.
- Run Prettier on the real `hr-portal/src` as a **separate, formatting-only commit**, so it doesn't mix with logic changes. Ask me before committing.

### 5. Check the leave-type fix against the real API shape
The leave form now sends `Vacation | Sick | Casual | Unpaid` (the backend `LeaveType` enum); "Maternity" was removed because the backend doesn't support it. The backend returns `LeaveType.ToString()`.
- Confirm that every place that displays a leave type uses the `leaveType` pipe, including leave balances and both dashboards.
- Confirm that leave balances (`SetLeaveBalance`) and any filters use the same enum values.
- Tell me if anything still sends `Annual` or `Maternity`.

## Out of scope
Don't change backend code, don't add a pagination bar to the attendance page (it shows a full day at once by design), and don't restyle the login page.

## How to report back
When done, give me a short summary per task: what changed (files), what you verified and how (screenshots, ngc output, lint counts), and anything you could not do or decided against, with the reason. Don't commit without asking me.
