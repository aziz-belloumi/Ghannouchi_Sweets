namespace Sweets.Domain.Entities;

public class Category
{
    public Guid Id { get; private set; }
    public string NameAr { get; private set; }
    public string NameFr { get; private set; }
    public string Slug { get; private set; }
    public string? ImageUrl { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }

    private Category()
    {
        NameAr = string.Empty;
        NameFr = string.Empty;
        Slug = string.Empty;
    }

    public Category(string nameAr, string nameFr, string slug, string? imageUrl = null, int sortOrder = 0)
    {
        Id = Guid.NewGuid();
        NameAr = nameAr;
        NameFr = nameFr;
        Slug = slug;
        ImageUrl = imageUrl;
        SortOrder = sortOrder;
        IsActive = true;
    }

    public void Update(string nameAr, string nameFr, string slug, string? imageUrl, int sortOrder)
    {
        if (string.IsNullOrWhiteSpace(nameFr) || string.IsNullOrWhiteSpace(nameAr))
            throw new ArgumentException("Both names are required.");
        if (string.IsNullOrWhiteSpace(slug))
            throw new ArgumentException("Slug is required.", nameof(slug));

        NameAr = nameAr.Trim();
        NameFr = nameFr.Trim();
        Slug = slug.Trim().ToLowerInvariant();
        ImageUrl = string.IsNullOrWhiteSpace(imageUrl) ? null : imageUrl.Trim();
        SortOrder = sortOrder;
    }

    public void SetActive(bool isActive) => IsActive = isActive;
}
