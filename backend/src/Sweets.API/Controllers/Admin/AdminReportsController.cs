using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.API.Admin;
using Sweets.Application.Admin;
using Sweets.Application.Admin.Reports;
using Sweets.Domain.Orders;
using Sweets.Infrastructure.Persistence;

namespace Sweets.API.Controllers.Admin;

[ApiController]
[Route("api/admin/reports")]
[Authorize(Roles = "Admin")]
public class AdminReportsController(AppDbContext dbContext) : ControllerBase
{
    /// <summary>Three years is plenty for a sales report and keeps the query bounded.</summary>
    private const int MaxDays = 1096;

    /// <summary>The atelier is in Tunisia; report days follow its calendar, not UTC.</summary>
    private static readonly TimeZoneInfo ShopTimeZone = ResolveShopTimeZone();

    /// <summary>
    /// Totals for the orders placed between two dates (inclusive, shop time), compared with
    /// the previous period of the same length.
    /// </summary>
    [HttpGet("sales")]
    public async Task<ActionResult<SalesReportDto>> Sales(
        [FromQuery] DateOnly from,
        [FromQuery] DateOnly to,
        [FromQuery] ReportBasis basis = ReportBasis.Booked,
        CancellationToken ct = default)
    {
        if (from == default || to == default)
            return BadRequest(new { error = "Choose a start and an end date." });
        if (to < from)
            return BadRequest(new { error = "The end date must be on or after the start date." });

        var period = new ReportPeriod(from, to);
        if (period.Days > MaxDays)
            return BadRequest(new { error = "Choose a period of three years or less." });

        var previous = period.Previous();
        var calculator = new SalesReportCalculator(ShopTimeZone);
        var (start, end) = calculator.UtcBounds(period);
        var (previousStart, _) = calculator.UtcBounds(previous);

        // One query covers both the period and the comparison period.
        var orders = await dbContext.Orders
            .Include(o => o.Items)
            .AsNoTracking()
            .Where(o => o.CreatedAt >= previousStart && o.CreatedAt < end)
            .ToListAsync(ct);

        var current = orders.Where(o => o.CreatedAt >= start).ToList();
        var before = orders.Where(o => o.CreatedAt < start).ToList();

        var boxIds = orders.Select(o => o.BoxId).Distinct().ToList();
        var boxes = await dbContext.Boxes.AsNoTracking()
            .Where(b => boxIds.Contains(b.Id))
            .ToDictionaryAsync(b => b.Id, ct);

        // Fixed boxes have no item rows: their piece count is the box capacity.
        int Pieces(Order o) =>
            o.Items.Count > 0 ? o.Items.Sum(i => i.Quantity) : boxes.GetValueOrDefault(o.BoxId)?.Capacity ?? 0;

        var counted = current.Where(o => SalesReportCalculator.Counts(o, basis)).ToList();

        var byStatus = Enum.GetValues<OrderStatus>()
            .Select(s =>
            {
                var group = current.Where(o => o.Status == s).ToList();
                return new StatusTotalDto(s.ToString(), group.Count, group.Sum(o => o.TotalPrice));
            })
            .Where(s => s.Orders > 0)
            .ToList();

        var byBox = counted
            .GroupBy(o => o.BoxId)
            .Select(g => new BoxTotalDto(
                g.Key,
                boxes.GetValueOrDefault(g.Key)?.NameFr ?? "Unknown box",
                g.Count(),
                g.Sum(o => o.TotalPrice)))
            .OrderByDescending(b => b.Revenue)
            .ToList();

        var sweetQuantities = counted
            .SelectMany(o => o.Items)
            .GroupBy(i => i.SweetId)
            .Select(g => new { SweetId = g.Key, Quantity = g.Sum(i => i.Quantity) })
            .OrderByDescending(x => x.Quantity)
            .Take(8)
            .ToList();
        var sweetIds = sweetQuantities.Select(x => x.SweetId).ToList();
        var sweetNames = await dbContext.Sweets.AsNoTracking()
            .Where(s => sweetIds.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, s => s.NameFr, ct);

        var listed = current.OrderByDescending(o => o.CreatedAt).Take(SalesReportDto.MaxOrders).ToList();
        var projector = await OrderProjector.CreateAsync(dbContext, listed, ct);

        return Ok(new SalesReportDto(
            From: period.From,
            To: period.To,
            Granularity: period.Granularity.ToString(),
            Basis: basis.ToString(),
            Totals: calculator.Totals(current, basis, Pieces),
            PreviousFrom: previous.From,
            PreviousTo: previous.To,
            PreviousTotals: calculator.Totals(before, basis, Pieces),
            Series: calculator.Series(current, period, basis),
            ByStatus: byStatus,
            ByBox: byBox,
            TopSweets: sweetQuantities
                .Select(x => new TopSweetDto(x.SweetId, sweetNames.GetValueOrDefault(x.SweetId, "Unknown sweet"), x.Quantity))
                .ToList(),
            Orders: listed.Select(projector.ToSummary).ToList(),
            OrdersInPeriod: current.Count));
    }

    private static TimeZoneInfo ResolveShopTimeZone()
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
