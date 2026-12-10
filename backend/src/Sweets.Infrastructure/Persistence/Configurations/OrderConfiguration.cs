using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sweets.Domain.Orders;

namespace Sweets.Infrastructure.Persistence.Configurations;

public class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        // Sequential, human-friendly number; existing rows are numbered when the column is added.
        builder.Property(o => o.Number).UseIdentityByDefaultColumn();
        builder.HasIndex(o => o.Number).IsUnique();

        builder.Property(o => o.Phone).HasMaxLength(20);
        builder.Property(o => o.Address).HasMaxLength(CheckoutDetails.AddressMaxLength);
        builder.Property(o => o.City).HasMaxLength(CheckoutDetails.CityMaxLength);
        builder.Property(o => o.GiftMessage).HasMaxLength(CheckoutDetails.GiftMessageMaxLength);
        builder.Property(o => o.Notes).HasMaxLength(CheckoutDetails.NotesMaxLength);

        // The atelier's planning is by requested date.
        builder.HasIndex(o => o.RequestedDate);
        builder.HasIndex(o => o.UserId);
    }
}

public class OrderItemConfiguration : IEntityTypeConfiguration<OrderItem>
{
    public void Configure(EntityTypeBuilder<OrderItem> builder)
    {
        builder.Property(i => i.UnitPrice).HasPrecision(10, 3);
        builder.Property(i => i.SweetNameFr).IsRequired().HasMaxLength(200);
        builder.Property(i => i.SweetNameAr).IsRequired().HasMaxLength(200);
    }
}
