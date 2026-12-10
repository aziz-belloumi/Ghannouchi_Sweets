using Microsoft.EntityFrameworkCore;
using Sweets.Application.Admin;
using Sweets.Domain.Entities;
using Sweets.Domain.Orders;
using Sweets.Infrastructure.Persistence;

namespace Sweets.API.Admin;

/// <summary>
/// Turns <see cref="Order"/> rows into admin DTOs. Orders only store ids for the
/// customer, box and sweets, so this loads the referenced rows once per batch.
/// </summary>
public sealed class OrderProjector
{
    private readonly Dictionary<Guid, (string Name, string Email)> _customers;
    private readonly Dictionary<Guid, Box> _boxes;
    private readonly Dictionary<Guid, Sweet> _sweets;

    private OrderProjector(
        Dictionary<Guid, (string, string)> customers,
        Dictionary<Guid, Box> boxes,
        Dictionary<Guid, Sweet> sweets)
    {
        _customers = customers;
        _boxes = boxes;
        _sweets = sweets;
    }

    public static async Task<OrderProjector> CreateAsync(
        AppDbContext db,
        IReadOnlyCollection<Order> orders,
        CancellationToken ct = default)
    {
        var userIds = orders.Select(o => o.UserId.ToString()).Distinct().ToList();
        var boxIds = orders.Select(o => o.BoxId).Distinct().ToList();
        var sweetIds = orders.SelectMany(o => o.Items).Select(i => i.SweetId).Distinct().ToList();

        var users = await db.Users
            .Where(u => userIds.Contains(u.Id))
            .Select(u => new { u.Id, u.FullName, u.Email })
            .ToListAsync(ct);

        var boxes = await db.Boxes.Where(b => boxIds.Contains(b.Id)).ToListAsync(ct);
        var sweets = await db.Sweets.Where(s => sweetIds.Contains(s.Id)).ToListAsync(ct);

        var customers = new Dictionary<Guid, (string, string)>();
        foreach (var u in users)
        {
            if (Guid.TryParse(u.Id, out var id))
                customers[id] = (u.FullName, u.Email ?? string.Empty);
        }

        return new OrderProjector(
            customers,
            boxes.ToDictionary(b => b.Id),
            sweets.ToDictionary(s => s.Id));
    }

    public (string Name, string Email) CustomerOf(Order order) =>
        _customers.TryGetValue(order.UserId, out var c) ? c : ("Deleted customer", string.Empty);

    public AdminOrderSummaryDto ToSummary(Order order)
    {
        var (name, email) = CustomerOf(order);
        var box = _boxes.GetValueOrDefault(order.BoxId);
        var pieces = order.Items.Count > 0 ? order.Items.Sum(i => i.Quantity) : order.BoxCapacity ?? box?.Capacity ?? 0;

        return new AdminOrderSummaryDto(
            order.Id,
            order.Reference,
            order.CreatedAt,
            order.Status.ToString(),
            order.TotalPrice,
            name,
            email,
            order.BoxNameFr ?? box?.NameFr ?? "Unknown box",
            pieces,
            order.Method?.ToString(),
            order.RequestedDate,
            order.Slot?.ToString());
    }

    public AdminOrderDetailDto ToDetail(Order order)
    {
        var (name, email) = CustomerOf(order);
        var box = _boxes.GetValueOrDefault(order.BoxId);

        var items = order.Items
            .Select(i =>
            {
                // Saved at order time; older orders fall back to the sweet as it is today.
                var sweet = _sweets.GetValueOrDefault(i.SweetId);
                return new AdminOrderItemDto(
                    i.SweetId,
                    NameOr(i.SweetNameFr, sweet?.NameFr ?? "Unknown sweet"),
                    NameOr(i.SweetNameAr, sweet?.NameAr ?? string.Empty),
                    i.Quantity,
                    i.UnitPrice > 0 ? i.UnitPrice : sweet?.PricePerPiece ?? 0);
            })
            .ToList();

        return new AdminOrderDetailDto(
            order.Id,
            order.Reference,
            order.CreatedAt,
            order.UpdatedAt,
            order.Status.ToString(),
            order.AllowedTransitions().Select(s => s.ToString()).ToList(),
            order.TotalPrice,
            order.UserId,
            name,
            email,
            order.BoxId,
            order.BoxNameFr ?? box?.NameFr ?? "Unknown box",
            order.BoxCapacity ?? box?.Capacity ?? 0,
            items,
            order.Method?.ToString(),
            order.RequestedDate,
            order.Slot?.ToString(),
            order.Phone,
            order.Address,
            order.City,
            order.Finish?.ToString(),
            order.GiftMessage,
            order.Notes,
            order.History
                .OrderBy(h => h.ChangedAt)
                .Select(h => new StatusChangeDto(
                    h.FromStatus?.ToString(),
                    h.ToStatus.ToString(),
                    h.ChangedAt,
                    h.ChangedBy == order.UserId.ToString() ? "Customer" : h.ChangedByName))
                .ToList());
    }

    private static string NameOr(string saved, string fallback) =>
        string.IsNullOrEmpty(saved) ? fallback : saved;
}
