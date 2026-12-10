using Sweets.Domain.Common;

namespace Sweets.Domain.Orders;

public class Order
{
    /// <summary>Allowed forward moves; any non-final order may also be cancelled.</summary>
    private static readonly Dictionary<OrderStatus, OrderStatus> NextStep = new()
    {
        [OrderStatus.Pending] = OrderStatus.Confirmed,
        [OrderStatus.Confirmed] = OrderStatus.Preparing,
        [OrderStatus.Preparing] = OrderStatus.Ready,
        [OrderStatus.Ready] = OrderStatus.Delivered
    };

    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid UserId { get; private set; }
    public Guid BoxId { get; private set; }
    public decimal TotalPrice { get; private set; }
    public OrderStatus Status { get; private set; } = OrderStatus.Pending;
    public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; private set; }
    public List<OrderItem> Items { get; private set; } = new();

    private Order() { } // EF Core

    public Order(Guid userId, Guid boxId, decimal totalPrice, List<OrderItem> items)
    {
        UserId = userId;
        BoxId = boxId;
        TotalPrice = totalPrice;
        Items = items;
    }

    public bool IsFinal => Status is OrderStatus.Delivered or OrderStatus.Cancelled;

    /// <summary>The statuses this order may move to from its current status.</summary>
    public IReadOnlyList<OrderStatus> AllowedTransitions()
    {
        if (IsFinal)
            return Array.Empty<OrderStatus>();

        return NextStep.TryGetValue(Status, out var next)
            ? new[] { next, OrderStatus.Cancelled }
            : new[] { OrderStatus.Cancelled };
    }

    public Result ChangeStatus(OrderStatus newStatus)
    {
        if (newStatus == Status)
            return Result.Success();

        if (!AllowedTransitions().Contains(newStatus))
        {
            return Result.Failure(
                "InvalidStatusTransition",
                $"An order cannot move from {Status} to {newStatus}.");
        }

        Status = newStatus;
        UpdatedAt = DateTime.UtcNow;
        return Result.Success();
    }
}
