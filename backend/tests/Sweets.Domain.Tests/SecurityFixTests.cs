using Sweets.Application.Admin;
using Sweets.Domain.Orders;

namespace Sweets.Domain.Tests;

public class SecurityFixTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("https://images.example.com/maamoul.jpg")]
    [InlineData("/brand/cake.svg")]
    [InlineData("assets/sweets/baklawa.jpg")]
    public void Image_links_on_https_or_our_own_site_are_accepted(string? url) =>
        Assert.True(ImageUrlAttribute.IsAllowed(url));

    [Theory]
    [InlineData("http://images.example.com/maamoul.jpg")]
    [InlineData("javascript:alert(1)")]
    [InlineData("data:image/svg+xml;base64,PHN2Zz4=")]
    [InlineData("//evil.example.com/x.png")]
    [InlineData("/\\evil.example.com/x.png")]
    [InlineData("https:///nohost.png")]
    [InlineData("assets/a b.png")]
    public void Other_image_links_are_refused(string url) =>
        Assert.False(ImageUrlAttribute.IsAllowed(url));

    [Fact]
    public void An_order_keeps_the_box_as_it_was_when_ordered()
    {
        var order = new Order(Guid.NewGuid(), Guid.NewGuid(), 45m, new List<OrderItem>());
        order.RecordBox("Coffret Classique", "علبة كلاسيكية", 30);

        Assert.Equal("Coffret Classique", order.BoxNameFr);
        Assert.Equal("علبة كلاسيكية", order.BoxNameAr);
        Assert.Equal(30, order.BoxCapacity);
    }
}
