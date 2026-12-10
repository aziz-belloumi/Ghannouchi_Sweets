using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Sweets.API.Common;
using Sweets.Application.Auth;
using Sweets.Infrastructure.Auth;
using Sweets.Infrastructure.Identity;

namespace Sweets.API.Controllers;

/// <summary>
/// Sign-up, sign-in, token refresh and sign-out. Errors are { error, code } so the apps can
/// translate them. Rate limited per IP address (see <see cref="RateLimits.Auth"/>).
/// </summary>
[ApiController]
[Route("api/[controller]")]
[EnableRateLimiting(RateLimits.Auth)]
public class AuthController(
    UserManager<ApplicationUser> userManager,
    SignInManager<ApplicationUser> signInManager,
    IJwtService jwtService,
    RefreshTokenService refreshTokens,
    ILogger<AuthController> logger) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        var email = request.Email.Trim();
        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            FullName = request.FullName.Trim()
        };

        var result = await userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            var duplicate = result.Errors.Any(e => e.Code is "DuplicateUserName" or "DuplicateEmail");
            return BadRequest(new
            {
                Error = duplicate
                    ? "An account already exists for this e-mail."
                    : string.Join(" ", result.Errors.Select(e => e.Description)),
                Code = duplicate ? "EmailTaken" : "WeakPassword",
                Details = result.Errors.Select(e => e.Code)
            });
        }

        return Ok(await SignInAsync(user, ct));
    }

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
