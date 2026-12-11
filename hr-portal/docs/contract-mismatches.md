# Frontend ↔ backend contract mismatches

The backend DTOs (`Appllication/Features/**`) are the source of truth; the
TypeScript models in `src/app/core/models/` follow them. This file lists the
places where the UI and the API still disagree. Each one is marked in the code
with a `CONTRACT MISMATCH` comment (`grep -rn "CONTRACT MISMATCH" src/app`).

## Open

| # | Where | Mismatch | Effect today |
|---|---|---|---|
| 1 | Leave submit (`core/models/leave.ts`, `SubmitLeaveDto`) | The UI sends `leaveType` as a name (`"Sick"`). The API has no string-enum converter, so it expects the number (`LeaveTypeCode`). | Submitting a leave request is likely to fail with 400. |
| 2 | Positions (`GetAllPositionsDto`) | No `departmentId` in the DTO. | Editing a position can't preselect its department; the employee form can't filter positions by department and lists them all. |
| 3 | Employee timesheet (`GetAttendanceByEmployeeDto`) | No `lateMinutes` in the DTO. | The "late" column of the timesheet always shows "-". |
| 4 | Employee payslips (`PayrollSlip`) | No employee, department or position fields. | The page labels the rows with the signed-in user's name. |
| 5 | Run payroll (`RunPayrollDto`) | The UI sends only `{ month, year }`. | Working days use the server default (22). |

## Fixed in the UI (phase 4)

- The attendance employee picker read `firstName`/`lastName`; it now uses `name`.
- The payslips employee count read `totalEmployees`; it now uses `payslipsCount`.
- Attendance status checks against numeric codes were removed: responses carry status names.
