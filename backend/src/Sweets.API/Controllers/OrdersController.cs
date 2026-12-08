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
        // 1. Build the BoxComposition for the validator
        var compositionItems = request.Items
            .Select(i => new BoxCompositionItem(i.SweetId, i.Quantity))
            .ToList();

        var composition = new BoxComposition(request.BoxCapacity, compositionItems);

        // 2. Validate using your Domain logic!
        var validationResult = BoxCompositionValidator.Validate(composition);
        if (!validationResult.IsSuccess)
            return BadRequest(new { Error = validationResult.ErrorCode });

        // 3. Get current user ID from JWT
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(userIdStr, out var userId))
            return Unauthorized();

        // 4. Calculate Price (Example: 2.5 per piece)
        // In a real app, you would fetch the actual Sweet prices from the DB here.
        var totalPrice = request.BoxCapacity * 2.5m;

        // 5. Create Order entities
        var orderItems = request.Items
            .Select(i => new OrderItem(i.SweetId, i.Quantity))
            .ToList();

        var order = new Order(userId, request.BoxId, totalPrice, orderItems);

        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync();

        return Ok(new { Message = "Custom box created successfully!", OrderId = order.Id });
    }
}