namespace Sweets.Application.Catalog;

// For returning a Category
public record CategoryDto(Guid Id, string NameAr, string NameFr, string Slug, string? ImageUrl, int SortOrder);

// For returning a Sweet
public record SweetDto(Guid Id, string NameAr, string NameFr, decimal PricePerPiece, string? ImageUrl, Guid CategoryId);

// For creating a new Sweet (Admin only)
public class CreateSweetRequest
{
    public string NameAr { get; set; } = string.Empty;
    public string NameFr { get; set; } = string.Empty;
    public decimal PricePerPiece { get; set; }
    public string? ImageUrl { get; set; }
    public Guid CategoryId { get; set; }
}