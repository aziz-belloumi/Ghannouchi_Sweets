using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace Sweets.API.Common;

/// <summary>Named rate-limit policies. Limits are per client IP, or per user once signed in.</summary>
public static class RateLimits
{
    /// <summary>Sign-in, sign-up, refresh, sign-out: 10 requests a minute per IP address.</summary>
    public const string Auth = "auth";

    /// <summary>Placing and cancelling orders: 10 a minute per customer.</summary>
    public const string Orders = "orders";

    public static IServiceCollection AddShopRateLimits(this IServiceCollection services)
    {
        return services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, ct) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                    context.HttpContext.Response.Headers.RetryAfter = ((int)retryAfter.TotalSeconds).ToString();
                await context.HttpContext.Response.WriteAsJsonAsync(
                    new { Error = "Too many requests. Please wait a moment and try again.", Code = "TooManyRequests" }, ct);
            };

            options.AddPolicy(Auth, http => RateLimitPartition.GetFixedWindowLimiter(
                ClientIp(http),
                _ => Window(10)));

            options.AddPolicy(Orders, http => RateLimitPartition.GetFixedWindowLimiter(
                http.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? ClientIp(http),
                _ => Window(10)));
        });
    }

    private static FixedWindowRateLimiterOptions Window(int permits) => new()
    {
        PermitLimit = permits,
        Window = TimeSpan.FromMinutes(1),
        QueueLimit = 0
    };

    // Behind a reverse proxy, configure ForwardedHeaders so this is the real client address.
    private static string ClientIp(HttpContext http) =>
        http.Connection.RemoteIpAddress?.ToString() ?? "unknown";
}
