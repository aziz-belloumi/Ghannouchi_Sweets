using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.Domain.Entities;
using Sweets.Infrastructure.Persistence;

namespace Sweets.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BoxesController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetBoxes()
    {
        var boxes = await dbContext.Boxes
            .Where(b => b.IsActive)
            .Select(b => new { b.Id, b.NameAr, b.NameFr, b.Capacity, b.FixedPrice, PriceMode = b.PriceMode.ToString() })
            .ToListAsync();
        return Ok(boxes);
    }

    // Catalog changes go through the admin API (api/admin/catalog), which validates them.
}
