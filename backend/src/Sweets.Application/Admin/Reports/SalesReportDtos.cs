namespace Sweets.Application.Admin.Reports;

public record StatusTotalDto(string Status, int Orders, decimal Value);

public record BoxTotalDto(Guid BoxId, string NameFr, int Orders, decimal Revenue);

public record SalesReportDto(
    DateOnly From,
    DateOnly To,
    string Granularity,
    string Basis,
    PeriodTotals Totals,
    DateOnly PreviousFrom,
    DateOnly PreviousTo,
    PeriodTotals PreviousTotals,
    IReadOnlyList<SeriesPoint> Series,
    IReadOnlyList<StatusTotalDto> ByStatus,
    IReadOnlyList<BoxTotalDto> ByBox,
    IReadOnlyList<TopSweetDto> TopSweets,
    /// <summary>Every order placed in the period (all statuses), newest first, capped at <see cref="MaxOrders"/>.</summary>
    IReadOnlyList<AdminOrderSummaryDto> Orders,
    int OrdersInPeriod)
{
    public const int MaxOrders = 500;
}
