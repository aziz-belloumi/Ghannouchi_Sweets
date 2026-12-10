using Sweets.Application.Admin.Reports;
using Sweets.Domain.Orders;
using Xunit;

namespace Sweets.Domain.Tests;

public class SalesReportCalculatorTests
{
    // Tunisia: UTC+1, no daylight saving.
    private static readonly SalesReportCalculator Calculator =
        new(TimeZoneInfo.CreateCustomTimeZone("Test/Tunis", TimeSpan.FromHours(1), "Tunis", "Tunis"));

    private static DateOnly D(int month, int day, int year = 2026) => new(year, month, day);

    private static Order NewOrder(decimal total, OrderStatus status = OrderStatus.Pending, Guid? userId = null)
    {
        var order = new Order(userId ?? Guid.NewGuid(), Guid.NewGuid(), total,
            new List<OrderItem> { new(Guid.NewGuid(), 10, 2.5m, "Baklawa", "بقلاوة") });
        if (status == OrderStatus.Cancelled)
        {
            order.ChangeStatus(OrderStatus.Cancelled);
        }
        else
        {
            foreach (var step in new[] { OrderStatus.Confirmed, OrderStatus.Preparing, OrderStatus.Ready, OrderStatus.Delivered })
            {
                if (status < step) break;
                order.ChangeStatus(step);
            }
        }
        return order;
    }

    [Fact]
    public void PreviousPeriod_HasTheSameLengthAndEndsTheDayBefore()
    {
        var previous = new ReportPeriod(D(12, 1), D(12, 10)).Previous();

        Assert.Equal(D(11, 21), previous.From);
        Assert.Equal(D(11, 30), previous.To);
    }

    [Theory]
    [InlineData(1, ReportGranularity.Day)]
    [InlineData(31, ReportGranularity.Day)]
    [InlineData(90, ReportGranularity.Week)]
    [InlineData(365, ReportGranularity.Month)]
    public void Granularity_FollowsThePeriodLength(int days, ReportGranularity expected)
    {
        var from = D(1, 1);
        Assert.Equal(expected, new ReportPeriod(from, from.AddDays(days - 1)).Granularity);
    }

    [Fact]
    public void WeekBuckets_EndOnSundayAndAreClippedToThePeriod()
    {
        // 60 days → weekly buckets, starting on a Wednesday.
        var period = new ReportPeriod(D(12, 2), D(1, 30, 2027));
        var buckets = SalesReportCalculator.Buckets(period).ToList();

        Assert.Equal((D(12, 2), D(12, 6)), buckets[0]);           // Wed → Sun
        Assert.Equal((D(12, 7), D(12, 13)), buckets[1]);          // full week
        Assert.Equal(D(1, 30, 2027), buckets[^1].End);            // clipped
        Assert.All(buckets.Skip(1), b => Assert.Equal(DayOfWeek.Monday, b.Start.DayOfWeek));
    }

    [Fact]
    public void MonthBuckets_CoverEachCalendarMonth()
    {
        var buckets = SalesReportCalculator.Buckets(new ReportPeriod(D(1, 15), D(12, 31))).ToList();

        Assert.Equal(12, buckets.Count);
        Assert.Equal((D(1, 15), D(1, 31)), buckets[0]);
        Assert.Equal((D(2, 1), D(2, 28)), buckets[1]);
    }

    [Fact]
    public void LocalDays_FollowTheShopTimeZone()
    {
        // 23:30 UTC on 9 Dec is already 00:30 on 10 Dec in Tunis.
        Assert.Equal(D(12, 10), Calculator.LocalDate(new DateTime(2026, 12, 9, 23, 30, 0, DateTimeKind.Utc)));

        var (start, end) = Calculator.UtcBounds(new ReportPeriod(D(12, 10), D(12, 10)));
        Assert.Equal(new DateTime(2026, 12, 9, 23, 0, 0, DateTimeKind.Utc), start);
        Assert.Equal(new DateTime(2026, 12, 10, 23, 0, 0, DateTimeKind.Utc), end);
    }

    [Fact]
    public void Totals_ExcludeCancelledOrders_AndReportThemSeparately()
    {
        var customer = Guid.NewGuid();
        var orders = new List<Order>
        {
            NewOrder(50m, OrderStatus.Delivered, customer),
            NewOrder(30m, OrderStatus.Pending, customer),
            NewOrder(20m, OrderStatus.Cancelled)
        };

        var totals = Calculator.Totals(orders, ReportBasis.Booked, o => o.Items.Sum(i => i.Quantity));

        Assert.Equal(80m, totals.Revenue);
        Assert.Equal(2, totals.Orders);
        Assert.Equal(40m, totals.AverageOrderValue);
        Assert.Equal(20, totals.Pieces);
        Assert.Equal(1, totals.Customers);
        Assert.Equal(1, totals.CancelledOrders);
        Assert.Equal(20m, totals.CancelledValue);
    }

    [Fact]
    public void DeliveredBasis_CountsOnlyDeliveredOrders()
    {
        var orders = new List<Order> { NewOrder(50m, OrderStatus.Delivered), NewOrder(30m, OrderStatus.Ready) };

        var totals = Calculator.Totals(orders, ReportBasis.Delivered, _ => 0);

        Assert.Equal(50m, totals.Revenue);
        Assert.Equal(1, totals.Orders);
    }

    [Fact]
    public void Series_KeepsEmptyDays_AndPlacesOrdersOnTheirLocalDay()
    {
        var today = Calculator.LocalDate(DateTime.UtcNow);
        var period = new ReportPeriod(today.AddDays(-6), today);
        var orders = new List<Order> { NewOrder(50m), NewOrder(25m), NewOrder(99m, OrderStatus.Cancelled) };

        var series = Calculator.Series(orders, period, ReportBasis.Booked);

        Assert.Equal(7, series.Count);
        Assert.Equal(75m, series[^1].Revenue);
        Assert.Equal(2, series[^1].Orders);
        Assert.All(series.SkipLast(1), p => Assert.Equal(0m, p.Revenue));
    }
}
