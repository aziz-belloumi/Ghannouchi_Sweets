using Sweets.Domain.Entities;
using Sweets.Domain.Orders;

namespace Sweets.Domain.Tests;

public class OrderHistoryTests
{
    [Fact]
    public void New_order_starts_its_history_as_placed_by_the_customer()
    {
        var customer = Guid.NewGuid();
        var order = new Order(customer, Guid.NewGuid(), 30m, new List<OrderItem>());

        var placed = Assert.Single(order.History);
        Assert.Null(placed.FromStatus);
        Assert.Equal(OrderStatus.Pending, placed.ToStatus);
        Assert.Equal(customer.ToString(), placed.ChangedBy);
    }

    [Fact]
    public void Each_status_change_is_recorded_with_who_made_it()
    {
        var order = new Order(Guid.NewGuid(), Guid.NewGuid(), 30m, new List<OrderItem>());

        order.ChangeStatus(OrderStatus.Confirmed, "admin-1", "Amira");
        order.ChangeStatus(OrderStatus.Preparing, "admin-2", "Sami");

        Assert.Equal(3, order.History.Count);
        var last = order.History[^1];
        Assert.Equal(OrderStatus.Confirmed, last.FromStatus);
        Assert.Equal(OrderStatus.Preparing, last.ToStatus);
        Assert.Equal("Sami", last.ChangedByName);
        Assert.Equal(order.UpdatedAt, last.ChangedAt);
    }

    [Fact]
    public void Refused_or_repeated_changes_leave_no_trace()
    {
        var order = new Order(Guid.NewGuid(), Guid.NewGuid(), 30m, new List<OrderItem>());

        order.ChangeStatus(OrderStatus.Delivered, "admin", "Amira"); // skipping steps is refused
        order.ChangeStatus(OrderStatus.Pending, "admin", "Amira");   // same status: no-op

        Assert.Single(order.History);
    }

    [Fact]
    public void Customer_cancellation_is_attributed_to_the_customer()
    {
        var customer = Guid.NewGuid();
        var order = new Order(customer, Guid.NewGuid(), 30m, new List<OrderItem>());

        order.CancelByCustomer("Leïla");

        Assert.Equal(customer.ToString(), order.History[^1].ChangedBy);
        Assert.Equal(OrderStatus.Cancelled, order.History[^1].ToStatus);
    }
}

public class BoxCapacityTests
{
    [Theory]
    [InlineData(6)]
    [InlineData(12)]
    [InlineData(30)]
    [InlineData(300)]
    public void Multiples_of_six_are_accepted(int capacity)
    {
        var box = new Box("علبة", "Coffret", capacity, BoxPriceMode.PerPiece);
        Assert.Equal(capacity, box.Capacity);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(20)]  // thirds would be 6/14
    [InlineData(25)]
    [InlineData(306)]
    public void Other_capacities_are_refused(int capacity)
    {
        Assert.Throws<ArgumentException>(() => new Box("علبة", "Coffret", capacity, BoxPriceMode.PerPiece));
    }

    [Fact]
    public void Updating_to_an_uneven_capacity_is_refused()
    {
        var box = new Box("علبة", "Coffret", 30, BoxPriceMode.PerPiece);
        Assert.Throws<ArgumentException>(() => box.Update("علبة", "Coffret", 20, BoxPriceMode.PerPiece, null, null, 0));
        Assert.Equal(30, box.Capacity);
    }
}
