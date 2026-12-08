namespace Sweets.Application.Catalog;

public class CustomBoxItem
{
    public Guid SweetId { get; set; }
    public int Quantity { get; set; }
}

public class CreateCustomBoxRequest
{
    public Guid BoxId { get; set; }
    public int BoxCapacity { get; set; } // e.g., 30
    public List<CustomBoxItem> Items { get; set; } = new();
}

public class CreateFixedBoxRequest
{
    public Guid BoxId { get; set; }
    public int Quantity { get; set; } // How many boxes they are buying
}