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
    /// <summary>Sequential order number, assigned by the database.</summary>
    public int Number { get; private set; }
    public Guid UserId { get; private set; }
    public Guid BoxId { get; private set; }
    // The box as it was when ordered, so renaming or resizing it later never changes this order.
    // Empty on orders placed before these were recorded (filled from the box where it still exists).
    public string? BoxNameFr { get; private set; }
    public string? BoxNameAr { get; private set; }
    public int? BoxCapacity { get; private set; }
    public decimal TotalPrice { get; private set; }
    public OrderStatus Status { get; private set; } = OrderStatus.Pending;
    public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; private set; }
    public List<OrderItem> Items { get; private set; } = new();
    /// <summary>Every status the order went through, oldest first.</summary>
    public List<OrderStatusChange> History { get; private set; } = new();

    // Checkout details. Empty on orders placed before checkout existed.
    public FulfillmentMethod? Method { get; private set; }
    public DateOnly? RequestedDate { get; private set; }
    public DeliverySlot? Slot { get; private set; }
    public string? Phone { get; private set; }
    public string? Address { get; private set; }
    public string? City { get; private set; }
    public BoxFinish? Finish { get; private set; }
    public string? GiftMessage { get; private set; }
    public string? Notes { get; private set; }

    private Order() { } // EF Core

    /// <param name="checkout">Already validated with <see cref="CheckoutDetails.Validate"/>.</param>
    public Order(Guid userId, Guid boxId, decimal totalPrice, List<OrderItem> items, CheckoutDetails? checkout = null)
    {
        UserId = userId;
        BoxId = boxId;
        TotalPrice = totalPrice;
        Items = items;
        History.Add(new OrderStatusChange(null, OrderStatus.Pending, CreatedAt, userId.ToString(), null));

        if (checkout is not null)
        {
            Method = checkout.Method;
            RequestedDate = checkout.RequestedDate;
            Slot = checkout.Slot;
            Phone = checkout.Phone;
            Address = checkout.Address;
            City = checkout.City;
            Finish = checkout.Finish;
            GiftMessage = checkout.GiftMessage;
            Notes = checkout.Notes;
        }
    }

    /// <summary>Copies the box's name and size onto the order.</summary>
    public void RecordBox(string nameFr, string nameAr, int capacity)
    {
        BoxNameFr = nameFr;
        BoxNameAr = nameAr;
        BoxCapacity = capacity;
    }

    /// <summary>"MG-2026-0042". Orders saved before numbering keep a code derived from their id.</summary>
    public string Reference => Number > 0
        ? $"MG-{CreatedAt.Year}-{Number:D4}"
        : "MG-" + Id.ToString("N")[..8].ToUpperInvariant();

    /// <summary>Customers may cancel on their own only before the atelier has confirmed the order.</summary>
    public bool CanBeCancelledByCustomer => Status == OrderStatus.Pending;

    public Result CancelByCustomer(string? customerName = null)
    {
        if (!CanBeCancelledByCustomer)
        {
            return Result.Failure(
                "NotCancellable",
                "This order is already being prepared and can no longer be cancelled online. Please call the atelier.");
        }
        return ChangeStatus(OrderStatus.Cancelled, UserId.ToString(), customerName);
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

    /// <param name="changedBy">User id of whoever makes the change, kept in <see cref="History"/>.</param>
    public Result ChangeStatus(OrderStatus newStatus, string? changedBy = null, string? changedByName = null)
    {
        if (newStatus == Status)
            return Result.Success();

        if (!AllowedTransitions().Contains(newStatus))
        {
            return Result.Failure(
                "InvalidStatusTransition",
                $"An order cannot move from {Status} to {newStatus}.");
        }

        var now = DateTime.UtcNow;
        History.Add(new OrderStatusChange(Status, newStatus, now, changedBy, changedByName));
        Status = newStatus;
        UpdatedAt = now;
        return Result.Success();
    }
}
