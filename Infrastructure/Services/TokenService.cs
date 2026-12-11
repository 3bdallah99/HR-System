using Appllication.Common.Interfaces;
using Infrastructure.Data;
using Infrastructure.Data.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace Infrastructure.Services
{
    public class TokenService : ITokenService
    {
        private readonly IConfiguration _configuration;
        private readonly UserManager<AppUser> _userManager;
        private readonly HRDbContext _dbContext;

        public TokenService(IConfiguration configuration, UserManager<AppUser> userManager, HRDbContext dbContext)
        {
            _configuration = configuration;
            _userManager = userManager;
            _dbContext = dbContext;
        }

        public async Task<string> GenerateTokenAsync(AppUser user)
        {
            var authClaims = new List<Claim>
            {
                new Claim(ClaimTypes.Name, user.UserName ?? string.Empty),
                new Claim(ClaimTypes.NameIdentifier, user.Id),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            };
            if (!string.IsNullOrEmpty(user.Email))
            {
                authClaims.Add(new Claim(ClaimTypes.Email, user.Email));
            }

            // Add standard roles
            var userRoles = await _userManager.GetRolesAsync(user);
            foreach (var role in userRoles)
            {
                authClaims.Add(new Claim(ClaimTypes.Role, role));
            }

            // Add custom claims for Policy-based authorization
            var userClaims = await _userManager.GetClaimsAsync(user);
            authClaims.AddRange(userClaims);

            // Add employee ID if linked
            if (user.EmployeeId.HasValue)
            {
                authClaims.Add(new Claim("EmployeeId", user.EmployeeId.Value.ToString()));

                // Display name for the portal header and greeting.
                var fullName = await _dbContext.Employees
                    .Where(e => e.Id == user.EmployeeId.Value)
                    .Select(e => e.Name)
                    .FirstOrDefaultAsync();
                if (!string.IsNullOrWhiteSpace(fullName))
                {
                    authClaims.Add(new Claim("FullName", fullName));
                }
            }

            var authSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["JwtSettings:Key"]!));

            var token = new JwtSecurityToken(
                issuer: _configuration["JwtSettings:Issuer"],
                audience: _configuration["JwtSettings:Audience"],
                expires: DateTime.Now.AddMinutes(double.Parse(_configuration["JwtSettings:DurationInMinutes"]!)),
                claims: authClaims,
                signingCredentials: new SigningCredentials(authSigningKey, SecurityAlgorithms.HmacSha256)
            );

            return new JwtSecurityTokenHandler().WriteToken(token);
        }
    }
}
