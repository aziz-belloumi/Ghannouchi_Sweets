using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Sweets.Application.Catalog;
using Sweets.Domain.Boxes;
using Sweets.Domain.Orders;
using Sweets.Infrastructure.Persistence;
using System.Security.Claims;

namespace Sweets.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class OrdersController(AppDbContext dbContext) : ControllerBase
{
    [HttpPost("custom-box")]
    public async Task<IActionResult> CreateCustomBox([FromBody] CreateCustomBoxRequest request)
    {
        // 1. Validate the box composition
        var compositionItems = request.Items
            .Select(i => new BoxCompositionItem(i.SweetId, i.Quantity))
            .ToList();
        var composition = new BoxComposition(request.BoxCapacity, compositionItems);

        var validationResult = BoxCompositionValidator.Validate(composition);
        if (!validationResult.IsSuccess)
            return BadRequest(new { Error = validationResult.ErrorCode });

        // 2. Check if all Sweet IDs exist in the database
        var sweetIds = request.Items.Select(i => i.SweetId).ToList();
        // We use ToList() instead of ToListAsync() to bypass the .NET 10 compiler bug
        var existingSweetIds = dbContext.Sweets
            .Where(s => sweetIds.Contains(s.Id))
            .Select(s => s.Id)
            .ToList();

        if (existingSweetIds.Count != sweetIds.Distinct().Count())
            return BadRequest(new { Error = "One or more Sweet IDs do not exist." });

        // 3. Get current user ID
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(userIdStr, out var userId))
            return Unauthorized();

        var totalPrice = request.BoxCapacity * 2.5m;

        // 4. Create Order
        var orderItems = request.Items
            .Select(i => new OrderItem(i.SweetId, i.Quantity))
            .ToList();

        var order = new Order(userId, request.BoxId, totalPrice, orderItems);

        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync();

        return Ok(new { Message = "Custom box created successfully!", OrderId = order.Id });
    }

    [HttpPost("fixed-box")]
    public async Task<IActionResult> CreateFixedBox([FromBody] CreateFixedBoxRequest request)
    {
        // 1. Find the box in the database
        var box = await dbContext.Boxes.FindAsync(request.BoxId);
        if (box == null)
            return NotFound("Box not found.");

        // 2. Get current user ID
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(userIdStr, out var userId))
            return Unauthorized();

        // 3. Calculate Price (If the box has a fixed price, use it. Otherwise, calculate per piece)
        // For now, let's assume fixed price:
        var totalPrice = (box.FixedPrice ?? 0) * request.Quantity;

        // 4. Create the Order (No custom items, so the list is empty)
        var order = new Order(userId, box.Id, totalPrice, new List<OrderItem>());

        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync();

        return Ok(new { Message = "Fixed box ordered successfully!", OrderId = order.Id });
    }
}