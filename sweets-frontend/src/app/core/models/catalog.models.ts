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
}

export interface CustomBoxItemRequest {
  sweetId: string;
  quantity: number;
}

export interface CreateCustomBoxRequest {
  boxId: string;
  boxCapacity: number;
  items: CustomBoxItemRequest[];
}

export interface CreateFixedBoxRequest {
  boxId: string;
  quantity: number;
}

export interface OrderResponse {
  message: string;
  orderId: string;
}
