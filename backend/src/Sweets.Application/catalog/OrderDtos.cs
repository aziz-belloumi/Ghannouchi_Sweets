using System.ComponentModel.DataAnnotations;
using Sweets.Domain.Orders;

namespace Sweets.Application.Catalog;

public class CustomBoxItem
{
    public Guid SweetId { get; set; }

    [Range(1, 500)]
    public int Quantity { get; set; }
}

public class CreateCustomBoxRequest
{
    public Guid BoxId { get; set; }

    [Range(1, 500)]
    public int BoxCapacity { get; set; } // e.g., 30

    [Required, MinLength(1)]
    public List<CustomBoxItem> Items { get; set; } = new();

    [Required]
    public CheckoutRequest? Checkout { get; set; }
}

/// <summary>How and when the customer receives the coffret. Enums travel as strings ("Delivery").</summary>
public class CheckoutRequest
{
    [Required]
    public FulfillmentMethod? Method { get; set; }

    [Required]
    public DateOnly? RequestedDate { get; set; }

    [Required]
    public DeliverySlot? Slot { get; set; }

    [Required, MaxLength(30)]
    public string Phone { get; set; } = string.Empty;

    [MaxLength(CheckoutDetails.AddressMaxLength)]
    public string? Address { get; set; }

    [MaxLength(CheckoutDetails.CityMaxLength)]
    public string? City { get; set; }

    public BoxFinish Finish { get; set; } = BoxFinish.Ivory;

    [MaxLength(CheckoutDetails.GiftMessageMaxLength)]
    public string? GiftMessage { get; set; }

    [MaxLength(CheckoutDetails.NotesMaxLength)]
    public string? Notes { get; set; }

    public CheckoutDetails ToDetails() => CheckoutDetails.Create(
        Method!.Value, RequestedDate!.Value, Slot!.Value, Phone, Address, City, Finish, GiftMessage, Notes);
}

public record PlacedOrderDto(Guid OrderId, string Reference);

// ---------- The customer's own orders ----------

public record MyOrderItemDto(Guid SweetId, string NameFr, string NameAr, int Quantity, decimal UnitPrice);

public record MyOrderSummaryDto(
    Guid Id,
    string Reference,
    DateTime CreatedAt,
    string Status,
    decimal TotalPrice,
    string BoxNameFr,
    string BoxNameAr,
    int PieceCount,
    string? Method,
    DateOnly? RequestedDate,
    string? Slot);

public record MyOrderDetailDto(
    Guid Id,
    string Reference,
    DateTime CreatedAt,
    DateTime? UpdatedAt,
    string Status,
    bool CanCancel,
    decimal TotalPrice,
    string BoxNameFr,
    string BoxNameAr,
    int BoxCapacity,
    string? Method,
    DateOnly? RequestedDate,
    string? Slot,
    string? Phone,
    string? Address,
    string? City,
    string? Finish,
    string? GiftMessage,
    string? Notes,
    IReadOnlyList<MyOrderItemDto> Items,
    IReadOnlyList<MyStatusStepDto> History);

/// <summary>When the order reached each status, oldest first.</summary>
public record MyStatusStepDto(string Status, DateTime At);
