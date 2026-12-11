using Appllication.Common.Behaviors;
using Appllication.Common.Interfaces;
using Appllication.Features.Employee.Queries.GetAllEmployees;
using Domain.Interfaces;
using FluentValidation;
using Infrastructure;
using Infrastructure.Data;
using Infrastructure.Data.Identity;
using Infrastructure.Services;
using MediatR;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using PL.API.Middleware;
using System.Text;
using Serilog;

namespace PL.API
{
    public class Program
    {
        public const string LoginRateLimitPolicy = "login";

        public static async Task Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // Configure Serilog
            builder.Host.UseSerilog((context, loggerConfiguration) =>
            {
                loggerConfiguration.ReadFrom.Configuration(context.Configuration);
            });

            // Secrets come from appsettings.Production.json on the server and from user secrets in
            // Development; the tracked appsettings files hold none. Stop early with a clear message.
            var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
            if (string.IsNullOrWhiteSpace(connectionString))
                throw new InvalidOperationException(
                    "ConnectionStrings:DefaultConnection is not set. Use appsettings.Production.json on the server or `dotnet user-secrets` in Development.");
            var jwtKey = builder.Configuration["JwtSettings:Key"];
            if (string.IsNullOrWhiteSpace(jwtKey) || Encoding.UTF8.GetByteCount(jwtKey) < 32)
                throw new InvalidOperationException("JwtSettings:Key must be set and at least 32 bytes long.");

            // Add services to the container.

            // Accept enum names ("Vacation") as well as numbers in request bodies, and write names in responses.
            builder.Services.AddControllers()
                .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));

            // Configure CORS
            builder.Services.AddCors(options =>
            {
                options.AddPolicy("AllowAll", policy =>
                {
                    policy.AllowAnyOrigin()
                          .AllowAnyMethod()
                          .AllowAnyHeader();
                });
            });

            // Configure Rate Limiting
            builder.Services.AddRateLimiter(options =>
            {
                // Runs after UseAuthentication, so signed-in users get their own bucket;
                // anonymous requests are bucketed by client IP (the Host header is client-controlled).
                options.GlobalLimiter = System.Threading.RateLimiting.PartitionedRateLimiter.Create<Microsoft.AspNetCore.Http.HttpContext, string>(context =>
                    System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
                        partitionKey: context.User.Identity?.IsAuthenticated == true && context.User.Identity.Name is { } name
                            ? "user:" + name
                            : "ip:" + (context.Connection.RemoteIpAddress?.ToString() ?? "unknown"),
                        factory: partition => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
                        {
                            AutoReplenishment = true,
                            PermitLimit = 100,
                            QueueLimit = 0,
                            Window = TimeSpan.FromMinutes(1)
                        }));
                options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

                // Login: 10 attempts a minute per client IP, on top of account lockout.
                options.AddPolicy(LoginRateLimitPolicy, context =>
                    System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
                        partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                        factory: _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
                        {
                            AutoReplenishment = true,
                            PermitLimit = 10,
                            QueueLimit = 0,
                            Window = TimeSpan.FromMinutes(1)
                        }));
            });
            
            // Configure Entity Framework and SQL Server
            builder.Services.AddDbContext<HRDbContext>(options =>
                options.UseSqlServer(connectionString, sqlOptions =>
                {
                    sqlOptions.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(30), errorNumbersToAdd: null);
                }));
            
            // Configure Identity
            builder.Services.AddIdentity<AppUser, IdentityRole>(options =>
            {
                options.Password.RequiredLength = 8;
                options.Password.RequireDigit = true;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;

                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddEntityFrameworkStores<HRDbContext>()
            .AddDefaultTokenProviders();

            // Configure JWT Authentication
            builder.Services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                options.SaveToken = true;
                options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidAudience = builder.Configuration["JwtSettings:Audience"],
                    ValidIssuer = builder.Configuration["JwtSettings:Issuer"],
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
                };
            });

            // Configure Policy-Based Authorization
            builder.Services.AddAuthorization(options =>
            {
                options.AddPolicy("CanViewSalaries", policy => policy.RequireClaim("Permission", "ViewSalaries"));
                options.AddPolicy("CanApproveLeaves", policy => policy.RequireClaim("Permission", "ApproveLeaves"));
                
                // AdminOnly policy: only users with "HR" role
                options.AddPolicy("AdminOnly", policy => policy.RequireRole("HR"));
            });

            // Register Services
            builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
            builder.Services.AddScoped<ITokenService, TokenService>();
            builder.Services.AddScoped<IIdentityService, IdentityService>();

            // Configure Health Checks
            builder.Services.AddHealthChecks()
                .AddSqlServer(connectionString, name: "SQL Server");

            // Register MediatR
            builder.Services.AddMediatR(cfg =>
                cfg.RegisterServicesFromAssembly(typeof(GetAllEmployeesQuery).Assembly));

            // Register FluentValidation
            builder.Services.AddValidatorsFromAssembly(typeof(GetAllEmployeesQuery).Assembly);

            // Register MediatR Pipeline Behavior
            builder.Services.AddTransient(typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));

            // Swagger Config with Bearer Token
            builder.Services.AddEndpointsApiExplorer();
            builder.Services.AddSwaggerGen(c =>
            {
                c.SwaggerDoc("v1", new OpenApiInfo { Title = "HR System API", Version = "v1" });
                c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
                {
                    Description = @"JWT Authorization header using the Bearer scheme. \r\n\r\n 
                      Enter 'Bearer' [space] and then your token in the text input below.
                      \r\n\r\nExample: 'Bearer 12345abcdef'",
                    Name = "Authorization",
                    In = ParameterLocation.Header,
                    Type = SecuritySchemeType.ApiKey,
                    Scheme = "Bearer"
                });
                c.AddSecurityRequirement(new OpenApiSecurityRequirement()
                {
                    {
                        new OpenApiSecurityScheme
                        {
                            Reference = new OpenApiReference
                            {
                                Type = ReferenceType.SecurityScheme,
                                Id = "Bearer"
                            },
                            Scheme = "oauth2",
                            Name = "Bearer",
                            In = ParameterLocation.Header,
                        },
                        new List<string>()
                    }
                });
            });

            var app = builder.Build();

            // Apply EF Core Migrations automatically on startup and Seed Roles
            using (var scope = app.Services.CreateScope())
            {
                var dbContext = scope.ServiceProvider.GetRequiredService<HRDbContext>();
                await dbContext.Database.MigrateAsync();

                var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
                var userManager = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
                
                string[] roles = { "HR", "Employee" };
                foreach (var role in roles)
                {
                    if (!await roleManager.RoleExistsAsync(role))
                        await roleManager.CreateAsync(new IdentityRole(role));
                }
                
                // Create the first HR account only when Seed:AdminEmail and Seed:AdminPassword are set,
                // and only if it does not exist yet. An existing account's password is never touched.
                var adminEmail = builder.Configuration["Seed:AdminEmail"];
                var adminPassword = builder.Configuration["Seed:AdminPassword"];
                if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword)
                    && await userManager.FindByEmailAsync(adminEmail) is null)
                {
                    var hrUser = new AppUser { UserName = adminEmail, Email = adminEmail, EmailConfirmed = true };
                    var result = await userManager.CreateAsync(hrUser, adminPassword);
                    if (result.Succeeded)
                    {
                        await userManager.AddToRoleAsync(hrUser, "HR");
                    }
                    else
                    {
                        var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
                        logger.LogError("Failed to create the seed HR user: {Errors}", string.Join(", ", result.Errors.Select(e => e.Description)));
                    }
                }
            }

            // Configure the HTTP request pipeline. //
            app.UseMiddleware<GlobalExceptionMiddleware>();

            // Enable Swagger in all environments (Development & Production) for easy API testing
            app.UseSwagger();
            app.UseSwaggerUI(c =>
            {
                c.SwaggerEndpoint("/swagger/v1/swagger.json", "HR System API v1");
            });

            if (!app.Environment.IsDevelopment())
            {
                app.UseHsts();
                app.UseHttpsRedirection();
            }

            app.UseDefaultFiles();
            app.UseStaticFiles();

            app.UseCors("AllowAll");

            app.UseAuthentication();
            // After authentication so the limiter can tell users apart; static files above are not limited.
            app.UseRateLimiter();
            app.UseAuthorization();

            app.MapHealthChecks("/health");

            app.MapControllers();
            app.MapFallbackToFile("index.html");

            app.Run();
        }
    }
}
