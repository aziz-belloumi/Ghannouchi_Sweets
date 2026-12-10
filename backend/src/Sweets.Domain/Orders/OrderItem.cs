namespace Sweets.Domain.Orders;

public class OrderItem
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid SweetId { get; private set; }
    public int Quantity { get; private set; }

    // Copied from the sweet when the order is placed, so later price or name changes
    // never alter an order that was already made.
    public decimal UnitPrice { get; private set; }
    public string SweetNameFr { get; private set; } = string.Empty;
    public string SweetNameAr { get; private set; } = string.Empty;

    private OrderItem() { } // EF Core

    public OrderItem(Guid sweetId, int quantity, decimal unitPrice, string sweetNameFr, string sweetNameAr)
    {
        SweetId = sweetId;
        Quantity = quantity;
        UnitPrice = unitPrice;
        SweetNameFr = sweetNameFr;
        SweetNameAr = sweetNameAr;
    }

    public decimal LineTotal => UnitPrice * Quantity;
}