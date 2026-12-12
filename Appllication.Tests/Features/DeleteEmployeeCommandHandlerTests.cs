using Appllication.Common;
using Appllication.Common.Exceptions;
using Appllication.Common.Interfaces;
using Appllication.Features.Employee.Commands.DeleteEmployee;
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
    public class DeleteEmployeeCommandHandlerTests
    {
        private readonly Mock<IUnitOfWork> _uow = new();
        private readonly Mock<IIdentityService> _identity = new();
        private readonly List<Employee> _employees = new();
        private readonly List<Domain.Entities.Payroll> _payrolls = new();
        private readonly List<PerformanceReviews> _reviews = new();
        private readonly List<LeaveBalance> _balances = new();
        private readonly List<LeaveRequest> _leaves = new();
        private readonly List<object> _removed = new();
        private readonly DeleteEmployeeCommandHandler _handler;

        public DeleteEmployeeCommandHandlerTests()
        {
            _uow.Setup(u => u.ExecuteInTransactionAsync(It.IsAny<Func<Task<ApiResponse<string>>>>()))
                .Returns<Func<Task<ApiResponse<string>>>>(f => f());
            _uow.Setup(u => u.CompleteAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

            Repo(_employees);
            Repo(_payrolls);
            Repo(_reviews);
            Repo(_balances);
            Repo(_leaves);

            _handler = new DeleteEmployeeCommandHandler(_uow.Object, _identity.Object);
        }

        /// <summary>A repository over an in-memory list that records removals.</summary>
        private void Repo<T>(List<T> items) where T : class
        {
            var repo = new Mock<IGenericRepository<T>>();
            repo.Setup(r => r.AnyAsync(It.IsAny<Expression<Func<T, bool>>>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync((Expression<Func<T, bool>> e, CancellationToken _) => items.Any(e.Compile()));
            repo.Setup(r => r.FindAsync(It.IsAny<Expression<Func<T, bool>>>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync((Expression<Func<T, bool>> e, CancellationToken _) => items.Where(e.Compile()).ToList());
            repo.Setup(r => r.Remove(It.IsAny<T>())).Callback<T>(x => _removed.Add(x));
            if (typeof(T) == typeof(Employee))
            {
                ((Mock<IGenericRepository<Employee>>)(object)repo)
                    .Setup(r => r.GetByIdAsync(It.IsAny<int>(), It.IsAny<CancellationToken>()))
                    .ReturnsAsync((int id, CancellationToken _) => _employees.FirstOrDefault(e => e.Id == id));
            }
            _uow.Setup(u => u.GetRepository<T>()).Returns(repo.Object);
        }

        [Fact]
        public async Task Removes_balances_leaves_and_the_login_account()
        {
            var emp = new Employee { Id = 1, Name = "Sara" };
            _employees.Add(emp);
            var balance = new LeaveBalance { Id = 10, EmployeeId = 1 };
            var leave = new LeaveRequest { Id = 20, EmployeeId = 1 };
            _balances.Add(balance);
            _leaves.Add(leave);

            var result = await _handler.Handle(new DeleteEmployeeCommand(1), CancellationToken.None);

            Assert.True(result.Success);
            Assert.Contains(emp, _removed);
            Assert.Contains(balance, _removed);
            Assert.Contains(leave, _removed);
            _identity.Verify(i => i.DeleteUserForEmployeeAsync(1), Times.Once);
        }

        [Fact]
        public async Task Clears_the_reviewer_on_other_employees_requests()
        {
            _employees.Add(new Employee { Id = 1, Name = "HR person" });
            var other = new LeaveRequest { Id = 30, EmployeeId = 2, ReviewedByEmployeeId = 1 };
            _leaves.Add(other);

            await _handler.Handle(new DeleteEmployeeCommand(1), CancellationToken.None);

            Assert.Null(other.ReviewedByEmployeeId);
            Assert.DoesNotContain(other, _removed);
        }

        [Fact]
        public async Task Refuses_when_the_employee_has_payroll()
        {
            _employees.Add(new Employee { Id = 1, Name = "Sara" });
            _payrolls.Add(new Domain.Entities.Payroll { Id = 5, EmployeeId = 1 });

            await Assert.ThrowsAsync<ConflictException>(
                () => _handler.Handle(new DeleteEmployeeCommand(1), CancellationToken.None));
            Assert.Empty(_removed);
            _identity.Verify(i => i.DeleteUserForEmployeeAsync(It.IsAny<int>()), Times.Never);
        }

        [Fact]
        public async Task Refuses_when_the_employee_has_reviews()
        {
            _employees.Add(new Employee { Id = 1, Name = "Sara" });
            _reviews.Add(new PerformanceReviews { Id = 6, EmployeeId = 2, ReviewerEmployeeId = 1 });

            await Assert.ThrowsAsync<ConflictException>(
                () => _handler.Handle(new DeleteEmployeeCommand(1), CancellationToken.None));
            Assert.Empty(_removed);
        }
    }
}
