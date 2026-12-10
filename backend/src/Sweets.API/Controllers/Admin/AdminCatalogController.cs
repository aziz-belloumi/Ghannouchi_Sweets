using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sweets.Application.Admin;
using Sweets.Domain.Entities;
using Sweets.Infrastructure.Persistence;

namespace Sweets.API.Controllers.Admin;

/// <summary>
/// Catalog management for the back office. Unlike the public catalog endpoints,
/// these return inactive records too. Records are never hard-deleted: orders keep
/// referencing them, so the admin deactivates instead.
/// </summary>
[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Admin")]
public class AdminCatalogController(AppDbContext dbContext) : ControllerBase
{
    // ---------------- Categories ----------------

    [HttpGet("categories")]
    public async Task<ActionResult<IReadOnlyList<AdminCategoryDto>>> GetCategories(CancellationToken ct)
    {
        var counts = await dbContext.Sweets
            .GroupBy(s => s.CategoryId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

        var categories = await dbContext.Categories.AsNoTracking()
            .OrderBy(c => c.SortOrder).ThenBy(c => c.NameFr)
            .ToListAsync(ct);

        return Ok(categories.Select(c => ToDto(c, counts.GetValueOrDefault(c.Id))).ToList());
    }

    [HttpPost("categories")]
    public async Task<ActionResult<AdminCategoryDto>> CreateCategory(
        [FromBody] UpsertCategoryRequest request, CancellationToken ct)
    {
        if (await SlugTakenAsync(request.Slug, null, ct))
            return Conflict(new { Error = $"The slug '{request.Slug}' is already used." });

        var category = new Category(request.NameAr.Trim(), request.NameFr.Trim(), request.Slug.Trim(),
            request.ImageUrl, request.SortOrder);
        dbContext.Categories.Add(category);
        await dbContext.SaveChangesAsync(ct);

        return Ok(ToDto(category, 0));
    }

    [HttpPut("categories/{id:guid}")]
    public async Task<ActionResult<AdminCategoryDto>> UpdateCategory(
        Guid id, [FromBody] UpsertCategoryRequest request, CancellationToken ct)
    {
        var category = await dbContext.Categories.FindAsync([id], ct);
        if (category is null)
            return NotFound();

        if (await SlugTakenAsync(request.Slug, id, ct))
            return Conflict(new { Error = $"The slug '{request.Slug}' is already used." });

        category.Update(request.NameAr, request.NameFr, request.Slug, request.ImageUrl, request.SortOrder);
        await dbContext.SaveChangesAsync(ct);

        var count = await dbContext.Sweets.CountAsync(s => s.CategoryId == id, ct);
        return Ok(ToDto(category, count));
    }

    [HttpPatch("categories/{id:guid}/active")]
    public async Task<ActionResult<AdminCategoryDto>> SetCategoryActive(
        Guid id, [FromBody] SetActiveRequest request, CancellationToken ct)
    {
        var category = await dbContext.Categories.FindAsync([id], ct);
        if (category is null)
            return NotFound();

        category.SetActive(request.IsActive);
        await dbContext.SaveChangesAsync(ct);

        var count = await dbContext.Sweets.CountAsync(s => s.CategoryId == id, ct);
        return Ok(ToDto(category, count));
    }

    // ---------------- Sweets ----------------

    [HttpGet("sweets")]
    public async Task<ActionResult<IReadOnlyList<AdminSweetDto>>> GetSweets(CancellationToken ct)
    {
        var sweets = await dbContext.Sweets.AsNoTracking()
            .Include(s => s.Category)
            .OrderBy(s => s.Category.SortOrder).ThenBy(s => s.NameFr)
            .ToListAsync(ct);

        return Ok(sweets.Select(ToDto).ToList());
    }

    [HttpPost("sweets")]
    public async Task<ActionResult<AdminSweetDto>> CreateSweet(
        [FromBody] UpdateSweetRequest request, CancellationToken ct)
    {
        if (!await dbContext.Categories.AnyAsync(c => c.Id == request.CategoryId, ct))
            return BadRequest(new { Error = "Category does not exist." });

        var sweet = new Sweet(request.NameAr.Trim(), request.NameFr.Trim(), request.PricePerPiece,
            request.CategoryId, string.IsNullOrWhiteSpace(request.ImageUrl) ? null : request.ImageUrl.Trim());
        dbContext.Sweets.Add(sweet);
        await dbContext.SaveChangesAsync(ct);

        await dbContext.Entry(sweet).Reference(s => s.Category).LoadAsync(ct);
        return Ok(ToDto(sweet));
    }

    [HttpPut("sweets/{id:guid}")]
    public async Task<ActionResult<AdminSweetDto>> UpdateSweet(
        Guid id, [FromBody] UpdateSweetRequest request, CancellationToken ct)
    {
        var sweet = await dbContext.Sweets.FindAsync([id], ct);
        if (sweet is null)
            return NotFound();

        if (!await dbContext.Categories.AnyAsync(c => c.Id == request.CategoryId, ct))
            return BadRequest(new { Error = "Category does not exist." });

        sweet.Update(request.NameAr, request.NameFr, request.PricePerPiece, request.CategoryId, request.ImageUrl);
        await dbContext.SaveChangesAsync(ct);

        await dbContext.Entry(sweet).Reference(s => s.Category).LoadAsync(ct);
        return Ok(ToDto(sweet));
    }

    [HttpPatch("sweets/{id:guid}/active")]
    public async Task<ActionResult<AdminSweetDto>> SetSweetActive(
        Guid id, [FromBody] SetActiveRequest request, CancellationToken ct)
    {
        var sweet = await dbContext.Sweets.Include(s => s.Category).FirstOrDefaultAsync(s => s.Id == id, ct);
        if (sweet is null)
            return NotFound();

        sweet.SetActive(request.IsActive);
        await dbContext.SaveChangesAsync(ct);
        return Ok(ToDto(sweet));
    }

    // ---------------- Boxes ----------------

    [HttpGet("boxes")]
    public async Task<ActionResult<IReadOnlyList<AdminBoxDto>>> GetBoxes(CancellationToken ct)
    {
        var boxes = await dbContext.Boxes.AsNoTracking()
            .OrderBy(b => b.SortOrder).ThenBy(b => b.Capacity)
            .ToListAsync(ct);

        return Ok(boxes.Select(ToDto).ToList());
    }

    [HttpPost("boxes")]
    public async Task<ActionResult<AdminBoxDto>> CreateBox([FromBody] UpsertBoxRequest request, CancellationToken ct)
    {
        if (!Enum.TryParse<BoxPriceMode>(request.PriceMode, ignoreCase: true, out var mode))
            return BadRequest(new { Error = $"Unknown price mode '{request.PriceMode}'." });

        var box = new Box(request.NameAr.Trim(), request.NameFr.Trim(), request.Capacity, mode,
            mode == BoxPriceMode.Fixed ? request.FixedPrice : null,
            string.IsNullOrWhiteSpace(request.ImageUrl) ? null : request.ImageUrl.Trim(),
            request.SortOrder);
        dbContext.Boxes.Add(box);
        await dbContext.SaveChangesAsync(ct);

        return Ok(ToDto(box));
    }

    [HttpPut("boxes/{id:guid}")]
    public async Task<ActionResult<AdminBoxDto>> UpdateBox(
        Guid id, [FromBody] UpsertBoxRequest request, CancellationToken ct)
    {
        if (!Enum.TryParse<BoxPriceMode>(request.PriceMode, ignoreCase: true, out var mode))
            return BadRequest(new { Error = $"Unknown price mode '{request.PriceMode}'." });

        var box = await dbContext.Boxes.FindAsync([id], ct);
        if (box is null)
            return NotFound();

        box.Update(request.NameAr, request.NameFr, request.Capacity, mode, request.FixedPrice,
            request.ImageUrl, request.SortOrder);
        await dbContext.SaveChangesAsync(ct);

        return Ok(ToDto(box));
    }

    [HttpPatch("boxes/{id:guid}/active")]
    public async Task<ActionResult<AdminBoxDto>> SetBoxActive(
        Guid id, [FromBody] SetActiveRequest request, CancellationToken ct)
    {
        var box = await dbContext.Boxes.FindAsync([id], ct);
        if (box is null)
            return NotFound();

        box.SetActive(request.IsActive);
        await dbContext.SaveChangesAsync(ct);
        return Ok(ToDto(box));
    }

    // ---------------- Helpers ----------------

    private Task<bool> SlugTakenAsync(string slug, Guid? exceptId, CancellationToken ct)
    {
        var normalized = slug.Trim().ToLowerInvariant();
        return dbContext.Categories.AnyAsync(c => c.Slug == normalized && c.Id != exceptId, ct);
    }

    private static AdminCategoryDto ToDto(Category c, int sweetCount) =>
        new(c.Id, c.NameAr, c.NameFr, c.Slug, c.ImageUrl, c.SortOrder, c.IsActive, sweetCount);

    private static AdminSweetDto ToDto(Sweet s) =>
        new(s.Id, s.NameAr, s.NameFr, s.PricePerPiece, s.ImageUrl, s.CategoryId, s.Category?.NameFr ?? string.Empty, s.IsActive);

    private static AdminBoxDto ToDto(Box b) =>
        new(b.Id, b.NameAr, b.NameFr, b.Capacity, b.PriceMode.ToString(), b.FixedPrice, b.ImageUrl, b.SortOrder, b.IsActive);
}
