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

    // Catalog changes go through the admin API (api/admin/catalog), which validates them.
}
