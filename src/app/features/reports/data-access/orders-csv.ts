import { OrderSummary } from '../../../core/models/api.models';

const HEADERS = ['Reference', 'Date', 'Time', 'Customer', 'Email', 'For date', 'Handover', 'Slot', 'Box', 'Pieces', 'Status', 'Total (DT)'];

/**
 * Orders as a CSV file that opens cleanly in Excel with French/Tunisian settings:
 * semicolon separators, decimal commas and a UTF-8 BOM so accents and Arabic survive.
 */
export function ordersToCsv(orders: OrderSummary[]): string {
  const rows = orders.map((o) => {
    const created = new Date(o.createdAt);
    return [
      o.reference,
      `${created.getFullYear()}-${pad(created.getMonth() + 1)}-${pad(created.getDate())}`,
      `${pad(created.getHours())}:${pad(created.getMinutes())}`,
      o.customerName,
      o.customerEmail,
      o.requestedDate ?? '',
      o.method ?? '',
      o.slot ?? '',
      o.boxNameFr,
      String(o.pieceCount),
      o.status,
      o.totalPrice.toFixed(3).replace('.', ',')
    ];
  });

  return '﻿' + [HEADERS, ...rows].map((row) => row.map(cell).join(';')).join('\r\n') + '\r\n';
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Quote a cell when it contains a separator, quote or line break; neutralise spreadsheet formulas. */
function cell(value: string): string {
  let text = value ?? '';
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Hand a text file to the browser as a download. */
export function downloadTextFile(content: string, fileName: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}
