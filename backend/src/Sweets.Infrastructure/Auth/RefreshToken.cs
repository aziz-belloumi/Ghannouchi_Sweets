namespace Sweets.Infrastructure.Auth;

/// <summary>
/// One link in a chain of refresh tokens. Only a SHA-256 hash of the token is stored, so a
/// database leak does not hand out sessions. Every rotation stays in the same family; presenting
/// a token that was already rotated means it was stolen, and the whole family is revoked.
/// </summary>
public class RefreshToken
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string TokenHash { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    /// <summary>Shared by every token descending from the same sign-in.</summary>
    public Guid FamilyId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    /// <summary>Set when the token was rotated (rather than revoked by sign-out or theft).</summary>
    public DateTime? RotatedAt { get; set; }

    public bool IsActive(DateTime now) => RevokedAt is null && RotatedAt is null && ExpiresAt > now;
}
