using FluentValidation;

namespace Appllication.Features.Auth.Commands.ResetEmployeePassword
{
    public class ResetEmployeePasswordCommandValidator : AbstractValidator<ResetEmployeePasswordCommand>
    {
        public ResetEmployeePasswordCommandValidator()
        {
            RuleFor(x => x.EmployeeId).GreaterThan(0);

            // Same rules as the Identity options in Program.cs.
            RuleFor(x => x.NewPassword)
                .NotEmpty().WithMessage("New password is required.")
                .MinimumLength(8).WithMessage("New password must be at least 8 characters.")
                .Matches("[0-9]").WithMessage("New password must contain at least one digit.");
        }
    }
}
