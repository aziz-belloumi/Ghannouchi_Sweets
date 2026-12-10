using Microsoft.AspNetCore.Identity;

namespace Sweets.Infrastructure.Identity;

/// <summary>
/// Passwords need at least one letter and one digit, and may not contain the e-mail's name part.
/// (Identity's built-in options only know "lowercase"/"uppercase", which is stricter than needed.)
/// </summary>
public class LetterAndDigitPasswordValidator : IPasswordValidator<ApplicationUser>
{
    public Task<IdentityResult> ValidateAsync(UserManager<ApplicationUser> manager, ApplicationUser user, string? password)
    {
        password ??= string.Empty;
        var errors = new List<IdentityError>();

        if (!password.Any(char.IsLetter) || !password.Any(char.IsDigit))
            errors.Add(new IdentityError { Code = "PasswordLettersAndDigits", Description = "Use at least one letter and one digit." });

        var local = user.Email?.Split('@')[0];
        if (local is { Length: >= 3 } && password.Contains(local, StringComparison.OrdinalIgnoreCase))
            errors.Add(new IdentityError { Code = "PasswordContainsEmail", Description = "The password must not contain your e-mail address." });

        return Task.FromResult(errors.Count == 0 ? IdentityResult.Success : IdentityResult.Failed(errors.ToArray()));
    }
}
