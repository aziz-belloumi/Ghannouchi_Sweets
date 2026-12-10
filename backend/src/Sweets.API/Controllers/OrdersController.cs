using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Sweets.API.Common;
using Sweets.Application.Catalog;
using Sweets.Domain.Boxes;
using Sweets.Domain.Entities;
using Sweets.Domain.Orders;
using Sweets.Infrastructure.Persistence;
using System.Security.Claims;

namespace Sweets.API.Controllers;

/// <summary>Placing and following orders, for the signed-in customer.</summary>
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class OrdersController(AppDbContext dbContext) : ControllerBase
{
    /// <summary>Orders still waiting for the atelier that one customer may have at once.</summary>
    public const int MaxPendingOrders = 5;

    [HttpPost("custom-box")]
    [EnableRateLimiting(RateLimits.Orders)]
    public async Task<ActionResult<PlacedOrderDto>> CreateCustomBox([FromBody] CreateCustomBoxRequest request, CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        // 0. Keep one account from flooding the atelier with orders nobody will collect
        var pending = await dbContext.Orders.CountAsync(o => o.UserId == userId && o.Status == OrderStatus.Pending, ct);
        if (pending >= MaxPendingOrders)
            return Conflict(new
            {
                Error = $"You already have {pending} orders waiting for confirmation. Please wait for the atelier, or cancel one.",
                Code = "TooManyPendingOrders"
            });

        // 1. How and when the coffret is handed over
        var checkout = request.Checkout!.ToDetails();
        var checkoutResult = checkout.Validate(ShopClock.Today);
        if (!checkoutResult.IsSuccess)
            return BadRequest(new { Error = checkoutResult.ErrorMessage, Code = checkoutResult.ErrorCode });

        // 2. The box must exist, be on sale, and match the capacity the client composed for
        var box = await dbContext.Boxes.FirstOrDefaultAsync(b => b.Id == request.BoxId && b.IsActive, ct);
        if (box == null)
            return BadRequest(new { Error = "This coffret is no longer available.", Code = "BoxUnavailable" });
        if (box.Capacity != request.BoxCapacity)
            return BadRequest(new { Error = "Box capacity does not match the selected box.", Code = "CapacityMismatch" });

        // 3. The composition follows the house ratios
        var composition = new BoxComposition(
            request.BoxCapacity,
            request.Items.Select(i => new BoxCompositionItem(i.SweetId, i.Quantity)).ToList());
        var validationResult = BoxCompositionValidator.Validate(composition);
        if (!validationResult.IsSuccess)
            return BadRequest(new { Error = validationResult.ErrorMessage, Code = validationResult.ErrorCode });

        // 4. Every sweet exists and is on sale (its category included)
        var sweetIds = request.Items.Select(i => i.SweetId).Distinct().ToList();
        // ToList() instead of ToListAsync(): works around a .NET 10 compiler issue.
        var sweets = dbContext.Sweets
            .Where(s => sweetIds.Contains(s.Id) && s.IsActive)
            .Join(dbContext.Categories.Where(c => c.IsActive), s => s.CategoryId, c => c.Id, (s, _) => s)
            .ToList()
            .ToDictionary(s => s.Id);
        if (sweets.Count != sweetIds.Count)
            return BadRequest(new { Error = "One or more sweets are no longer available.", Code = "SweetUnavailable" });

        // 5. Price: a fixed-price box costs its price; otherwise the sum of its pieces.
        //    Prices and names are copied onto the order so later catalog changes never alter it.
        var items = request.Items
            .Select(i =>
            {
                var sweet = sweets[i.SweetId];
                return new OrderItem(i.SweetId, i.Quantity, sweet.PricePerPiece, sweet.NameFr, sweet.NameAr);
            })
            .ToList();
        var totalPrice = box.PriceMode == BoxPriceMode.Fixed && box.FixedPrice is > 0
            ? box.FixedPrice.Value
            : items.Sum(i => i.LineTotal);

        var order = new Order(userId, box.Id, totalPrice, items, checkout);
        order.RecordBox(box.NameFr, box.NameAr, box.Capacity);
        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync(ct); // assigns the order number

        return Ok(new PlacedOrderDto(order.Id, order.Reference));
    }

    /// <summary>The signed-in customer's orders, newest first.</summary>
    [HttpGet("mine")]
    public async Task<ActionResult<IReadOnlyList<MyOrderSummaryDto>>> Mine(CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var orders = await dbContext.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Where(o => o.UserId == userId)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync(ct);
        var boxes = await LoadBoxesAsync(orders, ct);

        return Ok(orders.Select(o =>
        {
            var box = boxes.GetValueOrDefault(o.BoxId);
            return new MyOrderSummaryDto(
                o.Id,
                o.Reference,
                o.CreatedAt,
                o.Status.ToString(),
                o.TotalPrice,
                o.BoxNameFr ?? box?.NameFr ?? string.Empty,
                o.BoxNameAr ?? box?.NameAr ?? string.Empty,
                o.Items.Sum(i => i.Quantity),
                o.Method?.ToString(),
                o.RequestedDate,
                o.Slot?.ToString());
        }).ToList());
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<MyOrderDetailDto>> Get(Guid id, CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var order = await FindOwnOrderAsync(id, userId, ct);
        return order is null ? NotFound() : Ok(await ToDetailAsync(order, ct));
    }

    /// <summary>Customers can cancel while the order is still pending; after that, they call the atelier.</summary>
    [HttpPost("{id:guid}/cancel")]
    [EnableRateLimiting(RateLimits.Orders)]
    public async Task<ActionResult<MyOrderDetailDto>> Cancel(Guid id, CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var order = await FindOwnOrderAsync(id, userId, ct, tracking: true);
        if (order is null)
            return NotFound();

        var result = order.CancelByCustomer(User.FindFirstValue("fullName"));
        if (!result.IsSuccess)
            return Conflict(new { Error = result.ErrorMessage, Code = result.ErrorCode });

        await dbContext.SaveChangesAsync(ct);
        return Ok(await ToDetailAsync(order, ct));
    }

    private bool TryGetUserId(out Guid userId) =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    /// <summary>Another customer's order is reported as missing, never as forbidden.</summary>
    private Task<Order?> FindOwnOrderAsync(Guid id, Guid userId, CancellationToken ct, bool tracking = false)
    {
        var query = dbContext.Orders.Include(o => o.Items).Include(o => o.History)
            .Where(o => o.Id == id && o.UserId == userId);
        return (tracking ? query : query.AsNoTracking()).FirstOrDefaultAsync(ct);
    }

    private async Task<Dictionary<Guid, Box>> LoadBoxesAsync(IEnumerable<Order> orders, CancellationToken ct)
    {
        var boxIds = orders.Select(o => o.BoxId).Distinct().ToList();
        return await dbContext.Boxes.AsNoTracking().Where(b => boxIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, ct);
    }

    private async Task<MyOrderDetailDto> ToDetailAsync(Order order, CancellationToken ct)
    {
        var box = (await LoadBoxesAsync([order], ct)).GetValueOrDefault(order.BoxId);

        return new MyOrderDetailDto(
            order.Id,
            order.Reference,
            order.CreatedAt,
            order.UpdatedAt,
            order.Status.ToString(),
            order.CanBeCancelledByCustomer,
            order.TotalPrice,
            order.BoxNameFr ?? box?.NameFr ?? string.Empty,
            order.BoxNameAr ?? box?.NameAr ?? string.Empty,
            order.BoxCapacity ?? box?.Capacity ?? order.Items.Sum(i => i.Quantity),
            order.Method?.ToString(),
            order.RequestedDate,
            order.Slot?.ToString(),
            order.Phone,
            order.Address,
            order.City,
            order.Finish?.ToString(),
            order.GiftMessage,
            order.Notes,
            order.Items
                .Select(i => new MyOrderItemDto(i.SweetId, i.SweetNameFr, i.SweetNameAr, i.Quantity, i.UnitPrice))
                .ToList(),
            order.History
                .OrderBy(h => h.ChangedAt)
                .Select(h => new MyStatusStepDto(h.ToStatus.ToString(), h.ChangedAt))
                .ToList());
    }
}
