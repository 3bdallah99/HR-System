using Appllication.Common;
using Appllication.Common.Exceptions;
using Domain.Entities;
using Domain.Enums;
using Domain.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Appllication.Features.Payroll.Commands.RunPayroll
{
    public class RunPayrollCommandHandler
        : IRequestHandler<RunPayrollCommand, ApiResponse<RunPayrollResultDto>>
    {
        private readonly IUnitOfWork _unitOfWork;

        // Monthly tardiness allowance before deductions kick in (minutes)
        private const int TardinessAllowanceMinutes = 60;

        // Length of the clinic's daily shift (the attendance sheet counts 10 hours a day)
        public const int ShiftHours = 10;

        public RunPayrollCommandHandler(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        public async Task<ApiResponse<RunPayrollResultDto>> Handle(
            RunPayrollCommand request, CancellationToken cancellationToken)
        {
            // Build the list of employees to process
            var empQuery = _unitOfWork
                .GetRepository<Domain.Entities.Employee>()
                .GetQueryable()
                .AsNoTracking()
                .Where(e => e.IsActive);

            if (request.EmployeeId.HasValue)
                empQuery = empQuery.Where(e => e.Id == request.EmployeeId.Value);
            else if (request.DepartmentId.HasValue)
                empQuery = empQuery.Where(e => e.DepartmentId == request.DepartmentId.Value);

            var employees = await empQuery
                .Select(e => new { e.Id, e.Position.BaseSalary, e.HireDate })
                .ToListAsync(cancellationToken);

            if (!employees.Any())
                throw new NotFoundException("No active employees found matching the criteria.");

            // Date boundaries for this payroll cycle (26th of previous month to 25th of current month)
            var monthEnd   = new DateTime(request.Year, request.Month, 25);
            var monthStart = monthEnd.AddMonths(-1).AddDays(1);

            // Working days in this cycle: every day except the weekly day off (Friday),
            // unless HR gave a number. September 2026 (26 Aug - 25 Sep) has 26.
            int workingDays = request.WorkingDaysInMonth ?? CountWorkingDays(monthStart, monthEnd);

            var payrollRepo   = _unitOfWork.GetRepository<Domain.Entities.Payroll>();
            var salaryRepo    = _unitOfWork.GetRepository<SalaryStructure>();
            var attRepo       = _unitOfWork.GetRepository<Domain.Entities.AttendanceRecord>();
            var leaveRepo     = _unitOfWork.GetRepository<Domain.Entities.LeaveRequest>();

            var empIds = employees.Select(e => e.Id).Distinct().ToList();

            // ─── 4 Bulk Pre-fetch Queries (eliminating 5N+1 bottleneck) ───────
            // 1. Existing payroll records for recalculation / update
            var existingPayrolls = await payrollRepo.GetQueryable()
                .Where(p => p.Month == request.Month &&
                            p.Year == request.Year &&
                            empIds.Contains(p.EmployeeId))
                .ToListAsync(cancellationToken);
            var existingPayrollsMap = existingPayrolls.ToDictionary(p => p.EmployeeId);

            // 2. Salary structures for all target employees
            var salaryStructures = await salaryRepo.GetQueryable()
                .AsNoTracking()
                .Where(s => empIds.Contains(s.EmployeeId))
                .ToListAsync(cancellationToken);
            var salaryStructuresMap = salaryStructures.ToDictionary(s => s.EmployeeId);

            // 3. Attendance records within payroll cycle boundaries for present days, tardiness, and absences
            var attendanceRecords = await attRepo.GetQueryable()
                .AsNoTracking()
                .Where(ar => empIds.Contains(ar.EmployeeId) &&
                             ar.Date >= monthStart &&
                             ar.Date <= monthEnd)
                .Select(ar => new { ar.EmployeeId, ar.Date, ar.Status, ar.LateMinutes })
                .ToListAsync(cancellationToken);

            var attendanceByEmp = attendanceRecords
                .GroupBy(ar => ar.EmployeeId)
                .ToDictionary(
                    g => g.Key,
                    g => new
                    {
                        DaysPresent = g.Count(ar => ar.Status == AttendanceStatus.Present || ar.Status == AttendanceStatus.Late),
                        TotalLateMinutes = g.Where(ar => ar.Status == AttendanceStatus.Late).Sum(ar => ar.LateMinutes),
                        AbsentDates = g.Where(ar => ar.Status == AttendanceStatus.Absent).Select(ar => ar.Date.Date).Distinct().ToList(),
                        LeaveDates = g.Where(ar => ar.Status == AttendanceStatus.OnLeave).Select(ar => ar.Date.Date).Distinct().ToList(),
                        RecordedDates = g.Select(ar => ar.Date.Date).ToHashSet()
                    });

            // 4. Approved leave requests overlapping this month
            var approvedLeaves = await leaveRepo.GetQueryable()
                .AsNoTracking()
                .Where(l => empIds.Contains(l.EmployeeId) &&
                            l.Status == LeaveStatus.Approved &&
                            l.StartDate <= monthEnd &&
                            l.EndDate >= monthStart)
                .Select(l => new { l.EmployeeId, l.StartDate, l.EndDate })
                .ToListAsync(cancellationToken);

            var approvedLeavesMap = approvedLeaves
                .GroupBy(l => l.EmployeeId)
                .ToDictionary(g => g.Key, g => g.ToList());

            int     processedCount = 0;
            int     skippedCount   = 0;
            decimal totalNetPay    = 0;
            var     paymentDate    = DateTime.UtcNow;

            foreach (var emp in employees)
            {
                // Load salary structure from pre-fetched map (fallback to Position.BaseSalary if not set)
                if (!salaryStructuresMap.TryGetValue(emp.Id, out var structure) || structure is null)
                {
                    structure = new SalaryStructure
                    {
                        EmployeeId = emp.Id,
                        BasicSalary = emp.BaseSalary
                    };
                }

                // ─── Earnings ─────────────────────────────────────────
                decimal grossPay = structure.BasicSalary
                                 + structure.HousingAllowance
                                 + structure.TransportationAllowance
                                 + structure.MealAllowance
                                 + structure.OtherAllowances
                                 + structure.OvertimePay;

                // ─── Attendance ───────────────────────────────────────
                int daysPresent = 0;
                int totalLateMinutes = 0;
                var absentDates = new List<DateTime>();
                var sheetLeaveDates = new List<DateTime>();
                var recordedDates = new HashSet<DateTime>();
                if (attendanceByEmp.TryGetValue(emp.Id, out var attSummary))
                {
                    daysPresent = attSummary.DaysPresent;
                    totalLateMinutes = attSummary.TotalLateMinutes;
                    absentDates = attSummary.AbsentDates;
                    sheetLeaveDates = attSummary.LeaveDates;
                    recordedDates = attSummary.RecordedDates;
                }

                // A working day with no record at all is an absence too, counted from the
                // hire date and never for days that have not happened yet.
                absentDates.AddRange(UnrecordedWorkingDays(
                    monthStart, monthEnd, emp.HireDate, DateTime.UtcNow.Date, recordedDates));

                int approvedLeaveDays = 0;
                bool hasLeaves = approvedLeavesMap.TryGetValue(emp.Id, out var empLeaves);
                if (hasLeaves && empLeaves != null)
                {
                    approvedLeaveDays = empLeaves.Sum(l =>
                    {
                        var start = l.StartDate.Date < monthStart.Date ? monthStart.Date : l.StartDate.Date;
                        var end   = l.EndDate.Date   > monthEnd.Date   ? monthEnd.Date   : l.EndDate.Date;
                        return Math.Max(0, (end - start).Days + 1);
                    });
                }

                // Leave days recorded in the attendance sheet, unless a leave request already covers them.
                approvedLeaveDays += sheetLeaveDates.Count(d =>
                    !(hasLeaves && empLeaves != null && empLeaves.Any(l => d >= l.StartDate.Date && d <= l.EndDate.Date)));

                // DaysAbsent is based on recorded AttendanceStatus.Absent records within the payroll cycle (26th to 25th),
                // excluding any absent day that falls within an approved leave request (LeaveStatus.Approved).
                int daysAbsent = 0;
                if (absentDates.Count > 0)
                {
                    if (hasLeaves && empLeaves != null && empLeaves.Count > 0)
                    {
                        daysAbsent = absentDates.Count(absDate =>
                            !empLeaves.Any(l => absDate >= l.StartDate.Date && absDate <= l.EndDate.Date));
                    }
                    else
                    {
                        daysAbsent = absentDates.Count;
                    }
                }

                // ─── Absence deduction ────────────────────────────────
                // An employee cannot miss more working days than the working days scheduled in this cycle
                int maxPossibleAbsentDays = Math.Max(0, workingDays - daysPresent);
                int effectiveAbsentDays   = Math.Min(daysAbsent, maxPossibleAbsentDays);

                decimal dailyRate        = workingDays > 0 ? structure.BasicSalary / workingDays : 0m;
                decimal absenceDeduction = Math.Min(Math.Round(dailyRate * effectiveAbsentDays, 2), structure.BasicSalary);

                // ─── Tardiness deduction ──────────────────────────────
                int deductibleMinutes = Math.Max(0, totalLateMinutes - TardinessAllowanceMinutes);

                // Per-minute rate = BasicSalary / (WorkingDays × 10-hour shift × 60 minutes)
                decimal perMinuteRate      = workingDays > 0 ? structure.BasicSalary / (workingDays * ShiftHours * 60) : 0m;
                decimal tardinessDeduction = Math.Round(perMinuteRate * deductibleMinutes, 2);

                // ─── Fixed deductions ─────────────────────────────────
                decimal totalDeductions = absenceDeduction
                                        + tardinessDeduction
                                        + structure.SocialInsurance
                                        + structure.TaxAmount
                                        + structure.OtherDeductions;

                decimal netPay = Math.Max(0m, Math.Round(grossPay - totalDeductions, 2));

                // ─── Idempotent Upsert (Recalculate or Create) ─────────
                if (existingPayrollsMap.TryGetValue(emp.Id, out var existingPayroll))
                {
                    // Recalculate & update existing payroll record
                    existingPayroll.PaymentDate               = paymentDate;

                    existingPayroll.BasicSalary              = structure.BasicSalary;
                    existingPayroll.HousingAllowance         = structure.HousingAllowance;
                    existingPayroll.TransportationAllowance  = structure.TransportationAllowance;
                    existingPayroll.MealAllowance            = structure.MealAllowance;
                    existingPayroll.OtherAllowances          = structure.OtherAllowances;
                    existingPayroll.OvertimePay              = structure.OvertimePay;
                    existingPayroll.GrossPay                 = Math.Round(grossPay, 2);

                    existingPayroll.AbsenceDeduction         = absenceDeduction;
                    existingPayroll.TardinessDeductionMinutes = deductibleMinutes;
                    existingPayroll.TardinessDeduction       = tardinessDeduction;
                    existingPayroll.SocialInsurance          = structure.SocialInsurance;
                    existingPayroll.TaxAmount                = structure.TaxAmount;
                    existingPayroll.OtherDeductions          = structure.OtherDeductions;
                    existingPayroll.TotalDeductions          = Math.Round(totalDeductions, 2);

                    existingPayroll.NetPay                   = netPay;

                    existingPayroll.WorkingDaysInMonth       = workingDays;
                    existingPayroll.DaysPresent              = daysPresent;
                    existingPayroll.DaysAbsent               = effectiveAbsentDays;
                    existingPayroll.ApprovedLeaveDays        = approvedLeaveDays;
                    existingPayroll.TotalLateMinutes         = totalLateMinutes;

                    payrollRepo.Update(existingPayroll);
                }
                else
                {
                    var newPayroll = new Domain.Entities.Payroll
                    {
                        EmployeeId                = emp.Id,
                        Month                     = request.Month,
                        Year                      = request.Year,
                        PaymentDate               = paymentDate,

                        // Earnings snapshot
                        BasicSalary               = structure.BasicSalary,
                        HousingAllowance          = structure.HousingAllowance,
                        TransportationAllowance   = structure.TransportationAllowance,
                        MealAllowance             = structure.MealAllowance,
                        OtherAllowances           = structure.OtherAllowances,
                        OvertimePay               = structure.OvertimePay,
                        GrossPay                  = Math.Round(grossPay, 2),

                        // Deductions snapshot
                        AbsenceDeduction          = absenceDeduction,
                        TardinessDeductionMinutes = deductibleMinutes,
                        TardinessDeduction        = tardinessDeduction,
                        SocialInsurance           = structure.SocialInsurance,
                        TaxAmount                 = structure.TaxAmount,
                        OtherDeductions           = structure.OtherDeductions,
                        TotalDeductions           = Math.Round(totalDeductions, 2),

                        NetPay                    = netPay,

                        // Audit
                        WorkingDaysInMonth        = workingDays,
                        DaysPresent               = daysPresent,
                        DaysAbsent                = effectiveAbsentDays,
                        ApprovedLeaveDays         = approvedLeaveDays,
                        TotalLateMinutes          = totalLateMinutes
                    };

                    await payrollRepo.AddAsync(newPayroll, cancellationToken);
                }

                totalNetPay    += netPay;
                processedCount++;
            }

            await _unitOfWork.CompleteAsync(cancellationToken);

            return ApiResponse<RunPayrollResultDto>.Ok(
                new RunPayrollResultDto(processedCount, skippedCount, totalNetPay),
                $"Payroll run complete. Processed: {processedCount}, Skipped: {skippedCount}");
        }

        /// <summary>
        /// Working days (not Friday) in the cycle with no attendance record, from the hire
        /// date and up to <paramref name="today"/>.
        /// </summary>
        public static IEnumerable<DateTime> UnrecordedWorkingDays(
            DateTime cycleStart, DateTime cycleEnd, DateTime hireDate, DateTime today, ISet<DateTime> recordedDates)
        {
            var from = hireDate.Date > cycleStart.Date ? hireDate.Date : cycleStart.Date;
            var to = today.Date < cycleEnd.Date ? today.Date : cycleEnd.Date;
            for (var d = from; d <= to; d = d.AddDays(1))
                if (d.DayOfWeek != DayOfWeek.Friday && !recordedDates.Contains(d))
                    yield return d;
        }

        /// <summary>Days from <paramref name="start"/> to <paramref name="end"/> inclusive, Fridays excluded.</summary>
        public static int CountWorkingDays(DateTime start, DateTime end)
        {
            int days = 0;
            for (var d = start.Date; d <= end.Date; d = d.AddDays(1))
                if (d.DayOfWeek != DayOfWeek.Friday) days++;
            return days;
        }
    }
}
