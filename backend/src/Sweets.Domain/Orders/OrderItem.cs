namespace Sweets.Domain.Orders;

public class OrderItem
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid SweetId { get; private set; }
    public int Quantity { get; private set; }

    private OrderItem() { } // EF Core

    public OrderItem(Guid sweetId, int quantity)
    {
        SweetId = sweetId;
        Quantity = quantity;
    }
}