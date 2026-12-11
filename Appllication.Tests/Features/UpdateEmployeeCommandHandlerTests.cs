using Appllication.Common.Exceptions;
using Appllication.Common.Interfaces;
using Appllication.Features.Employee.Commands.UpdateEmployee;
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
    public class UpdateEmployeeCommandHandlerTests
    {
        private readonly Mock<IUnitOfWork> _mockUow;
        private readonly Mock<IIdentityService> _mockIdentityService;
        private readonly Mock<IGenericRepository<Employee>> _mockEmpRepo;
        private readonly Mock<IGenericRepository<Department>> _mockDeptRepo;
        private readonly Mock<IGenericRepository<Position>> _mockPosRepo;
        private readonly UpdateEmployeeCommandHandler _handler;

        private readonly List<Employee> _employees = new();
        private readonly List<Department> _departments = new();
        private readonly List<Position> _positions = new();

        public UpdateEmployeeCommandHandlerTests()
        {
            _mockUow = new Mock<IUnitOfWork>();
            _mockIdentityService = new Mock<IIdentityService>();
            _mockEmpRepo = new Mock<IGenericRepository<Employee>>();
            _mockDeptRepo = new Mock<IGenericRepository<Department>>();
            _mockPosRepo = new Mock<IGenericRepository<Position>>();

            _mockUow.Setup(u => u.GetRepository<Employee>()).Returns(_mockEmpRepo.Object);
            _mockUow.Setup(u => u.GetRepository<Department>()).Returns(_mockDeptRepo.Object);
            _mockUow.Setup(u => u.GetRepository<Position>()).Returns(_mockPosRepo.Object);

            // ExecuteInTransactionAsync runs the action directly
            _mockUow.Setup(u => u.ExecuteInTransactionAsync(It.IsAny<Func<Task<Appllication.Common.ApiResponse<string>>>>()))
                .Returns<Func<Task<Appllication.Common.ApiResponse<string>>>>(func => func());

            // CompleteAsync succeeds
            _mockUow.Setup(u => u.CompleteAsync(It.IsAny<CancellationToken>()))
                .ReturnsAsync(1);

            // Setup repos with in-memory lists
            _mockEmpRepo.Setup(r => r.GetByIdAsync(It.IsAny<int>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync((int id, CancellationToken _) => _employees.FirstOrDefault(e => e.Id == id));

            _mockEmpRepo.Setup(r => r.AnyAsync(It.IsAny<Expression<Func<Employee, bool>>>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync((Expression<Func<Employee, bool>> expr, CancellationToken _) => _employees.Any(expr.Compile()));

            _mockDeptRepo.Setup(r => r.AnyAsync(It.IsAny<Expression<Func<Department, bool>>>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync((Expression<Func<Department, bool>> expr, CancellationToken _) => _departments.Any(expr.Compile()));

            _mockPosRepo.Setup(r => r.AnyAsync(It.IsAny<Expression<Func<Position, bool>>>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync((Expression<Func<Position, bool>> expr, CancellationToken _) => _positions.Any(expr.Compile()));

            _handler = new UpdateEmployeeCommandHandler(_mockUow.Object, _mockIdentityService.Object);
        }

        [Fact]
        public async Task Handle_WhenEmailChanges_UpdatesEmployeeAndCallsIdentityService()
        {
            // Arrange
            var emp = new Employee
            {
                Id = 1,
                Name = "John Doe",
                Email = "old@company.com",
                Phone = "123456",
                Address = "123 Main St",
                HireDate = DateTime.UtcNow.AddYears(-1),
                IsActive = true,
                PositionId = 1,
                DepartmentId = 1
            };
            _employees.Add(emp);
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            _positions.Add(new Position { Id = 1, Title = "Developer" });

            _mockIdentityService.Setup(i => i.UpdateUserEmailAsync(1, "old@company.com", "new@company.com"))
                .Returns(Task.CompletedTask);

            var command = new UpdateEmployeeCommand(
                1, "John Updated", "new@company.com", "654321", "456 New St",
                DateTime.UtcNow.AddYears(-1), true, 1, 1, null);

            // Act
            var result = await _handler.Handle(command, CancellationToken.None);

            // Assert
            Assert.True(result.Success);
            Assert.Equal("Updated", result.Data);
            Assert.Equal("new@company.com", emp.Email);
            Assert.Equal("John Updated", emp.Name);
            Assert.Equal("654321", emp.Phone);
            Assert.Equal("456 New St", emp.Address);

            _mockEmpRepo.Verify(r => r.Update(emp), Times.Once);
            _mockUow.Verify(u => u.CompleteAsync(It.IsAny<CancellationToken>()), Times.Once);
            _mockIdentityService.Verify(i => i.UpdateUserEmailAsync(1, "old@company.com", "new@company.com"), Times.Once);
        }

        [Fact]
        public async Task Handle_WhenEmailDoesNotChange_UpdatesEmployeeWithoutCallingIdentityService()
        {
            // Arrange
            var emp = new Employee
            {
                Id = 1,
                Name = "John Doe",
                Email = "john@company.com",
                Phone = "123456",
                Address = "123 Main St",
                HireDate = DateTime.UtcNow.AddYears(-1),
                IsActive = true,
                PositionId = 1,
                DepartmentId = 1
            };
            _employees.Add(emp);
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            _positions.Add(new Position { Id = 1, Title = "Developer" });

            var command = new UpdateEmployeeCommand(
                1, "John Doe Renamed", "john@company.com", "123456", "123 Main St",
                DateTime.UtcNow.AddYears(-1), true, 1, 1, null);

            // Act
            var result = await _handler.Handle(command, CancellationToken.None);

            // Assert
            Assert.True(result.Success);
            Assert.Equal("John Doe Renamed", emp.Name);
            Assert.Equal("john@company.com", emp.Email);

            _mockEmpRepo.Verify(r => r.Update(emp), Times.Once);
            _mockUow.Verify(u => u.CompleteAsync(It.IsAny<CancellationToken>()), Times.Once);
            _mockIdentityService.Verify(i => i.UpdateUserEmailAsync(It.IsAny<int>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task Handle_WhenEmployeeNotFound_ThrowsNotFoundException()
        {
            // Arrange
            var command = new UpdateEmployeeCommand(
                999, "Nonexistent", "test@company.com", "123", "Addr",
                DateTime.UtcNow, true, 1, 1, null);

            // Act & Assert
            await Assert.ThrowsAsync<NotFoundException>(() => _handler.Handle(command, CancellationToken.None));
        }

        [Fact]
        public async Task Handle_WhenEmailTakenByAnotherEmployee_ThrowsConflictException()
        {
            // Arrange
            _employees.Add(new Employee
            {
                Id = 1,
                Name = "Emp One",
                Email = "emp1@company.com",
                DepartmentId = 1,
                PositionId = 1
            });
            _employees.Add(new Employee
            {
                Id = 2,
                Name = "Emp Two",
                Email = "emp2@company.com",
                DepartmentId = 1,
                PositionId = 1
            });

            var command = new UpdateEmployeeCommand(
                1, "Emp One", "emp2@company.com", "123", "Addr",
                DateTime.UtcNow, true, 1, 1, null);

            // Act & Assert
            var ex = await Assert.ThrowsAsync<ConflictException>(() => _handler.Handle(command, CancellationToken.None));
            Assert.Contains("Another employee already uses the email", ex.Message);
            _mockIdentityService.Verify(i => i.UpdateUserEmailAsync(It.IsAny<int>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task Handle_WhenDepartmentNotFound_ThrowsNotFoundException()
        {
            // Arrange
            _employees.Add(new Employee
            {
                Id = 1,
                Name = "Emp One",
                Email = "emp1@company.com",
                DepartmentId = 1,
                PositionId = 1
            });
            // Department 99 does not exist in _departments

            var command = new UpdateEmployeeCommand(
                1, "Emp One", "emp1@company.com", "123", "Addr",
                DateTime.UtcNow, true, 1, 99, null);

            // Act & Assert
            await Assert.ThrowsAsync<NotFoundException>(() => _handler.Handle(command, CancellationToken.None));
        }

        [Fact]
        public async Task Handle_WhenPositionNotFound_ThrowsNotFoundException()
        {
            // Arrange
            _employees.Add(new Employee
            {
                Id = 1,
                Name = "Emp One",
                Email = "emp1@company.com",
                DepartmentId = 1,
                PositionId = 1
            });
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            // Position 99 does not exist in _positions

            var command = new UpdateEmployeeCommand(
                1, "Emp One", "emp1@company.com", "123", "Addr",
                DateTime.UtcNow, true, 99, 1, null);

            // Act & Assert
            await Assert.ThrowsAsync<NotFoundException>(() => _handler.Handle(command, CancellationToken.None));
        }

        [Fact]
        public async Task Handle_WhenEmployeeIsOwnManager_ThrowsBadRequestException()
        {
            // Arrange
            _employees.Add(new Employee
            {
                Id = 1,
                Name = "Emp One",
                Email = "emp1@company.com",
                DepartmentId = 1,
                PositionId = 1
            });
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            _positions.Add(new Position { Id = 1, Title = "Developer" });

            var command = new UpdateEmployeeCommand(
                1, "Emp One", "emp1@company.com", "123", "Addr",
                DateTime.UtcNow, true, 1, 1, ManagerId: 1);

            // Act & Assert
            var ex = await Assert.ThrowsAsync<BadRequestException>(() => _handler.Handle(command, CancellationToken.None));
            Assert.Equal("An employee cannot be their own manager.", ex.Message);
        }

        [Fact]
        public async Task Handle_WhenIdentityServiceThrowsConflict_ExceptionPropagates()
        {
            // Arrange
            var emp = new Employee
            {
                Id = 1,
                Name = "John Doe",
                Email = "old@company.com",
                DepartmentId = 1,
                PositionId = 1
            };
            _employees.Add(emp);
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            _positions.Add(new Position { Id = 1, Title = "Developer" });

            _mockIdentityService.Setup(i => i.UpdateUserEmailAsync(1, "old@company.com", "new@company.com"))
                .ThrowsAsync(new ConflictException("An account with email 'new@company.com' already exists in Identity."));

            var command = new UpdateEmployeeCommand(
                1, "John Doe", "new@company.com", "123", "Addr",
                DateTime.UtcNow, true, 1, 1, null);

            // Act & Assert
            var ex = await Assert.ThrowsAsync<ConflictException>(() => _handler.Handle(command, CancellationToken.None));
            Assert.Contains("already exists in Identity", ex.Message);
        }

        [Fact]
        public async Task Handle_WhenIsActiveIsNull_PreservesExistingEmployeeActiveState()
        {
            // Arrange
            var emp = new Employee
            {
                Id = 1,
                Name = "John Doe",
                Email = "john@company.com",
                Phone = "123",
                Address = "Addr",
                HireDate = DateTime.UtcNow,
                IsActive = true,
                PositionId = 1,
                DepartmentId = 1
            };
            _employees.Add(emp);
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            _positions.Add(new Position { Id = 1, Title = "Developer" });

            // Command omits IsActive (null)
            var command = new UpdateEmployeeCommand(
                1, "John Doe", "john@company.com", "999", "New Addr",
                DateTime.UtcNow, null, 1, 1, null);

            // Act
            var result = await _handler.Handle(command, CancellationToken.None);

            // Assert
            Assert.True(result.Success);
            Assert.True(emp.IsActive); // Remains true!
            Assert.Equal("999", emp.Phone);
            Assert.Equal("New Addr", emp.Address);
        }

        [Fact]
        public async Task Handle_WhenOnlyEmailCasingChanges_SyncsIdentityAccount()
        {
            // Arrange
            var emp = new Employee { Id = 1, Name = "John", Email = "john@company.com", DepartmentId = 1, PositionId = 1 };
            _employees.Add(emp);
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            _positions.Add(new Position { Id = 1, Title = "Developer" });

            var command = new UpdateEmployeeCommand(
                1, "John", "John@Company.com", "123", "Addr",
                DateTime.UtcNow, true, 1, 1, null);

            // Act
            await _handler.Handle(command, CancellationToken.None);

            // Assert
            _mockIdentityService.Verify(i => i.UpdateUserEmailAsync(1, "john@company.com", "John@Company.com"), Times.Once);
        }

        [Fact]
        public async Task Handle_WhenManagerIdProvided_KeepsManager()
        {
            // Arrange
            var emp = new Employee { Id = 1, Name = "John", Email = "john@company.com", DepartmentId = 1, PositionId = 1, ManagerId = 2 };
            _employees.Add(emp);
            _employees.Add(new Employee { Id = 2, Name = "Boss", Email = "boss@company.com", DepartmentId = 1, PositionId = 1 });
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            _positions.Add(new Position { Id = 1, Title = "Developer" });

            var command = new UpdateEmployeeCommand(
                1, "John", "john@company.com", "123", "Addr",
                DateTime.UtcNow, true, 1, 1, ManagerId: 2);

            // Act
            await _handler.Handle(command, CancellationToken.None);

            // Assert
            Assert.Equal(2, emp.ManagerId);
        }

        [Fact]
        public async Task Handle_WhenManagerDoesNotExist_ThrowsNotFoundException()
        {
            // Arrange
            _employees.Add(new Employee { Id = 1, Name = "John", Email = "john@company.com", DepartmentId = 1, PositionId = 1 });
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            _positions.Add(new Position { Id = 1, Title = "Developer" });

            var command = new UpdateEmployeeCommand(
                1, "John", "john@company.com", "123", "Addr",
                DateTime.UtcNow, true, 1, 1, ManagerId: 42);

            // Act & Assert
            await Assert.ThrowsAsync<NotFoundException>(() => _handler.Handle(command, CancellationToken.None));
            _mockUow.Verify(u => u.CompleteAsync(It.IsAny<CancellationToken>()), Times.Never);
        }

        [Fact]
        public async Task Handle_WhenIsActiveIsExplicitlyFalse_DeactivatesEmployee()
        {
            // Arrange
            var emp = new Employee
            {
                Id = 1,
                Name = "John Doe",
                Email = "john@company.com",
                Phone = "123",
                Address = "Addr",
                HireDate = DateTime.UtcNow,
                IsActive = true,
                PositionId = 1,
                DepartmentId = 1
            };
            _employees.Add(emp);
            _departments.Add(new Department { Id = 1, Name = "Engineering" });
            _positions.Add(new Position { Id = 1, Title = "Developer" });

            // Command explicitly sets IsActive to false
            var command = new UpdateEmployeeCommand(
                1, "John Doe", "john@company.com", "123", "Addr",
                DateTime.UtcNow, false, 1, 1, null);

            // Act
            var result = await _handler.Handle(command, CancellationToken.None);

            // Assert
            Assert.True(result.Success);
            Assert.False(emp.IsActive); // Updated to false!
        }
    }
}
