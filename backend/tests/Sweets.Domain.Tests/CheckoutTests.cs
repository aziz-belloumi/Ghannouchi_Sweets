using Sweets.Domain.Orders;

namespace Sweets.Domain.Tests;

public class CheckoutTests
{
    private static readonly DateOnly Today = new(2026, 12, 10);

    private static CheckoutDetails Details(
        FulfillmentMethod method = FulfillmentMethod.Pickup,
        DateOnly? date = null,
        string? phone = "+216 98 765 432",
        string? address = null,
        string? city = null,
        string? gift = null) =>
        CheckoutDetails.Create(method, date ?? Today.AddDays(2), DeliverySlot.Morning, phone, address, city,
            BoxFinish.Ebony, gift, null);

    [Fact]
    public void Pickup_with_phone_and_future_date_is_valid()
    {
        Assert.True(Details().Validate(Today).IsSuccess);
    }

    [Fact]
    public void Phone_is_normalised_to_digits_keeping_plus()
    {
        Assert.Equal("+21698765432", Details(phone: " +216 (98) 765-432 ").Phone);
        Assert.Equal("98765432", Details(phone: "98.765.432").Phone);
    }

    [Theory]
    [InlineData("")]
    [InlineData("12345")]
    [InlineData("abc")]
    public void Short_or_missing_phone_is_rejected(string phone)
    {
        Assert.Equal("InvalidPhone", Details(phone: phone).Validate(Today).ErrorCode);
    }

    [Theory]
    [InlineData(0, "DateTooSoon")]
    [InlineData(-3, "DateTooSoon")]
    [InlineData(61, "DateTooFar")]
    public void Date_must_be_between_tomorrow_and_sixty_days(int offset, string code)
    {
        Assert.Equal(code, Details(date: Today.AddDays(offset)).Validate(Today).ErrorCode);
    }

    [Fact]
    public void Tomorrow_and_sixty_days_are_accepted()
    {
        Assert.True(Details(date: Today.AddDays(1)).Validate(Today).IsSuccess);
        Assert.True(Details(date: Today.AddDays(60)).Validate(Today).IsSuccess);
    }

    [Fact]
    public void Delivery_requires_address_and_city()
    {
        Assert.Equal("AddressRequired",
            Details(FulfillmentMethod.Delivery, address: "  ", city: "Sfax").Validate(Today).ErrorCode);
        Assert.True(
            Details(FulfillmentMethod.Delivery, address: "12 rue de Marseille", city: "Tunis").Validate(Today).IsSuccess);
    }

    [Fact]
    public void Pickup_drops_any_address()
    {
        var details = Details(address: "12 rue de Marseille", city: "Tunis");
        Assert.Null(details.Address);
        Assert.Null(details.City);
    }

    [Fact]
    public void Gift_message_is_trimmed_and_limited()
    {
        Assert.Equal("Joyeux anniversaire", Details(gift: "  Joyeux anniversaire ").GiftMessage);
        Assert.Null(Details(gift: "   ").GiftMessage);
        Assert.Equal("GiftMessageTooLong", Details(gift: new string('x', 251)).Validate(Today).ErrorCode);
    }

    [Fact]
    public void Order_copies_checkout_details()
    {
        var order = new Order(Guid.NewGuid(), Guid.NewGuid(), 45m, new List<OrderItem>(),
            Details(FulfillmentMethod.Delivery, address: "Rue 1", city: "Tunis", gift: "Bravo"));

        Assert.Equal(FulfillmentMethod.Delivery, order.Method);
        Assert.Equal("Rue 1", order.Address);
        Assert.Equal(BoxFinish.Ebony, order.Finish);
        Assert.Equal("Bravo", order.GiftMessage);
        Assert.Equal("+21698765432", order.Phone);
    }
}

public class CustomerCancellationTests
{
    private static Order NewOrder() => new(Guid.NewGuid(), Guid.NewGuid(), 30m, new List<OrderItem>());

    [Fact]
    public void Pending_order_can_be_cancelled_by_customer()
    {
        var order = NewOrder();
        Assert.True(order.CancelByCustomer().IsSuccess);
        Assert.Equal(OrderStatus.Cancelled, order.Status);
    }

    [Fact]
    public void Confirmed_order_cannot_be_cancelled_by_customer()
    {
        var order = NewOrder();
        order.ChangeStatus(OrderStatus.Confirmed);

        Assert.False(order.CanBeCancelledByCustomer);
        Assert.Equal("NotCancellable", order.CancelByCustomer().ErrorCode);
        Assert.Equal(OrderStatus.Confirmed, order.Status);
    }

    [Fact]
    public void Order_line_keeps_its_price()
    {
        var item = new OrderItem(Guid.NewGuid(), 12, 2.5m, "Baklawa", "بقلاوة");
        Assert.Equal(30m, item.LineTotal);
    }

    [Fact]
    public void Reference_uses_year_and_padded_number_once_saved()
    {
        var order = NewOrder();
        Assert.StartsWith("MG-", order.Reference); // before saving: derived from the id

        typeof(Order).GetProperty(nameof(Order.Number))!.SetValue(order, 42);
        Assert.Equal($"MG-{order.CreatedAt.Year}-0042", order.Reference);
    }
}
