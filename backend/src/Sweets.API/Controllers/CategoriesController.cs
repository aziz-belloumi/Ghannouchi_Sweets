using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.Application.Catalog;
using Sweets.Domain.Entities;
using Sweets.Infrastructure.Persistence;

namespace Sweets.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CategoriesController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetCategories()
    {
        var categories = await dbContext.Categories
            .Where(c => c.IsActive)
            .OrderBy(c => c.SortOrder)
            .Select(c => new CategoryDto(c.Id, c.NameAr, c.NameFr, c.Slug, c.ImageUrl, c.SortOrder))
            .ToListAsync();

        return Ok(categories);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateCategory([FromBody] CategoryDto request)
    {
        // Note: Domain entities have private setters, so you might need a constructor here too.
        // For now, let's assume you have a constructor like this:
        var category = new Category(request.NameAr, request.NameFr, request.Slug, request.ImageUrl, request.SortOrder);

        dbContext.Categories.Add(category);
        await dbContext.SaveChangesAsync();

        return Ok(category);
    }
}

