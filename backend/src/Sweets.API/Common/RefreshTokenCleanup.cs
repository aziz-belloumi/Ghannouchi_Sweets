using Sweets.Infrastructure.Auth;

namespace Sweets.API.Common;

/// <summary>Once a day, deletes refresh tokens that expired, so the table does not grow forever.</summary>
public class RefreshTokenCleanup(IServiceScopeFactory scopes, ILogger<RefreshTokenCleanup> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromDays(1));
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                var removed = await scope.ServiceProvider.GetRequiredService<RefreshTokenService>().PurgeExpiredAsync(stoppingToken);
                if (removed > 0)
                    logger.LogInformation("Removed {Count} expired refresh tokens", removed);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Refresh token cleanup failed");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
