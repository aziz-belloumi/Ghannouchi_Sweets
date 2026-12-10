import { BoxFinish, DeliverySlot, FulfillmentMethod } from './catalog.models';

export type OrderStatus = 'Pending' | 'Confirmed' | 'Preparing' | 'Ready' | 'Delivered' | 'Cancelled';

/** The path an order follows in the atelier, in order. Cancelled sits outside it. */
export const ORDER_JOURNEY: readonly OrderStatus[] = ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Delivered'];

export interface MyOrderSummary {
  id: string;
  reference: string;
  createdAt: string;
  status: OrderStatus;
  totalPrice: number;
  boxNameFr: string;
  boxNameAr: string;
  pieceCount: number;
  method: FulfillmentMethod | null;
  requestedDate: string | null;
  slot: DeliverySlot | null;
}

export interface MyOrderItem {
  sweetId: string;
  nameFr: string;
  nameAr: string;
  quantity: number;
  unitPrice: number;
}

export interface MyOrderDetail {
  id: string;
  reference: string;
  createdAt: string;
  updatedAt: string | null;
  status: OrderStatus;
  canCancel: boolean;
  totalPrice: number;
  boxNameFr: string;
  boxNameAr: string;
  boxCapacity: number;
  method: FulfillmentMethod | null;
  requestedDate: string | null;
  slot: DeliverySlot | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  finish: BoxFinish | null;
  giftMessage: string | null;
  notes: string | null;
  items: MyOrderItem[];
  /** When the order reached each status, oldest first. */
  history: { status: OrderStatus; at: string }[];
}
