using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.API.Admin;
using Sweets.Application.Admin;
using Sweets.Domain.Orders;
using Sweets.Infrastructure.Persistence;
using System.Security.Claims;
using System.Text.RegularExpressions;

namespace Sweets.API.Controllers.Admin;

[ApiController]
[Route("api/admin/orders")]
[Authorize(Roles = "Admin")]
public class AdminOrdersController(AppDbContext dbContext) : ControllerBase
{
    private const int MaxPageSize = 100;

    /// <summary>
    /// Lists orders, newest first. <paramref name="status"/> filters by lifecycle status;
    /// <paramref name="search"/> matches the reference, customer name or email.
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<PagedResult<AdminOrderSummaryDto>>> GetOrders(
        [FromQuery] string? status,
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, MaxPageSize);

        var query = dbContext.Orders.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!Enum.TryParse<OrderStatus>(status, ignoreCase: true, out var parsed))
                return BadRequest(new { Error = $"Unknown status '{status}'." });
            query = query.Where(o => o.Status == parsed);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();

            // "MG-2026-0042", "0042" or "42" find the order by its number.
            var number = ParseOrderNumber(term);

            // Customers live in the Identity tables: match their name or e-mail there first.
            var pattern = $"%{EscapeLike(term)}%";
            var customerIds = (await dbContext.Users
                    .Where(u => EF.Functions.ILike(u.FullName, pattern, "\\") || EF.Functions.ILike(u.Email!, pattern, "\\"))
                    .Select(u => u.Id)
                    .Take(500)
                    .ToListAsync(ct))
                .Select(id => Guid.TryParse(id, out var g) ? g : Guid.Empty)
                .Where(g => g != Guid.Empty)
                .ToList();

            query = query.Where(o => (number != null && o.Number == number) || customerIds.Contains(o.UserId));
        }

        // Filtering, counting and paging all run in the database.
        var total = await query.CountAsync(ct);
        var pageOrders = await query
            .OrderByDescending(o => o.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Include(o => o.Items)
            .ToListAsync(ct);

        var projector = await OrderProjector.CreateAsync(dbContext, pageOrders, ct);
        var pageItems = pageOrders.Select(projector.ToSummary).ToList();

        return Ok(new PagedResult<AdminOrderSummaryDto>(pageItems, total, page, pageSize));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<AdminOrderDetailDto>> GetOrder(Guid id, CancellationToken ct)
    {
        var order = await dbContext.Orders.Include(o => o.Items).Include(o => o.History).AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order is null)
            return NotFound();

        var projector = await OrderProjector.CreateAsync(dbContext, [order], ct);
        return Ok(projector.ToDetail(order));
    }

    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<AdminOrderDetailDto>> ChangeStatus(
        Guid id,
        [FromBody] ChangeOrderStatusRequest request,
        CancellationToken ct)
    {
        if (!Enum.TryParse<OrderStatus>(request.Status, ignoreCase: true, out var newStatus))
            return BadRequest(new { Error = $"Unknown status '{request.Status}'." });

        var order = await dbContext.Orders.Include(o => o.Items).Include(o => o.History)
            .FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order is null)
            return NotFound();

        // Recorded in the order's history: which admin moved it.
        var result = order.ChangeStatus(
            newStatus,
            User.FindFirstValue(ClaimTypes.NameIdentifier),
            User.FindFirstValue("fullName"));
        if (!result.IsSuccess)
            return Conflict(new { Error = result.ErrorMessage });

        await dbContext.SaveChangesAsync(ct);

        var projector = await OrderProjector.CreateAsync(dbContext, [order], ct);
        return Ok(projector.ToDetail(order));
    }

    /// <summary>The order number in "MG-2026-0042", "2026-0042", "0042" or "42"; null otherwise.</summary>
    internal static int? ParseOrderNumber(string term)
    {
        var match = Regex.Match(term, @"^(?:MG-)?(?:\d{4}-)?0*(\d{1,9})$", RegexOptions.IgnoreCase);
        return match.Success && int.TryParse(match.Groups[1].Value, out var n) && n > 0 ? n : null;
    }

    private static string EscapeLike(string value) =>
        value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
