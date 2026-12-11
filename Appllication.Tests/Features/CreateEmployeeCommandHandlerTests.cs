using Appllication.Common;
using Appllication.Common.Interfaces;
using Appllication.Features.Employee.Commands.CreateEmployee;
using Domain.Entities;
using Domain.Interfaces;
using Moq;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Linq.Expressions;
using System.Threading;
using System.Threading.Tasks;
using Xunit;

namespace Appllication.Tests.Features
{
    public class CreateEmployeeCommandHandlerTests
    {
        private readonly Mock<IUnitOfWork> _mockUow = new();
        private readonly Mock<IIdentityService> _mockIdentityService = new();
        private readonly Mock<IGenericRepository<Employee>> _mockEmpRepo = new();
        private readonly Mock<IGenericRepository<Department>> _mockDeptRepo = new();
        private readonly Mock<IGenericRepository<Position>> _mockPosRepo = new();
        private readonly CreateEmployeeCommandHandler _handler;
        private Employee? _added;

        public CreateEmployeeCommandHandlerTests()
        {
            _mockUow.Setup(u => u.GetRepository<Employee>()).Returns(_mockEmpRepo.Object);
            _mockUow.Setup(u => u.GetRepository<Department>()).Returns(_mockDeptRepo.Object);
            _mockUow.Setup(u => u.GetRepository<Position>()).Returns(_mockPosRepo.Object);
            _mockUow.Setup(u => u.ExecuteInTransactionAsync(It.IsAny<Func<Task<ApiResponse<int>>>>()))
                .Returns<Func<Task<ApiResponse<int>>>>(func => func());
            _mockUow.Setup(u => u.CompleteAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

            _mockEmpRepo.Setup(r => r.AnyAsync(It.IsAny<Expression<Func<Employee, bool>>>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync(false);
            _mockEmpRepo.Setup(r => r.AddAsync(It.IsAny<Employee>(), It.IsAny<CancellationToken>()))
                .Callback<Employee, CancellationToken>((e, _) => _added = e)
                .Returns(Task.CompletedTask);
            _mockDeptRepo.Setup(r => r.AnyAsync(It.IsAny<Expression<Func<Department, bool>>>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync(true);
            _mockPosRepo.Setup(r => r.AnyAsync(It.IsAny<Expression<Func<Position, bool>>>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync(true);
            _mockIdentityService.Setup(i => i.RegisterAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<int?>()))
                .ReturnsAsync("user-id");

            _handler = new CreateEmployeeCommandHandler(_mockUow.Object, _mockIdentityService.Object);
        }

        private static CreateEmployeeCommand Command(bool? isActive) => new(
            "Jane", "jane@company.com", "123", "Addr", DateTime.UtcNow, 1, 1, null, isActive);

        [Fact]
        public async Task Handle_WhenIsActiveFalse_CreatesInactiveEmployee()
        {
            await _handler.Handle(Command(false), CancellationToken.None);

            Assert.NotNull(_added);
            Assert.False(_added!.IsActive);
        }

        [Theory]
        [InlineData(null)]
        [InlineData(true)]
        public async Task Handle_WhenIsActiveNullOrTrue_CreatesActiveEmployee(bool? isActive)
        {
            await _handler.Handle(Command(isActive), CancellationToken.None);

            Assert.NotNull(_added);
            Assert.True(_added!.IsActive);
        }
    }
}
