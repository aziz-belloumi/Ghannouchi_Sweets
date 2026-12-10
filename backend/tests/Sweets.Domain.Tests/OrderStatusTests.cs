using Sweets.Domain.Orders;
using Xunit;

namespace Sweets.Domain.Tests;

public class OrderStatusTests
{
    private static Order NewOrder() => new(Guid.NewGuid(), Guid.NewGuid(), 42m, new List<OrderItem>());

    [Fact]
    public void NewOrder_IsPending()
    {
        Assert.Equal(OrderStatus.Pending, NewOrder().Status);
    }

    [Fact]
    public void Order_CanWalkTheFullLifecycle()
    {
        var order = NewOrder();

        Assert.True(order.ChangeStatus(OrderStatus.Confirmed).IsSuccess);
        Assert.True(order.ChangeStatus(OrderStatus.Preparing).IsSuccess);
        Assert.True(order.ChangeStatus(OrderStatus.Ready).IsSuccess);
        Assert.True(order.ChangeStatus(OrderStatus.Delivered).IsSuccess);

        Assert.Equal(OrderStatus.Delivered, order.Status);
        Assert.NotNull(order.UpdatedAt);
    }

    [Fact]
    public void Order_CannotSkipSteps()
    {
        var order = NewOrder();

        var result = order.ChangeStatus(OrderStatus.Ready);

        Assert.False(result.IsSuccess);
        Assert.Equal("InvalidStatusTransition", result.ErrorCode);
        Assert.Equal(OrderStatus.Pending, order.Status);
    }

    [Theory]
    [InlineData(OrderStatus.Pending)]
    [InlineData(OrderStatus.Confirmed)]
    [InlineData(OrderStatus.Preparing)]
    [InlineData(OrderStatus.Ready)]
    public void NonFinalOrder_CanBeCancelled(OrderStatus reached)
    {
        var order = NewOrder();
        foreach (var step in new[] { OrderStatus.Confirmed, OrderStatus.Preparing, OrderStatus.Ready })
        {
            if (order.Status == reached) break;
            order.ChangeStatus(step);
        }

        Assert.True(order.ChangeStatus(OrderStatus.Cancelled).IsSuccess);
    }

    [Fact]
    public void FinalOrders_AreLocked()
    {
        var order = NewOrder();
        order.ChangeStatus(OrderStatus.Cancelled);

        Assert.Empty(order.AllowedTransitions());
        Assert.False(order.ChangeStatus(OrderStatus.Confirmed).IsSuccess);
    }

    [Fact]
    public void AllowedTransitions_OfferNextStepAndCancel()
    {
        var order = NewOrder();

        Assert.Equal(new[] { OrderStatus.Confirmed, OrderStatus.Cancelled }, order.AllowedTransitions());
    }
}
