using Appllication.Common.Interfaces;
using Appllication.Features.Auth.Commands.ResetEmployeePassword;
using Moq;
using System.Threading;
using System.Threading.Tasks;
using Xunit;

namespace Appllication.Tests.Features
{
    public class ResetEmployeePasswordTests
    {
        private readonly ResetEmployeePasswordCommandValidator _validator = new();

        [Theory]
        [InlineData("")]
        [InlineData("short1")]       // under 8 characters
        [InlineData("nodigitshere")] // no digit
        public void Validator_rejects_weak_passwords(string password)
        {
            var result = _validator.Validate(new ResetEmployeePasswordCommand(1, password));
            Assert.False(result.IsValid);
        }

        [Fact]
        public void Validator_rejects_missing_employee()
        {
            var result = _validator.Validate(new ResetEmployeePasswordCommand(0, "NewPass123"));
            Assert.False(result.IsValid);
        }

        [Fact]
        public void Validator_accepts_a_valid_password()
        {
            var result = _validator.Validate(new ResetEmployeePasswordCommand(1, "NewPass123"));
            Assert.True(result.IsValid);
        }

        [Fact]
        public async Task Handler_resets_the_given_employee()
        {
            var identity = new Mock<IIdentityService>();
            var handler = new ResetEmployeePasswordCommandHandler(identity.Object);

            var response = await handler.Handle(new ResetEmployeePasswordCommand(7, "NewPass123"), CancellationToken.None);

            Assert.True(response.Success);
            identity.Verify(s => s.ResetEmployeePasswordAsync(7, "NewPass123"), Times.Once);
        }
    }
}
