using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.Application.Catalog;
using Sweets.Domain.Entities;
using Sweets.Infrastructure.Persistence;

namespace Sweets.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SweetsController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetSweets()
    {
        var sweets = await dbContext.Sweets
            // A hidden category hides its sweets too.
            .Where(s => s.IsActive && dbContext.Categories.Any(c => c.Id == s.CategoryId && c.IsActive))
            .Select(s => new SweetDto(s.Id, s.NameAr, s.NameFr, s.PricePerPiece, s.ImageUrl, s.CategoryId))
            .ToListAsync();

        return Ok(sweets);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateSweet([FromBody] CreateSweetRequest request)
    {
        // 1. Check if Category exists
        var categoryExists = await dbContext.Categories.AnyAsync(c => c.Id == request.CategoryId);
        if (!categoryExists)
            return BadRequest(new { Error = "Category does not exist." });

        try
        {
            var sweet = new Sweet(
                request.NameAr,
                request.NameFr,
                request.PricePerPiece,
                request.CategoryId,
                request.ImageUrl);

            dbContext.Sweets.Add(sweet);
            await dbContext.SaveChangesAsync();

            return CreatedAtAction(nameof(GetSweets), new { id = sweet.Id }, sweet);
        }
        catch (Exception)
        {
            return StatusCode(500, new { Error = "An error occurred while saving the sweet." });
        }
    }
}