using Appllication.Common;
using Appllication.Common.Exceptions;
using Appllication.Common.Interfaces;
using Domain.Interfaces;
using MediatR;

namespace Appllication.Features.Employee.Commands.UpdateEmployee
{
    public class UpdateEmployeeCommandHandler
        : IRequestHandler<UpdateEmployeeCommand, ApiResponse<string>>
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IIdentityService _identityService;

        public UpdateEmployeeCommandHandler(IUnitOfWork unitOfWork, IIdentityService identityService)
        {
            _unitOfWork = unitOfWork;
            _identityService = identityService;
        }

        public async Task<ApiResponse<string>> Handle(
            UpdateEmployeeCommand request, CancellationToken cancellationToken)
        {
            return await _unitOfWork.ExecuteInTransactionAsync(async () =>
            {
                var repo = _unitOfWork.GetRepository<Domain.Entities.Employee>();

                var employee = await repo.GetByIdAsync(request.Id, cancellationToken);
                if (employee is null)
                    throw new NotFoundException(nameof(Domain.Entities.Employee), request.Id);

                // Check duplicate email (exclude self)
                var emailTaken = await repo.AnyAsync(
                    e => e.Email == request.Email && e.Id != request.Id, cancellationToken);

                if (emailTaken)
                    throw new ConflictException($"Another employee already uses the email '{request.Email}'.");

                // Validate that Department exists
                var deptRepo = _unitOfWork.GetRepository<Domain.Entities.Department>();
                var deptExists = await deptRepo.AnyAsync(
                    d => d.Id == request.DepartmentId, cancellationToken);

                if (!deptExists)
                    throw new NotFoundException(nameof(Domain.Entities.Department), request.DepartmentId);

                // Validate that Position exists
                var posRepo = _unitOfWork.GetRepository<Domain.Entities.Position>();
                var posExists = await posRepo.AnyAsync(
                    p => p.Id == request.PositionId, cancellationToken);

                if (!posExists)
                    throw new NotFoundException(nameof(Domain.Entities.Position), request.PositionId);

                // Prevent self-management
                if (request.ManagerId.HasValue && request.ManagerId.Value == request.Id)
                    throw new BadRequestException("An employee cannot be their own manager.");

                // Validate Manager if provided
                if (request.ManagerId.HasValue)
                {
                    var managerExists = await repo.AnyAsync(
                        e => e.Id == request.ManagerId.Value, cancellationToken);

                    if (!managerExists)
                        throw new NotFoundException("Manager", request.ManagerId.Value);
                }

                string oldEmail = employee.Email;
                // Ordinal so a casing-only change is also copied to the login account.
                bool emailChanged = !string.Equals(oldEmail, request.Email, StringComparison.Ordinal);

                employee.Name = request.Name;
                employee.Email = request.Email;
                employee.Phone = request.Phone;
                employee.Address = request.Address;
                employee.HireDate = request.HireDate;
                if (request.IsActive.HasValue)
                {
                    employee.IsActive = request.IsActive.Value;
                }
                employee.PositionId = request.PositionId;
                employee.DepartmentId = request.DepartmentId;
                employee.ManagerId = request.ManagerId;

                repo.Update(employee);
                await _unitOfWork.CompleteAsync(cancellationToken);

                // Synchronize Identity account if email changed
                if (emailChanged)
                {
                    await _identityService.UpdateUserEmailAsync(employee.Id, oldEmail, request.Email);
                }

                return ApiResponse<string>.Ok("Updated", "Employee updated successfully");
            });
        }
    }
}
