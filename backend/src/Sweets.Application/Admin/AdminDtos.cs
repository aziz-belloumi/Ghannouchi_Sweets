using System.ComponentModel.DataAnnotations;

namespace Sweets.Application.Admin;

// ---------- Catalog (admin views include inactive records) ----------

public record AdminCategoryDto(
    Guid Id,
    string NameAr,
    string NameFr,
    string Slug,
    string? ImageUrl,
    int SortOrder,
    bool IsActive,
    int SweetCount);

public record AdminSweetDto(
    Guid Id,
    string NameAr,
    string NameFr,
    decimal PricePerPiece,
    string? ImageUrl,
    Guid CategoryId,
    string CategoryNameFr,
    bool IsActive);

public record AdminBoxDto(
    Guid Id,
    string NameAr,
    string NameFr,
    int Capacity,
    string PriceMode,
    decimal? FixedPrice,
    string? ImageUrl,
    int SortOrder,
    bool IsActive);

public class UpsertCategoryRequest
{
    [Required, MaxLength(200)]
    public string NameAr { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string NameFr { get; set; } = string.Empty;

    [Required, MaxLength(200), RegularExpression("^[a-z0-9]+(?:-[a-z0-9]+)*$",
        ErrorMessage = "Slug must be lowercase letters, digits and dashes.")]
    public string Slug { get; set; } = string.Empty;

    [MaxLength(500), ImageUrl]
    public string? ImageUrl { get; set; }

    [Range(0, 10000)]
    public int SortOrder { get; set; }
}

public class UpdateSweetRequest
{
    [Required, MaxLength(200)]
    public string NameAr { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string NameFr { get; set; } = string.Empty;

    [Range(0.01, 10000, ErrorMessage = "Price must be greater than 0.")]
    public decimal PricePerPiece { get; set; }

    [MaxLength(500), ImageUrl]
    public string? ImageUrl { get; set; }

    [Required]
    public Guid CategoryId { get; set; }
}

public class UpsertBoxRequest
{
    [Required, MaxLength(200)]
    public string NameAr { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string NameFr { get; set; } = string.Empty;

    /// <summary>A multiple of 6 (see Box.CapacityStep) so every split is whole.</summary>
    [Range(6, 300)]
    public int Capacity { get; set; }

    /// <summary>"Fixed" or "PerPiece".</summary>
    [Required]
    public string PriceMode { get; set; } = "PerPiece";

    public decimal? FixedPrice { get; set; }

    [MaxLength(500), ImageUrl]
    public string? ImageUrl { get; set; }

    [Range(0, 10000)]
    public int SortOrder { get; set; }
}

public class SetActiveRequest
{
    public bool IsActive { get; set; }
}

// ---------- Orders ----------

public record AdminOrderItemDto(Guid SweetId, string SweetNameFr, string SweetNameAr, int Quantity, decimal UnitPrice);

public record AdminOrderSummaryDto(
    Guid Id,
    string Reference,
    DateTime CreatedAt,
    string Status,
    decimal TotalPrice,
    string CustomerName,
    string CustomerEmail,
    string BoxNameFr,
    int PieceCount,
    string? Method,
    DateOnly? RequestedDate,
    string? Slot);

public record AdminOrderDetailDto(
    Guid Id,
    string Reference,
    DateTime CreatedAt,
    DateTime? UpdatedAt,
    string Status,
    IReadOnlyList<string> AllowedTransitions,
    decimal TotalPrice,
    Guid CustomerId,
    string CustomerName,
    string CustomerEmail,
    Guid BoxId,
    string BoxNameFr,
    int BoxCapacity,
    IReadOnlyList<AdminOrderItemDto> Items,
    string? Method,
    DateOnly? RequestedDate,
    string? Slot,
    string? Phone,
    string? Address,
    string? City,
    string? Finish,
    string? GiftMessage,
    string? Notes,
    IReadOnlyList<StatusChangeDto> History);

/// <summary>One step in an order's history. <c>By</c> is a display name ("Customer" for the buyer).</summary>
public record StatusChangeDto(string? From, string To, DateTime At, string? By);

public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

public class ChangeOrderStatusRequest
{
    [Required]
    public string Status { get; set; } = string.Empty;
}

// ---------- Customers ----------

public record AdminCustomerDto(
    string Id,
    string FullName,
    string Email,
    int OrderCount,
    decimal TotalSpent,
    DateTime? LastOrderAt);

// ---------- Dashboard ----------

public record DailyRevenueDto(DateOnly Date, decimal Revenue, int Orders);

public record StatusCountDto(string Status, int Count);

public record TopSweetDto(Guid SweetId, string NameFr, int Quantity);

public record DashboardDto(
    int TotalOrders,
    decimal TotalRevenue,
    decimal AverageOrderValue,
    int OpenOrders,
    int OrdersToday,
    int CustomerCount,
    int ActiveSweets,
    IReadOnlyList<DailyRevenueDto> RevenueLast14Days,
    IReadOnlyList<StatusCountDto> StatusBreakdown,
    IReadOnlyList<TopSweetDto> TopSweets,
    IReadOnlyList<AdminOrderSummaryDto> RecentOrders,
    int DueToday,
    IReadOnlyList<AdminOrderSummaryDto> Upcoming);
