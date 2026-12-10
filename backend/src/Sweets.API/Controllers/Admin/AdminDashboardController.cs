using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.API.Admin;
using Sweets.API.Common;
using Sweets.Application.Admin;
using Sweets.Domain.Orders;
using Sweets.Infrastructure.Identity;
using Sweets.Infrastructure.Persistence;

namespace Sweets.API.Controllers.Admin;

[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Roles = "Admin")]
public class AdminDashboardController(
    AppDbContext dbContext,
    UserManager<ApplicationUser> userManager) : ControllerBase
{
    private const int RevenueDays = 14;
    private const int UpcomingDays = 7;

    [HttpGet]
    public async Task<ActionResult<DashboardDto>> Get(CancellationToken ct)
    {
        var orders = await dbContext.Orders.Include(o => o.Items).AsNoTracking().ToListAsync(ct);

        // Cancelled orders never count towards revenue.
        var billable = orders.Where(o => o.Status != OrderStatus.Cancelled).ToList();
        var totalRevenue = billable.Sum(o => o.TotalPrice);
        // Days follow the atelier's calendar (Tunisia), like the sales report.
        var today = ShopClock.Today;
        DateOnly ShopDay(DateTime utc) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc, ShopClock.TimeZone));

        var revenueByDay = Enumerable.Range(0, RevenueDays)
            .Select(offset => today.AddDays(offset - RevenueDays + 1))
            .Select(day =>
            {
                var dayOrders = billable.Where(o => ShopDay(o.CreatedAt) == day).ToList();
                return new DailyRevenueDto(day, dayOrders.Sum(o => o.TotalPrice), dayOrders.Count);
            })
            .ToList();

        var statusBreakdown = Enum.GetValues<OrderStatus>()
            .Select(s => new StatusCountDto(s.ToString(), orders.Count(o => o.Status == s)))
            .ToList();

        var topSweetQuantities = billable
            .SelectMany(o => o.Items)
            .GroupBy(i => i.SweetId)
            .Select(g => new { SweetId = g.Key, Quantity = g.Sum(i => i.Quantity) })
            .OrderByDescending(x => x.Quantity)
            .Take(5)
            .ToList();

        var topIds = topSweetQuantities.Select(x => x.SweetId).ToList();
        var sweetNames = await dbContext.Sweets
            .Where(s => topIds.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, s => s.NameFr, ct);

        var topSweets = topSweetQuantities
            .Select(x => new TopSweetDto(x.SweetId, sweetNames.GetValueOrDefault(x.SweetId, "Unknown sweet"), x.Quantity))
            .ToList();

        var recent = orders.OrderByDescending(o => o.CreatedAt).Take(6).ToList();

        // The atelier's plan: open orders to hand over in the coming week, soonest first.
        var horizon = today.AddDays(UpcomingDays - 1);
        var upcoming = orders
            .Where(o => !o.IsFinal && o.RequestedDate is { } d && d >= today && d <= horizon)
            .OrderBy(o => o.RequestedDate).ThenBy(o => o.Slot).ThenBy(o => o.CreatedAt)
            .Take(20)
            .ToList();
        var dueToday = orders.Count(o => !o.IsFinal && o.RequestedDate == today);

        var projector = await OrderProjector.CreateAsync(dbContext, recent.Concat(upcoming).DistinctBy(o => o.Id).ToList(), ct);

        var admins = await userManager.GetUsersInRoleAsync("Admin");
        var customerCount = await dbContext.Users.CountAsync(ct) - admins.Count;

        var dto = new DashboardDto(
            TotalOrders: billable.Count,
            TotalRevenue: totalRevenue,
            AverageOrderValue: billable.Count == 0 ? 0 : Math.Round(totalRevenue / billable.Count, 3),
            OpenOrders: orders.Count(o => !o.IsFinal),
            OrdersToday: orders.Count(o => ShopDay(o.CreatedAt) == today),
            CustomerCount: Math.Max(0, customerCount),
            ActiveSweets: await dbContext.Sweets.CountAsync(s => s.IsActive, ct),
            RevenueLast14Days: revenueByDay,
            StatusBreakdown: statusBreakdown,
            TopSweets: topSweets,
            RecentOrders: recent.Select(projector.ToSummary).ToList(),
            DueToday: dueToday,
            Upcoming: upcoming.Select(projector.ToSummary).ToList());

        return Ok(dto);
    }
}
