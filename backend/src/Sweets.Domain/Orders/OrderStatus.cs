namespace Sweets.Domain.Orders;

/// <summary>
/// Lifecycle of an order in the kitchen. Values are persisted as integers,
/// so existing rows (default 0) are read as <see cref="Pending"/>.
/// </summary>
public enum OrderStatus
{
    Pending = 0,
    Confirmed = 1,
    Preparing = 2,
    Ready = 3,
    Delivered = 4,
    Cancelled = 5
}
