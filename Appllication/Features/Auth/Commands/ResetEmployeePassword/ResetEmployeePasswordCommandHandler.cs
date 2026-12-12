using Appllication.Common;
using Appllication.Common.Interfaces;
using MediatR;

namespace Appllication.Features.Auth.Commands.ResetEmployeePassword
{
    public class ResetEmployeePasswordCommandHandler
        : IRequestHandler<ResetEmployeePasswordCommand, ApiResponse<string>>
    {
        private readonly IIdentityService _identityService;

        public ResetEmployeePasswordCommandHandler(IIdentityService identityService)
        {
            _identityService = identityService;
        }

        public async Task<ApiResponse<string>> Handle(
            ResetEmployeePasswordCommand request, CancellationToken cancellationToken)
        {
            await _identityService.ResetEmployeePasswordAsync(request.EmployeeId, request.NewPassword);
            return ApiResponse<string>.Ok("Password reset", "Password reset successfully");
        }
    }
}
