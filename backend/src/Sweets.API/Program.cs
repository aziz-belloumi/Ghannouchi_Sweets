using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Sweets.API.Common;
using Sweets.Infrastructure.Auth;
using Sweets.Infrastructure.Identity;
using Sweets.Infrastructure.Persistence;
using System.Net;
using System.Text;
using Microsoft.AspNetCore.HttpOverrides;

var builder = WebApplication.CreateBuilder(args);

// 1. Add services to the container.
// Enums travel as their names ("Delivery", "Morning") in requests and responses.
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));
// Storefront (4200) and admin back office (4300) by default; override with Cors:AllowedOrigins.
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:4200", "http://localhost:4300"];
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngular", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter your JWT token in the format: {token}"
    });

    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
{
    {
        new OpenApiSecuritySchemeReference("Bearer", document),
        new List<string>()
    }
});
});

// Secrets never live in appsettings*.json. In development they come from user-secrets
// (backend/scripts/set-dev-secrets.ps1); in production from environment variables
// (ConnectionStrings__DefaultConnection, Jwt__Secret).
const string SecretsHelp =
    "Run 'powershell -ExecutionPolicy Bypass -File backend/scripts/set-dev-secrets.ps1' for development, " +
    "or set the ConnectionStrings__DefaultConnection and Jwt__Secret environment variables.";

// 2. Database
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString))
    throw new InvalidOperationException($"The database connection string is missing. {SecretsHelp}");
builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));

// 3. Identity
builder.Services.AddIdentity<ApplicationUser, IdentityRole>(options =>
{
    // At least 8 characters with a letter and a digit (LetterAndDigitPasswordValidator).
    options.Password.RequireDigit = false;
    options.Password.RequireLowercase = false;
    options.Password.RequireNonAlphanumeric = false;
    options.Password.RequireUppercase = false;
    options.Password.RequiredLength = 8;
    options.Password.RequiredUniqueChars = 4;

    // 5 wrong passwords lock the account for 15 minutes.
    options.Lockout.AllowedForNewUsers = true;
    options.Lockout.MaxFailedAccessAttempts = 5;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);

    options.User.RequireUniqueEmail = true;
})
.AddEntityFrameworkStores<AppDbContext>()
.AddDefaultTokenProviders()
.AddPasswordValidator<LetterAndDigitPasswordValidator>();

// 4. Bind JwtSettings
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection(JwtSettings.SectionName));

// 5. JWT Authentication
var jwtSettings = builder.Configuration.GetSection(JwtSettings.SectionName);
var secretKey = jwtSettings["Secret"];
if (string.IsNullOrWhiteSpace(secretKey) || Encoding.UTF8.GetByteCount(secretKey) < 32)
    throw new InvalidOperationException($"The JWT signing key (Jwt:Secret) is missing or shorter than 32 bytes. {SecretsHelp}");

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtSettings["Issuer"],
        ValidAudience = jwtSettings["Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey)),
        // Access tokens live 15 minutes; the default 5-minute grace period is too generous.
        ClockSkew = TimeSpan.FromSeconds(30)
    };
});

// 6. Register JwtService and the refresh-token store
builder.Services.AddScoped<IJwtService, JwtService>();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<RefreshTokenService>();

// Customers sign in with Google (Google:ClientId; see set-dev-secrets.ps1).
builder.Services.Configure<GoogleSettings>(builder.Configuration.GetSection(GoogleSettings.SectionName));
builder.Services.AddSingleton<IGoogleTokenValidator, GoogleTokenValidator>();
builder.Services.AddHostedService<RefreshTokenCleanup>();

// 7. Abuse protection: per-IP limits on sign-in, per-customer limits on orders.
builder.Services.AddShopRateLimits();

// Behind a reverse proxy (and the Angular dev proxy) every request arrives from the proxy's
// address; trust X-Forwarded-For from loopback plus the proxies listed in
// ForwardedHeaders:KnownProxies, so rate limits apply to the real client.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    foreach (var proxy in builder.Configuration.GetSection("ForwardedHeaders:KnownProxies").Get<string[]>() ?? [])
    {
        if (IPAddress.TryParse(proxy, out var address))
            options.KnownProxies.Add(address);
    }
});
builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = 1024 * 1024); // JSON only: 1 MB is plenty

var app = builder.Build();

// Run the seeder on startup
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    var userManager = services.GetRequiredService<UserManager<ApplicationUser>>();
    var roleManager = services.GetRequiredService<RoleManager<IdentityRole>>();
    // The first admin's password comes from configuration (user-secrets / Seed__AdminPassword).
    // Development falls back to the documented default; production refuses to invent one.
    var adminPassword = builder.Configuration["Seed:AdminPassword"];
    if (string.IsNullOrWhiteSpace(adminPassword) && app.Environment.IsDevelopment())
        adminPassword = "Admin123!";
    await Sweets.Infrastructure.Persistence.DbSeeder.SeedAsync(userManager, roleManager, adminPassword);
}

// Domain entities guard their invariants with ArgumentException; surface those as 400s.
app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    var error = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;
    // Only our own domain rules speak to the client; anything thrown by a library stays a generic 500.
    if (error is ArgumentException argumentError
        && argumentError.TargetSite?.DeclaringType?.Assembly == typeof(Sweets.Domain.Entities.Box).Assembly)
    {
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        // "...between 6 and 300. (Parameter 'capacity')" -> "...between 6 and 300."
        var message = argumentError.ParamName is null
            ? argumentError.Message
            : argumentError.Message.Replace($" (Parameter '{argumentError.ParamName}')", string.Empty);
        await context.Response.WriteAsJsonAsync(new { Error = message });
        return;
    }

    context.Response.StatusCode = StatusCodes.Status500InternalServerError;
    await context.Response.WriteAsJsonAsync(new { Error = "An unexpected error occurred." });
}));

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHsts();
}

app.UseForwardedHeaders();
app.UseSecurityHeaders();
app.UseHttpsRedirection();
app.UseCors("AllowAngular");
app.UseRateLimiter();

// 7. Authentication & Authorization Middleware
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();