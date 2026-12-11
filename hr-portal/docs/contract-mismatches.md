# Frontend ↔ backend contract mismatches

The backend DTOs (`Appllication/Features/**`) are the source of truth; the
TypeScript models in `src/app/core/models/` follow them. This file lists the
places where the UI and the API still disagree. Each one is marked in the code
with a `CONTRACT MISMATCH` comment (`grep -rn "CONTRACT MISMATCH" src/app`).

## Open

| # | Where | Mismatch | Effect today |
|---|---|---|---|
| 2 | Positions (`GetAllPositionsDto`) | No `departmentId` in the DTO. | Editing a position can't preselect its department; the employee form can't filter positions by department and lists them all. |
| 3 | Employee timesheet (`GetAttendanceByEmployeeDto`) | No `lateMinutes` in the DTO. | The "late" column of the timesheet always shows "-". |
| 4 | Employee payslips (`PayrollSlip`) | No employee, department or position fields. | The page labels the rows with the signed-in user's name. |
| 5 | Run payroll (`RunPayrollDto`) | The UI sends only `{ month, year }`. | Working days use the server default (22). |

## Fixed

- Leave submit sent `leaveType` as a name while the API only took numbers; the API now has a string-enum converter.

## Fixed in the UI (phase 4)

- The attendance employee picker read `firstName`/`lastName`; it now uses `name`.
- The payslips employee count read `totalEmployees`; it now uses `payslipsCount`.
- Attendance status checks against numeric codes were removed: responses carry status names.
