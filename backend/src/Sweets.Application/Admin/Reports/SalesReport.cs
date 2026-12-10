using Sweets.Domain.Orders;

namespace Sweets.Application.Admin.Reports;

public enum ReportGranularity { Day, Week, Month }

/// <summary>Which orders count towards the totals.</summary>
public enum ReportBasis
{
    /// <summary>Every order that was not cancelled (what has been sold).</summary>
    Booked,
    /// <summary>Only delivered orders (what has been handed over).</summary>
    Delivered
}

/// <summary>An inclusive range of calendar days in the shop's time zone.</summary>
public sealed record ReportPeriod(DateOnly From, DateOnly To)
{
    public int Days => To.DayNumber - From.DayNumber + 1;

    /// <summary>The period of the same length that ends the day before this one starts.</summary>
    public ReportPeriod Previous() => new(From.AddDays(-Days), From.AddDays(-1));

    /// <summary>Days up to a month, weeks up to ~6 months, months beyond.</summary>
    public ReportGranularity Granularity => Days switch
    {
        <= 31 => ReportGranularity.Day,
        <= 183 => ReportGranularity.Week,
        _ => ReportGranularity.Month
    };
}

public record PeriodTotals(
    decimal Revenue,
    int Orders,
    decimal AverageOrderValue,
    int Pieces,
    int Customers,
    int CancelledOrders,
    decimal CancelledValue);

public record SeriesPoint(DateOnly Start, DateOnly End, decimal Revenue, int Orders);

/// <summary>
/// Pure calculations behind the sales report: local-day boundaries, totals and the time series.
/// Orders are stored in UTC; the shop works in its own time zone, so an order placed at
/// 00:30 in Tunis belongs to that day even though it is still the previous day in UTC.
/// </summary>
public sealed class SalesReportCalculator(TimeZoneInfo timeZone)
{
    public DateOnly LocalDate(DateTime utc) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), timeZone));

    /// <summary>UTC instants covering the period: [start of From, start of the day after To).</summary>
    public (DateTime StartUtc, DateTime EndUtcExclusive) UtcBounds(ReportPeriod period) =>
        (ToUtc(period.From), ToUtc(period.To.AddDays(1)));

    public static bool Counts(Order order, ReportBasis basis) => basis switch
    {
        ReportBasis.Delivered => order.Status == OrderStatus.Delivered,
        _ => order.Status != OrderStatus.Cancelled
    };

    public PeriodTotals Totals(IReadOnlyCollection<Order> orders, ReportBasis basis, Func<Order, int> pieceCount)
    {
        var counted = orders.Where(o => Counts(o, basis)).ToList();
        var cancelled = orders.Where(o => o.Status == OrderStatus.Cancelled).ToList();
        var revenue = counted.Sum(o => o.TotalPrice);

        return new PeriodTotals(
            Revenue: revenue,
            Orders: counted.Count,
            AverageOrderValue: counted.Count == 0 ? 0 : Math.Round(revenue / counted.Count, 3),
            Pieces: counted.Sum(pieceCount),
            Customers: counted.Select(o => o.UserId).Distinct().Count(),
            CancelledOrders: cancelled.Count,
            CancelledValue: cancelled.Sum(o => o.TotalPrice));
    }

    /// <summary>One point per day, week (Monday-based) or month, clipped to the period, with empty buckets kept.</summary>
    public IReadOnlyList<SeriesPoint> Series(IReadOnlyCollection<Order> orders, ReportPeriod period, ReportBasis basis)
    {
        var byDay = orders
            .Where(o => Counts(o, basis))
            .GroupBy(o => LocalDate(o.CreatedAt))
            .ToDictionary(g => g.Key, g => (Revenue: g.Sum(o => o.TotalPrice), Count: g.Count()));

        var points = new List<SeriesPoint>();
        foreach (var (start, end) in Buckets(period))
        {
            decimal revenue = 0;
            var count = 0;
            for (var day = start; day <= end; day = day.AddDays(1))
            {
                if (byDay.TryGetValue(day, out var totals))
                {
                    revenue += totals.Revenue;
                    count += totals.Count;
                }
            }
            points.Add(new SeriesPoint(start, end, revenue, count));
        }
        return points;
    }

    public static IEnumerable<(DateOnly Start, DateOnly End)> Buckets(ReportPeriod period)
    {
        var cursor = period.From;
        while (cursor <= period.To)
        {
            var bucketEnd = period.Granularity switch
            {
                ReportGranularity.Day => cursor,
                // Weeks end on Sunday.
                ReportGranularity.Week => cursor.AddDays((7 - (int)cursor.DayOfWeek) % 7),
                _ => new DateOnly(cursor.Year, cursor.Month, 1).AddMonths(1).AddDays(-1)
            };
            if (bucketEnd > period.To)
                bucketEnd = period.To;

            yield return (cursor, bucketEnd);
            cursor = bucketEnd.AddDays(1);
        }
    }

    private DateTime ToUtc(DateOnly localDay) =>
        TimeZoneInfo.ConvertTimeToUtc(localDay.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified), timeZone);
}
