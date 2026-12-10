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
        builder.Property(o => o.BoxNameFr).HasMaxLength(200);
        builder.Property(o => o.BoxNameAr).HasMaxLength(200);

        // The atelier's planning is by requested date.
        builder.HasIndex(o => o.RequestedDate);
        builder.HasIndex(o => o.UserId);

        builder.HasMany(o => o.History).WithOne().HasForeignKey(c => c.OrderId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(o => o.History).AutoInclude(false);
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

public class OrderStatusChangeConfiguration : IEntityTypeConfiguration<OrderStatusChange>
{
    public void Configure(EntityTypeBuilder<OrderStatusChange> builder)
    {
        builder.ToTable("OrderStatusChanges");
        // Ids are made in code when the change happens; without this EF would treat a new
        // history row added to a loaded order as an existing row to update.
        builder.Property(c => c.Id).ValueGeneratedNever();
        builder.Property(c => c.ChangedBy).HasMaxLength(450);
        builder.Property(c => c.ChangedByName).HasMaxLength(200);
        builder.HasIndex(c => c.OrderId);
    }
}
