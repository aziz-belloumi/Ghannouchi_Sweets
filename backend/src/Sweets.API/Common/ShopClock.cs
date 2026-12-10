namespace Sweets.API.Common;

/// <summary>The atelier is in Tunisia: "today" and calendar days follow its clock, not UTC.</summary>
public static class ShopClock
{
    public static readonly TimeZoneInfo TimeZone = Resolve();

    public static DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TimeZone));

    private static TimeZoneInfo Resolve()
    {
        // IANA id works on Linux and on Windows with ICU; the Windows id is a fallback.
        foreach (var id in new[] { "Africa/Tunis", "W. Central Africa Standard Time" })
        {
            if (TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone))
                return zone;
        }
        // Tunisia is UTC+1 all year round.
        return TimeZoneInfo.CreateCustomTimeZone("Africa/Tunis", TimeSpan.FromHours(1), "Tunis", "Tunis");
    }
}
