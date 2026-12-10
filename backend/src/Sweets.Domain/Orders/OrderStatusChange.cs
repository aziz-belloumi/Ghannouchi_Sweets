namespace Sweets.Domain.Orders;

/// <summary>Who moved an order, from which status to which, and when.</summary>
public class OrderStatusChange
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid OrderId { get; private set; }
    /// <summary>Null for the moment the order was placed.</summary>
    public OrderStatus? FromStatus { get; private set; }
    public OrderStatus ToStatus { get; private set; }
    public DateTime ChangedAt { get; private set; }
    /// <summary>The user id of whoever made the change; null when unknown (older orders).</summary>
    public string? ChangedBy { get; private set; }
    /// <summary>Their name at the time, so the history reads well even if the account is renamed.</summary>
    public string? ChangedByName { get; private set; }

    private OrderStatusChange() { } // EF Core

    internal OrderStatusChange(OrderStatus? from, OrderStatus to, DateTime at, string? changedBy, string? changedByName)
    {
        FromStatus = from;
        ToStatus = to;
        ChangedAt = at;
        ChangedBy = changedBy;
        ChangedByName = changedByName;
    }
}
