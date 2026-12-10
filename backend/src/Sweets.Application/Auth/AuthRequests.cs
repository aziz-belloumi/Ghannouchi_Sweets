using System.ComponentModel.DataAnnotations;

namespace Sweets.Application.Auth;

/// <summary>Customers sign up and sign in with Google: the ID token ("credential") from Google Identity Services.</summary>
public class GoogleSignInRequest
{
    [Required, MaxLength(4096)]
    public string Credential { get; set; } = string.Empty;
}

/// <summary>E-mail and password: the back office (admin accounts) only.</summary>
public class LoginRequest
{
    [Required, EmailAddress, MaxLength(256)]
    public string Email { get; set; } = string.Empty;

    [Required, MaxLength(128)]
    public string Password { get; set; } = string.Empty;
}

public class RefreshRequest
{
    [Required, MaxLength(200)]
    public string RefreshToken { get; set; } = string.Empty;
}
