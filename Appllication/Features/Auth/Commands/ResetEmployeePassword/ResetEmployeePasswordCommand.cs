using Appllication.Common;
using MediatR;

namespace Appllication.Features.Auth.Commands.ResetEmployeePassword
{
    /// <summary>HR sets a new password for an employee (forgotten password or locked out).</summary>
    public record ResetEmployeePasswordCommand(int EmployeeId, string NewPassword)
        : IRequest<ApiResponse<string>>;

    public record ResetEmployeePasswordDto(int EmployeeId, string NewPassword);
}
