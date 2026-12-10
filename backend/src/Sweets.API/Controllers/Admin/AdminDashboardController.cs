using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.API.Admin;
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

    [HttpGet]
    public async Task<ActionResult<DashboardDto>> Get(CancellationToken ct)
    {
        var orders = await dbContext.Orders.Include(o => o.Items).AsNoTracking().ToListAsync(ct);

        // Cancelled orders never count towards revenue.
        var billable = orders.Where(o => o.Status != OrderStatus.Cancelled).ToList();
        var totalRevenue = billable.Sum(o => o.TotalPrice);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var revenueByDay = Enumerable.Range(0, RevenueDays)
            .Select(offset => today.AddDays(offset - RevenueDays + 1))
            .Select(day =>
            {
                var dayOrders = billable.Where(o => DateOnly.FromDateTime(o.CreatedAt) == day).ToList();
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
        var projector = await OrderProjector.CreateAsync(dbContext, recent, ct);

        var admins = await userManager.GetUsersInRoleAsync("Admin");
        var customerCount = await dbContext.Users.CountAsync(ct) - admins.Count;

        var dto = new DashboardDto(
            TotalOrders: billable.Count,
            TotalRevenue: totalRevenue,
            AverageOrderValue: billable.Count == 0 ? 0 : Math.Round(totalRevenue / billable.Count, 3),
            OpenOrders: orders.Count(o => !o.IsFinal),
            OrdersToday: orders.Count(o => DateOnly.FromDateTime(o.CreatedAt) == today),
            CustomerCount: Math.Max(0, customerCount),
            ActiveSweets: await dbContext.Sweets.CountAsync(s => s.IsActive, ct),
            RevenueLast14Days: revenueByDay,
            StatusBreakdown: statusBreakdown,
            TopSweets: topSweets,
            RecentOrders: recent.Select(projector.ToSummary).ToList());

        return Ok(dto);
    }
}
