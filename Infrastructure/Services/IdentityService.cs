using Appllication.Common.Exceptions;
using Appllication.Common.Interfaces;
using Infrastructure.Data;
using Infrastructure.Data.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;

namespace Infrastructure.Services
{
    public class IdentityService : IIdentityService
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly SignInManager<AppUser> _signInManager;
        private readonly ITokenService _tokenService;
        private readonly HRDbContext _dbContext;

        public IdentityService(
            UserManager<AppUser> userManager,
            SignInManager<AppUser> signInManager,
            ITokenService tokenService,
            HRDbContext dbContext)
        {
            _userManager = userManager;
            _signInManager = signInManager;
            _tokenService = tokenService;
            _dbContext = dbContext;
        }

        public async Task<string> LoginAsync(string email, string password)
        {
            var user = await _userManager.FindByEmailAsync(email);
            if (user == null)
            {
                throw new BadRequestException("Invalid Email or Password");
            }

            // Failed attempts count toward lockout (see Identity Lockout options in Program.cs).
            var result = await _signInManager.CheckPasswordSignInAsync(user, password, lockoutOnFailure: true);
            if (result.IsLockedOut)
            {
                throw new BadRequestException("Too many failed attempts. Try again later.");
            }
            if (!result.Succeeded)
            {
                throw new BadRequestException("Invalid Email or Password");
            }

            // A deactivated employee keeps their account row but may not sign in.
            if (user.EmployeeId.HasValue)
            {
                var isActive = await _dbContext.Employees
                    .Where(e => e.Id == user.EmployeeId.Value)
                    .Select(e => (bool?)e.IsActive)
                    .FirstOrDefaultAsync();
                if (isActive != true)
                {
                    throw new BadRequestException("This account is inactive. Contact HR.");
                }
            }

            return await _tokenService.GenerateTokenAsync(user);
        }

        public async Task<string> RegisterAsync(string email, string password, string userName, int? employeeId)
        {
            var userExists = await _userManager.FindByEmailAsync(email);
            if (userExists != null)
                throw new ConflictException("User already exists!");

            AppUser user = new()
            {
                Email = email,
                SecurityStamp = Guid.NewGuid().ToString(),
                UserName = userName,
                EmployeeId = employeeId
            };

            var result = await _userManager.CreateAsync(user, password);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new BadRequestException($"User creation failed: {errors}");
            }

            // Assign role based on whether this is an Employee or an HR admin
            if (employeeId.HasValue)
            {
                await _userManager.AddToRoleAsync(user, "Employee");
            }
            else
            {
                await _userManager.AddToRoleAsync(user, "HR");
            }

            return "User created successfully!";
        }

        public async Task DeleteUserForEmployeeAsync(int employeeId)
        {
            var user = await _userManager.Users.FirstOrDefaultAsync(u => u.EmployeeId == employeeId);
            if (user is null)
                return;

            var result = await _userManager.DeleteAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new BadRequestException($"Deleting the login account failed: {errors}");
            }
        }

        public async Task ResetEmployeePasswordAsync(int employeeId, string newPassword)
        {
            var user = await _userManager.Users.FirstOrDefaultAsync(u => u.EmployeeId == employeeId);

            if (user is null)
            {
                var email = await _dbContext.Employees
                    .Where(e => e.Id == employeeId)
                    .Select(e => e.Email)
                    .FirstOrDefaultAsync();
                if (email is null)
                    throw new NotFoundException("Employee", employeeId);
                if (string.IsNullOrWhiteSpace(email))
                    throw new BadRequestException("This employee has no email, so no account can be created.");

                await RegisterAsync(email, newPassword, email, employeeId);
                return;
            }

            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            var result = await _userManager.ResetPasswordAsync(user, token, newPassword);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new BadRequestException($"Password reset failed: {errors}");
            }

            // A reset is often because the employee locked themselves out.
            await _userManager.SetLockoutEndDateAsync(user, null);
            await _userManager.ResetAccessFailedCountAsync(user);
        }

        public async Task ChangePasswordAsync(string userId, string currentPassword, string newPassword)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user is null)
                throw new NotFoundException("User", userId);

            var result = await _userManager.ChangePasswordAsync(user, currentPassword, newPassword);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new BadRequestException($"Password change failed: {errors}");
            }
        }

        public async Task UpdateUserEmailAsync(int employeeId, string oldEmail, string newEmail)
        {
            if (string.Equals(oldEmail, newEmail, StringComparison.Ordinal))
                return;

            var user = await _userManager.Users.FirstOrDefaultAsync(u => u.EmployeeId == employeeId)
                       ?? await _userManager.FindByEmailAsync(oldEmail);

            if (user == null)
                return;

            // The fallback lookup by email can find an account linked to a different employee.
            // Never rename someone else's login.
            if (user.EmployeeId != null && user.EmployeeId != employeeId)
                return;

            if (user.EmployeeId == null)
            {
                user.EmployeeId = employeeId;
            }

            var existingUser = await _userManager.FindByEmailAsync(newEmail);
            if (existingUser != null && existingUser.Id != user.Id)
            {
                throw new ConflictException($"An account with email '{newEmail}' already exists in Identity.");
            }

            bool syncUserName = string.Equals(user.UserName, user.Email, StringComparison.OrdinalIgnoreCase)
                                || string.Equals(user.UserName, oldEmail, StringComparison.OrdinalIgnoreCase);

            var setEmailResult = await _userManager.SetEmailAsync(user, newEmail);
            if (!setEmailResult.Succeeded)
            {
                var errors = string.Join(", ", setEmailResult.Errors.Select(e => e.Description));
                throw new BadRequestException($"Failed to update user email: {errors}");
            }

            if (syncUserName)
            {
                var setUserNameResult = await _userManager.SetUserNameAsync(user, newEmail);
                if (!setUserNameResult.Succeeded)
                {
                    var errors = string.Join(", ", setUserNameResult.Errors.Select(e => e.Description));
                    throw new BadRequestException($"Failed to update username: {errors}");
                }
            }
        }
    }
}
