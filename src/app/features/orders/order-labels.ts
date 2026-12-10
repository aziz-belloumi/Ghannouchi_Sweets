import { ORDER_JOURNEY, OrderStatus } from '../../core/models/order.models';

/** CSS modifier for the status pill, e.g. gs-status--ready. */
export function statusClass(status: OrderStatus): string {
  return `gs-status gs-status--${status.toLowerCase()}`;
}

/** How far along the journey an order is: 0 = received … 4 = handed over; -1 when cancelled. */
export function journeyIndex(status: OrderStatus): number {
  return ORDER_JOURNEY.indexOf(status);
}
