import { OrderStatus } from '../../core/models/api.models';

/** Display metadata for each order status: label, icon and the verb used on its action button. */
export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; icon: string; action: string; cssVar: string }
> = {
  Pending: { label: 'Pending', icon: 'schedule', action: 'Mark pending', cssVar: 'pending' },
  Confirmed: { label: 'Confirmed', icon: 'task_alt', action: 'Confirm order', cssVar: 'confirmed' },
  Preparing: { label: 'Preparing', icon: 'soup_kitchen', action: 'Start preparing', cssVar: 'preparing' },
  Ready: { label: 'Ready', icon: 'inventory_2', action: 'Mark as ready', cssVar: 'ready' },
  Delivered: { label: 'Delivered', icon: 'local_shipping', action: 'Mark as delivered', cssVar: 'delivered' },
  Cancelled: { label: 'Cancelled', icon: 'block', action: 'Cancel order', cssVar: 'cancelled' }
};

/** Steps shown on the order timeline, in lifecycle order (cancellation is shown separately). */
export const ORDER_FLOW: OrderStatus[] = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Delivered'];
