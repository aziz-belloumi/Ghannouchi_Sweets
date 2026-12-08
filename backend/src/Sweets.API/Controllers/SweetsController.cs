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
            .Where(s => s.IsActive)
            .Select(s => new SweetDto(s.Id, s.NameAr, s.NameFr, s.PricePerPiece, s.ImageUrl, s.CategoryId))
            .ToListAsync();

        return Ok(sweets);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")] // <--- Only Admins can do this!
    public async Task<IActionResult> CreateSweet([FromBody] CreateSweetRequest request)
    {
        var sweet = new Sweet(
            request.NameAr,
            request.NameFr,
            request.PricePerPiece,
            request.CategoryId,
            request.ImageUrl
            );

        dbContext.Sweets.Add(sweet);
        await dbContext.SaveChangesAsync();

        return CreatedAtAction(nameof(GetSweets), new { id = sweet.Id }, sweet);
    }
}