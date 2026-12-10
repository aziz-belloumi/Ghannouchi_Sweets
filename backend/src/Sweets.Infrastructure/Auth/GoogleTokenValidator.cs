using Google.Apis.Auth;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sweets.Infrastructure.Auth;

public class GoogleSettings
{
    public const string SectionName = "Google";

    /// <summary>OAuth 2.0 web client id from Google Cloud Console (…apps.googleusercontent.com).</summary>
    public string ClientId { get; set; } = string.Empty;

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ClientId);
}

/// <summary>Who Google says signed in. <see cref="Subject"/> is Google's stable account id.</summary>
public sealed record GoogleIdentity(string Subject, string Email, bool EmailVerified, string? Name);

public interface IGoogleTokenValidator
{
    /// <summary>The identity in a Google ID token, or null when the token is not valid for this app.</summary>
    Task<GoogleIdentity?> ValidateAsync(string idToken, CancellationToken ct = default);
}

/// <summary>
/// Checks a Google ID token's signature (Google's published keys), issuer, expiry and audience
/// (our client id), so a token issued to another site cannot be replayed here.
/// </summary>
public class GoogleTokenValidator(IOptions<GoogleSettings> options, ILogger<GoogleTokenValidator> logger) : IGoogleTokenValidator
{
    public async Task<GoogleIdentity?> ValidateAsync(string idToken, CancellationToken ct = default)
    {
        var clientId = options.Value.ClientId;
        if (string.IsNullOrWhiteSpace(clientId) || string.IsNullOrWhiteSpace(idToken))
            return null;

        try
        {
            var payload = await GoogleJsonWebSignature.ValidateAsync(idToken, new GoogleJsonWebSignature.ValidationSettings
            {
                Audience = [clientId],
                IssuedAtClockTolerance = TimeSpan.FromSeconds(30),
                ExpirationTimeClockTolerance = TimeSpan.FromSeconds(30)
            });
            ct.ThrowIfCancellationRequested();

            if (string.IsNullOrWhiteSpace(payload.Subject) || string.IsNullOrWhiteSpace(payload.Email))
                return null;

            return new GoogleIdentity(payload.Subject, payload.Email, payload.EmailVerified, payload.Name);
        }
        catch (InvalidJwtException ex)
        {
            logger.LogInformation("Rejected a Google ID token: {Reason}", ex.Message);
            return null;
        }
    }
}
