using Sweets.Domain.Boxes;

namespace Sweets.Domain.Orders;

public class Order
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid UserId { get; private set; } // Will link to ApplicationUser later
    public Guid BoxId { get; private set; }
    public decimal TotalPrice { get; private set; }
    public DateTime CreatedAt { get; private set; } = DateTime.UtcNow;
    public List<OrderItem> Items { get; private set; } = new();

    private Order() { } // EF Core

    public Order(Guid userId, Guid boxId, decimal totalPrice, List<OrderItem> items)
    {
        UserId = userId;
        BoxId = boxId;
        TotalPrice = totalPrice;
        Items = items;
    }
}