using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using Sweets.API.Common;
using Sweets.Application.Auth;
using Sweets.Infrastructure.Auth;
using Sweets.Infrastructure.Identity;

namespace Sweets.API.Controllers;

/// <summary>
/// Customers sign up and sign in with Google only; e-mail and password sign-in is kept for the
/// back office's admin accounts. Also token refresh and sign-out. Errors are { error, code } so
/// the apps can translate them. Rate limited per IP address (see <see cref="RateLimits.Auth"/>).
/// </summary>
[ApiController]
[Route("api/[controller]")]
[EnableRateLimiting(RateLimits.Auth)]
public class AuthController(
    UserManager<ApplicationUser> userManager,
    SignInManager<ApplicationUser> signInManager,
    IJwtService jwtService,
    RefreshTokenService refreshTokens,
    IGoogleTokenValidator googleTokens,
    IOptions<GoogleSettings> googleSettings,
    ILogger<AuthController> logger) : ControllerBase
{
    private const string GoogleProvider = "Google";
    private const string AdminRole = "Admin";

    /// <summary>The public Google client id the storefront needs to show the Google button.</summary>
    [HttpGet("google/config")]
    [DisableRateLimiting]
    public ActionResult<GoogleConfigDto> GoogleConfig() =>
        Ok(new GoogleConfigDto(googleSettings.Value.IsConfigured ? googleSettings.Value.ClientId : null));

    /// <summary>
    /// Signs a customer in with a Google ID token, creating their account the first time.
    /// An existing account with the same, Google-verified e-mail is linked rather than duplicated.
    /// </summary>
    [HttpPost("google")]
    public async Task<ActionResult<AuthResponse>> Google([FromBody] GoogleSignInRequest request, CancellationToken ct)
    {
        if (!googleSettings.Value.IsConfigured)
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { Error = "Google sign-in is not configured on the server.", Code = "GoogleNotConfigured" });

        var identity = await googleTokens.ValidateAsync(request.Credential, ct);
        if (identity is null)
            return Unauthorized(new { Error = "Google could not confirm your identity. Please try again.", Code = "GoogleTokenInvalid" });
        if (!identity.EmailVerified)
            return BadRequest(new { Error = "Your Google e-mail address is not verified.", Code = "GoogleEmailUnverified" });

        var user = await userManager.FindByLoginAsync(GoogleProvider, identity.Subject);
        if (user is null)
        {
            user = await userManager.FindByEmailAsync(identity.Email);
            if (user is null)
            {
                user = new ApplicationUser
                {
                    UserName = identity.Email,
                    Email = identity.Email,
                    EmailConfirmed = true, // Google verified it
                    FullName = string.IsNullOrWhiteSpace(identity.Name) ? identity.Email.Split('@')[0] : identity.Name.Trim()
                };
                // No password: the account can only be used through Google.
                var created = await userManager.CreateAsync(user);
                if (!created.Succeeded)
                {
                    logger.LogError("Could not create an account from Google: {Errors}",
                        string.Join(", ", created.Errors.Select(e => e.Code)));
                    return StatusCode(StatusCodes.Status500InternalServerError,
                        new { Error = "We could not create your account. Please try again.", Code = "AccountCreationFailed" });
                }
            }

            var linked = await userManager.AddLoginAsync(user, new UserLoginInfo(GoogleProvider, identity.Subject, GoogleProvider));
            if (!linked.Succeeded)
            {
                logger.LogError("Could not link Google to account {UserId}: {Errors}", user.Id,
                    string.Join(", ", linked.Errors.Select(e => e.Code)));
                return StatusCode(StatusCodes.Status500InternalServerError,
                    new { Error = "We could not sign you in. Please try again.", Code = "AccountCreationFailed" });
            }
        }

        if (await userManager.IsLockedOutAsync(user))
            return StatusCode(StatusCodes.Status423Locked,
                new { Error = "This account is temporarily locked.", Code = "LockedOut", RetryAfterMinutes = 15 });

        return Ok(await SignInAsync(user, ct));
    }

    /// <summary>E-mail and password sign-in, for the back office's admin accounts only.</summary>
    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var user = await userManager.FindByEmailAsync(request.Email.Trim());
        if (user is null)
            return InvalidCredentials();

        // Counts failures and locks the account after Identity's Lockout.MaxFailedAccessAttempts.
        var check = await signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (check.IsLockedOut)
        {
            logger.LogWarning("Sign-in refused: account {UserId} is locked out", user.Id);
            var until = await userManager.GetLockoutEndDateAsync(user);
            var minutes = until is null ? 15 : Math.Max(1, (int)Math.Ceiling((until.Value - DateTimeOffset.UtcNow).TotalMinutes));
            return StatusCode(StatusCodes.Status423Locked, new
            {
                Error = $"Too many failed attempts. Try again in {minutes} minute(s).",
                Code = "LockedOut",
                RetryAfterMinutes = minutes
            });
        }
        if (!check.Succeeded)
            return InvalidCredentials();

        // Customers use Google; passwords only open the back office.
        if (!await userManager.IsInRoleAsync(user, AdminRole))
            return BadRequest(new { Error = "Please sign in with Google.", Code = "UseGoogle" });

        return Ok(await SignInAsync(user, ct));
    }

    [HttpPost("refresh")]
    public async Task<ActionResult<AuthResponse>> Refresh([FromBody] RefreshRequest request, CancellationToken ct)
    {
        var result = await refreshTokens.RotateAsync(request.RefreshToken, ct);
        if (result.Outcome == RefreshOutcome.Reused)
            logger.LogWarning("A rotated refresh token was presented again; its session was revoked");
        if (result.Outcome != RefreshOutcome.Rotated)
            return Unauthorized(new { Error = "Your session has ended. Please sign in again.", Code = "SessionExpired" });

        var user = await userManager.FindByIdAsync(result.UserId!);
        if (user is null || await userManager.IsLockedOutAsync(user))
        {
            await refreshTokens.RevokeAsync(result.NewToken!, ct);
            return Unauthorized(new { Error = "Your session has ended. Please sign in again.", Code = "SessionExpired" });
        }

        return Ok(await ResponseAsync(user, result.NewToken!));
    }

    /// <summary>Ends the session behind this refresh token. Always 204, so it reveals nothing.</summary>
    [HttpPost("logout")]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest request, CancellationToken ct)
    {
        await refreshTokens.RevokeAsync(request.RefreshToken, ct);
        return NoContent();
    }

    private ObjectResult InvalidCredentials() =>
        Unauthorized(new { Error = "Invalid email or password.", Code = "InvalidCredentials" });

    private async Task<AuthResponse> SignInAsync(ApplicationUser user, CancellationToken ct) =>
        await ResponseAsync(user, await refreshTokens.IssueAsync(user.Id, ct));

    private async Task<AuthResponse> ResponseAsync(ApplicationUser user, string refreshToken)
    {
        var roles = await userManager.GetRolesAsync(user);
        return new AuthResponse
        {
            AccessToken = jwtService.GenerateAccessToken(user, roles),
            RefreshToken = refreshToken,
            Email = user.Email!,
            FullName = user.FullName,
            Roles = roles.ToList()
        };
    }
}

public record GoogleConfigDto(string? ClientId);
