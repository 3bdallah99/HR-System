using Appllication.Common;
using Appllication.Common.Exceptions;
using Appllication.Common.Interfaces;
using Domain.Entities;
using Domain.Interfaces;
using MediatR;

namespace Appllication.Features.Employee.Commands.DeleteEmployee
{
    /// <summary>
    /// Deletes an employee with everything that only describes them: leave balances,
    /// leave requests and the login account (attendance and the salary structure go by
    /// cascade). Refused when the employee has payroll or performance-review history,
    /// which must be kept: deactivate those employees instead.
    /// </summary>
    public class DeleteEmployeeCommandHandler
        : IRequestHandler<DeleteEmployeeCommand, ApiResponse<string>>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IIdentityService _identityService;

        public DeleteEmployeeCommandHandler(IUnitOfWork unitOfWork, IIdentityService identityService)
        {
            _unitOfWork = unitOfWork;
            _identityService = identityService;
        }

        public async Task<ApiResponse<string>> Handle(
            DeleteEmployeeCommand request, CancellationToken cancellationToken)
        {
            return await _unitOfWork.ExecuteInTransactionAsync(async () =>
            {
                var repo = _unitOfWork.GetRepository<Domain.Entities.Employee>();

                var employee = await repo.GetByIdAsync(request.Id, cancellationToken);
                if (employee is null)
                    throw new NotFoundException(nameof(Domain.Entities.Employee), request.Id);

                // Check if this employee is a manager for others
                var hasSubordinates = await repo.AnyAsync(
                    e => e.ManagerId == request.Id, cancellationToken);

                if (hasSubordinates)
                    throw new ConflictException(
                        "Cannot delete this employee because they manage other employees. " +
                        "Reassign their subordinates first.");

                // Payroll and reviews are records that must survive the employee.
                var hasPayroll = await _unitOfWork.GetRepository<Domain.Entities.Payroll>()
                    .AnyAsync(p => p.EmployeeId == request.Id, cancellationToken);
                var hasReviews = await _unitOfWork.GetRepository<PerformanceReviews>()
                    .AnyAsync(r => r.EmployeeId == request.Id || r.ReviewerEmployeeId == request.Id, cancellationToken);

                if (hasPayroll || hasReviews)
                    throw new ConflictException(
                        "Cannot delete this employee because they have payroll or performance-review records. " +
                        "Deactivate the employee instead.");

                var balanceRepo = _unitOfWork.GetRepository<LeaveBalance>();
                foreach (var balance in await balanceRepo.FindAsync(b => b.EmployeeId == request.Id, cancellationToken))
                    balanceRepo.Remove(balance);

                var leaveRepo = _unitOfWork.GetRepository<LeaveRequest>();
                foreach (var leave in await leaveRepo.FindAsync(l => l.EmployeeId == request.Id, cancellationToken))
                    leaveRepo.Remove(leave);

                // Requests this employee approved or rejected stay, without the reviewer.
                foreach (var reviewed in await leaveRepo.FindAsync(
                             l => l.ReviewedByEmployeeId == request.Id && l.EmployeeId != request.Id, cancellationToken))
                {
                    reviewed.ReviewedByEmployeeId = null;
                    leaveRepo.Update(reviewed);
                }

                // The login account references the employee (AspNetUsers.EmployeeId), so it
                // goes first. Same transaction: if the employee delete fails, the account stays.
                await _identityService.DeleteUserForEmployeeAsync(request.Id);

                repo.Remove(employee);
                await _unitOfWork.CompleteAsync(cancellationToken);

                return ApiResponse<string>.Ok("Deleted", "Employee deleted successfully");
            });
        }
    }
}
