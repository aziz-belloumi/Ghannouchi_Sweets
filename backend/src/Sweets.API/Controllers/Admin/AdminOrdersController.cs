using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.API.Admin;
using Sweets.Application.Admin;
using Sweets.Domain.Orders;
using Sweets.Infrastructure.Persistence;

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

        var query = dbContext.Orders.Include(o => o.Items).AsNoTracking();

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!Enum.TryParse<OrderStatus>(status, ignoreCase: true, out var parsed))
                return BadRequest(new { Error = $"Unknown status '{status}'." });
            query = query.Where(o => o.Status == parsed);
        }

        // Search needs the customer's name, which lives in the Identity tables,
        // so filtering happens after projection. Fine for a boutique's volume.
        var orders = await query.OrderByDescending(o => o.CreatedAt).ToListAsync(ct);
        var projector = await OrderProjector.CreateAsync(dbContext, orders, ct);
        var summaries = orders.Select(projector.ToSummary);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            summaries = summaries.Where(o =>
                o.Reference.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                o.CustomerName.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                o.CustomerEmail.Contains(term, StringComparison.OrdinalIgnoreCase));
        }

        var filtered = summaries.ToList();
        var pageItems = filtered.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return Ok(new PagedResult<AdminOrderSummaryDto>(pageItems, filtered.Count, page, pageSize));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<AdminOrderDetailDto>> GetOrder(Guid id, CancellationToken ct)
    {
        var order = await dbContext.Orders.Include(o => o.Items).AsNoTracking()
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

        var order = await dbContext.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order is null)
            return NotFound();

        var result = order.ChangeStatus(newStatus);
        if (!result.IsSuccess)
            return Conflict(new { Error = result.ErrorMessage });

        await dbContext.SaveChangesAsync(ct);

        var projector = await OrderProjector.CreateAsync(dbContext, [order], ct);
        return Ok(projector.ToDetail(order));
    }
}
