using System.Threading.Tasks;

namespace Appllication.Common.Interfaces
{
    public interface IIdentityService
    {
        Task<string> LoginAsync(string email, string password);
        Task<string> RegisterAsync(string email, string password, string userName, int? employeeId);
        Task ChangePasswordAsync(string userId, string currentPassword, string newPassword);
        Task UpdateUserEmailAsync(int employeeId, string oldEmail, string newEmail);

        /// <summary>
        /// HR sets a new password for an employee's account and clears any lockout.
        /// Creates the account (with the employee's email) if the employee has none yet.
        /// </summary>
        Task ResetEmployeePasswordAsync(int employeeId, string newPassword);

        /// <summary>Deletes the login account linked to an employee, if there is one.</summary>
        Task DeleteUserForEmployeeAsync(int employeeId);
    }
}
