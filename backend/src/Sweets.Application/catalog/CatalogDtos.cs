using System.ComponentModel.DataAnnotations;

namespace Sweets.Application.Catalog;

public record CategoryDto(Guid Id, string NameAr, string NameFr, string Slug, string? ImageUrl, int SortOrder);

public record SweetDto(Guid Id, string NameAr, string NameFr, decimal PricePerPiece, string? ImageUrl, Guid CategoryId);

public class CreateSweetRequest
{
    [Required]
    public string NameAr { get; set; } = string.Empty;

    [Required]
    public string NameFr { get; set; } = string.Empty;

    [Range(0.01, 10000, ErrorMessage = "Price must be greater than 0.")]
    public decimal PricePerPiece { get; set; }

    public string? ImageUrl { get; set; }

    [Required]
    public Guid CategoryId { get; set; }
}