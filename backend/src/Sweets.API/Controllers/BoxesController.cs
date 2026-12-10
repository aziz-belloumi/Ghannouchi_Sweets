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

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateBox([FromBody] CreateBoxDto request)
    {
        // Note: If your Box constructor has a different signature, 
        // you might need to adjust the arguments here.
        var box = new Box(
            request.NameAr,
            request.NameFr,
            request.Capacity,
            BoxPriceMode.Fixed, // Assuming enum is in Sweets.Domain.Entities
            request.FixedPrice,
            request.ImageUrl,
            request.SortOrder);

        dbContext.Boxes.Add(box);
        await dbContext.SaveChangesAsync();

        return Ok(box);
    }
}

public class CreateBoxDto
{
    public string NameAr { get; set; } = string.Empty;
    public string NameFr { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public decimal FixedPrice { get; set; }
    public string? ImageUrl { get; set; }
    public int SortOrder { get; set; }
}