using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.Application.Admin;
using Sweets.Domain.Orders;
using Sweets.Infrastructure.Identity;
using Sweets.Infrastructure.Persistence;

namespace Sweets.API.Controllers.Admin;

[ApiController]
[Route("api/admin/customers")]
[Authorize(Roles = "Admin")]
public class AdminCustomersController(
    AppDbContext dbContext,
    UserManager<ApplicationUser> userManager) : ControllerBase
{
    /// <summary>Every registered customer (admins excluded) with their order history totals.</summary>
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<AdminCustomerDto>>> GetCustomers(CancellationToken ct)
    {
        var adminIds = (await userManager.GetUsersInRoleAsync("Admin")).Select(a => a.Id).ToHashSet();

        var users = await dbContext.Users
            .AsNoTracking()
            .Select(u => new { u.Id, u.FullName, u.Email })
            .ToListAsync(ct);

        var orderStats = (await dbContext.Orders
                .AsNoTracking()
                .Select(o => new { o.UserId, o.TotalPrice, o.CreatedAt, o.Status })
                .ToListAsync(ct))
            .GroupBy(o => o.UserId)
            .ToDictionary(
                g => g.Key,
                g => new
                {
                    Count = g.Count(),
                    Spent = g.Where(o => o.Status != OrderStatus.Cancelled).Sum(o => o.TotalPrice),
                    Last = g.Max(o => o.CreatedAt)
                });

        var customers = users
            .Where(u => !adminIds.Contains(u.Id))
            .Select(u =>
            {
                var hasStats = Guid.TryParse(u.Id, out var guid) && orderStats.ContainsKey(guid);
                var stats = hasStats ? orderStats[guid] : null;
                return new AdminCustomerDto(
                    u.Id,
                    u.FullName,
                    u.Email ?? string.Empty,
                    stats?.Count ?? 0,
                    stats?.Spent ?? 0,
                    stats?.Last);
            })
            .OrderByDescending(c => c.TotalSpent)
            .ThenBy(c => c.FullName)
            .ToList();

        return Ok(customers);
    }
}
