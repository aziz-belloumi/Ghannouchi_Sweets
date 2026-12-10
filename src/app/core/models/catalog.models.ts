export interface CategoryDto {
  id: string;
  nameAr: string;
  nameFr: string;
  slug: string;
  imageUrl: string | null;
  sortOrder: number;
}

export interface SweetDto {
  id: string;
  nameAr: string;
  nameFr: string;
  pricePerPiece: number;
  imageUrl: string | null;
  categoryId: string;
}

export interface BoxDto {
  id: string;
  nameAr: string;
  nameFr: string;
  capacity: number;
  fixedPrice: number | null;
  /** 'Fixed': the coffret costs fixedPrice. 'PerPiece': the sum of its pieces. */
  priceMode: BoxPriceMode;
}

export type BoxPriceMode = 'Fixed' | 'PerPiece';

export interface CustomBoxItemRequest {
  sweetId: string;
  quantity: number;
}

export interface CreateCustomBoxRequest {
  boxId: string;
  boxCapacity: number;
  items: CustomBoxItemRequest[];
  checkout: CheckoutRequest;
}

export type FulfillmentMethod = 'Pickup' | 'Delivery';
export type DeliverySlot = 'Morning' | 'Afternoon' | 'Evening';
export type BoxFinish = 'Ivory' | 'Ebony' | 'Pistachio';

export interface CheckoutRequest {
  method: FulfillmentMethod;
  /** yyyy-mm-dd */
  requestedDate: string;
  slot: DeliverySlot;
  phone: string;
  address: string | null;
  city: string | null;
  finish: BoxFinish;
  giftMessage: string | null;
  notes: string | null;
}

export interface PlacedOrder {
  orderId: string;
  reference: string;
}
