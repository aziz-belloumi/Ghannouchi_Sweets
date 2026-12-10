using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Sweets.Infrastructure.Identity;
using Sweets.Infrastructure.Persistence;

namespace Sweets.Infrastructure.Auth;

public enum RefreshOutcome
{
    Rotated,
    /// <summary>Unknown, expired or signed-out token.</summary>
    Invalid,
    /// <summary>A token that was already rotated came back: the session is revoked.</summary>
    Reused
}

public sealed record RefreshResult(RefreshOutcome Outcome, string? UserId = null, string? NewToken = null);

public class RefreshTokenService(AppDbContext db, IOptions<JwtSettings> options, TimeProvider clock)
{
    private readonly JwtSettings _settings = options.Value;

    /// <summary>Starts a new session family and returns the raw token for the client.</summary>
    public async Task<string> IssueAsync(string userId, CancellationToken ct = default)
    {
        var raw = NewToken();
        db.RefreshTokens.Add(NewRow(raw, userId, Guid.NewGuid()));
        await db.SaveChangesAsync(ct);
        return raw;
    }

    /// <summary>Exchanges a token for its successor. Reusing a rotated token revokes its family.</summary>
    public async Task<RefreshResult> RotateAsync(string rawToken, CancellationToken ct = default)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var stored = await FindAsync(rawToken, ct);
        if (stored is null)
            return new RefreshResult(RefreshOutcome.Invalid);

        if (stored.RotatedAt is not null)
        {
            await RevokeFamilyAsync(stored.FamilyId, now, ct);
            return new RefreshResult(RefreshOutcome.Reused);
        }

        if (!stored.IsActive(now))
            return new RefreshResult(RefreshOutcome.Invalid);

        stored.RotatedAt = now;
        var raw = NewToken();
        db.RefreshTokens.Add(NewRow(raw, stored.UserId, stored.FamilyId));
        await db.SaveChangesAsync(ct);
        return new RefreshResult(RefreshOutcome.Rotated, stored.UserId, raw);
    }

    /// <summary>Sign-out: ends the session the token belongs to. Unknown tokens are ignored.</summary>
    public async Task RevokeAsync(string rawToken, CancellationToken ct = default)
    {
        var stored = await FindAsync(rawToken, ct);
        if (stored is not null)
            await RevokeFamilyAsync(stored.FamilyId, clock.GetUtcNow().UtcDateTime, ct);
    }

    /// <summary>Ends every session of a user, e.g. after a password change or lockout.</summary>
    public Task<int> RevokeAllAsync(string userId, CancellationToken ct = default)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        return db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, now), ct);
    }

    /// <summary>Deletes tokens that expired more than a day ago; they can no longer prove anything.</summary>
    public Task<int> PurgeExpiredAsync(CancellationToken ct = default)
    {
        var cutoff = clock.GetUtcNow().UtcDateTime.AddDays(-1);
        return db.RefreshTokens.Where(t => t.ExpiresAt < cutoff).ExecuteDeleteAsync(ct);
    }

    public static string Hash(string rawToken) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(rawToken)));

    private Task<RefreshToken?> FindAsync(string rawToken, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(rawToken))
            return Task.FromResult<RefreshToken?>(null);
        var hash = Hash(rawToken);
        return db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
    }

    private Task RevokeFamilyAsync(Guid familyId, DateTime now, CancellationToken ct) =>
        db.RefreshTokens
            .Where(t => t.FamilyId == familyId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, now), ct);

    private RefreshToken NewRow(string raw, string userId, Guid familyId)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        return new RefreshToken
        {
            TokenHash = Hash(raw),
            UserId = userId,
            FamilyId = familyId,
            CreatedAt = now,
            ExpiresAt = now.AddDays(Math.Max(1, _settings.RefreshTokenDays))
        };
    }

    private static string NewToken() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
}
