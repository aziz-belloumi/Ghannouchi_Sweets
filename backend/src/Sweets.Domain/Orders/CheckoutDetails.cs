using Sweets.Domain.Common;

namespace Sweets.Domain.Orders;

public enum FulfillmentMethod
{
    /// <summary>The customer collects the coffret at the atelier.</summary>
    Pickup = 0,
    /// <summary>The atelier delivers to the customer's address.</summary>
    Delivery = 1
}

public enum DeliverySlot
{
    /// <summary>09:00–12:00</summary>
    Morning = 0,
    /// <summary>12:00–17:00</summary>
    Afternoon = 1,
    /// <summary>17:00–20:00</summary>
    Evening = 2
}

/// <summary>The coffret's outer finish, chosen in the builder.</summary>
public enum BoxFinish
{
    Ivory = 0,
    Ebony = 1,
    Pistachio = 2
}

/// <summary>
/// Everything the atelier needs to hand an order over: how, when, and how to reach
/// the customer. Create it through <see cref="Create"/>, which cleans the input.
/// </summary>
public sealed record CheckoutDetails
{
    /// <summary>Sweets are made to order: the earliest date is tomorrow.</summary>
    public const int MinLeadDays = 1;
    public const int MaxLeadDays = 60;
    public const int AddressMaxLength = 200;
    public const int CityMaxLength = 80;
    public const int GiftMessageMaxLength = 250;
    public const int NotesMaxLength = 500;

    public FulfillmentMethod Method { get; }
    public DateOnly RequestedDate { get; }
    public DeliverySlot Slot { get; }
    /// <summary>Digits only, with a leading '+' when the customer gave an international number.</summary>
    public string Phone { get; }
    public string? Address { get; }
    public string? City { get; }
    public BoxFinish Finish { get; }
    public string? GiftMessage { get; }
    public string? Notes { get; }

    private CheckoutDetails(
        FulfillmentMethod method, DateOnly requestedDate, DeliverySlot slot, string phone,
        string? address, string? city, BoxFinish finish, string? giftMessage, string? notes)
    {
        Method = method;
        RequestedDate = requestedDate;
        Slot = slot;
        Phone = phone;
        Address = address;
        City = city;
        Finish = finish;
        GiftMessage = giftMessage;
        Notes = notes;
    }

    /// <summary>Normalises the input (trims, drops an address for pickup) without validating it.</summary>
    public static CheckoutDetails Create(
        FulfillmentMethod method, DateOnly requestedDate, DeliverySlot slot, string? phone,
        string? address, string? city, BoxFinish finish, string? giftMessage, string? notes)
    {
        var isDelivery = method == FulfillmentMethod.Delivery;
        return new CheckoutDetails(
            method,
            requestedDate,
            slot,
            NormalizePhone(phone),
            isDelivery ? Clean(address) : null,
            isDelivery ? Clean(city) : null,
            finish,
            Clean(giftMessage),
            Clean(notes));
    }

    /// <param name="today">Today in the shop's time zone.</param>
    public Result Validate(DateOnly today)
    {
        if (!Enum.IsDefined(Method) || !Enum.IsDefined(Slot) || !Enum.IsDefined(Finish))
            return Result.Failure("InvalidChoice", "Choose pickup or delivery, a time slot and a finish.");

        var digits = Phone.TrimStart('+');
        if (digits.Length is < 8 or > 15)
            return Result.Failure("InvalidPhone", "Enter a phone number with 8 to 15 digits.");

        if (RequestedDate < today.AddDays(MinLeadDays))
            return Result.Failure("DateTooSoon", "Coffrets are made to order: choose tomorrow or a later date.");
        if (RequestedDate > today.AddDays(MaxLeadDays))
            return Result.Failure("DateTooFar", $"Orders can be placed up to {MaxLeadDays} days ahead.");

        if (Method == FulfillmentMethod.Delivery)
        {
            if (string.IsNullOrEmpty(Address) || string.IsNullOrEmpty(City))
                return Result.Failure("AddressRequired", "Enter the delivery address and city.");
            if (Address.Length > AddressMaxLength || City.Length > CityMaxLength)
                return Result.Failure("AddressTooLong", "The delivery address is too long.");
        }

        if (GiftMessage?.Length > GiftMessageMaxLength)
            return Result.Failure("GiftMessageTooLong", $"The gift message can be up to {GiftMessageMaxLength} characters.");
        if (Notes?.Length > NotesMaxLength)
            return Result.Failure("NotesTooLong", $"Notes can be up to {NotesMaxLength} characters.");

        return Result.Success();
    }

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>Keeps the digits (and a leading '+'), dropping spaces, dots, dashes and brackets.</summary>
    private static string NormalizePhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone))
            return string.Empty;

        var trimmed = phone.Trim();
        var digits = new string(trimmed.Where(char.IsAsciiDigit).ToArray());
        return trimmed.StartsWith('+') ? "+" + digits : digits;
    }
}
