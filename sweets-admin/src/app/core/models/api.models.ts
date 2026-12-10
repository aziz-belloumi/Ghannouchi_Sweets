/**
 * Shapes returned by the Sweets API admin endpoints (`/api/admin/*`).
 * Kept in one place because several features share them (e.g. the dashboard
 * shows order summaries, the sweet form needs categories).
 */

// ---------- Orders ----------

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready',
  'Delivered',
  'Cancelled'
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderSummary {
  id: string;
  reference: string;
  createdAt: string;
  status: OrderStatus;
  totalPrice: number;
  customerName: string;
  customerEmail: string;
  boxNameFr: string;
  pieceCount: number;
}

export interface OrderItem {
  sweetId: string;
  sweetNameFr: string;
  sweetNameAr: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderDetail {
  id: string;
  reference: string;
  createdAt: string;
  updatedAt: string | null;
  status: OrderStatus;
  allowedTransitions: OrderStatus[];
  totalPrice: number;
  customerId: string;
  customerName: string;
  customerEmail: string;
  boxId: string;
  boxNameFr: string;
  boxCapacity: number;
  items: OrderItem[];
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ---------- Catalog ----------

export interface Category {
  id: string;
  nameAr: string;
  nameFr: string;
  slug: string;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  sweetCount: number;
}

export type CategoryInput = Pick<Category, 'nameAr' | 'nameFr' | 'slug' | 'imageUrl' | 'sortOrder'>;

export interface Sweet {
  id: string;
  nameAr: string;
  nameFr: string;
  pricePerPiece: number;
  imageUrl: string | null;
  categoryId: string;
  categoryNameFr: string;
  isActive: boolean;
}

export type SweetInput = Pick<Sweet, 'nameAr' | 'nameFr' | 'pricePerPiece' | 'imageUrl' | 'categoryId'>;

export type BoxPriceMode = 'Fixed' | 'PerPiece';

export interface Box {
  id: string;
  nameAr: string;
  nameFr: string;
  capacity: number;
  priceMode: BoxPriceMode;
  fixedPrice: number | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

export type BoxInput = Omit<Box, 'id' | 'isActive'>;

// ---------- Customers ----------

export interface Customer {
  id: string;
  fullName: string;
  email: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

// ---------- Dashboard ----------

export interface DailyRevenue {
  date: string;
  revenue: number;
  orders: number;
}

export interface Dashboard {
  totalOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
  openOrders: number;
  ordersToday: number;
  customerCount: number;
  activeSweets: number;
  revenueLast14Days: DailyRevenue[];
  statusBreakdown: { status: OrderStatus; count: number }[];
  topSweets: { sweetId: string; nameFr: string; quantity: number }[];
  recentOrders: OrderSummary[];
}

// ---------- Sales report ----------

/** `Booked`: every order that was not cancelled. `Delivered`: only delivered orders. */
export type ReportBasis = 'Booked' | 'Delivered';
export type ReportGranularity = 'Day' | 'Week' | 'Month';

export interface PeriodTotals {
  revenue: number;
  orders: number;
  averageOrderValue: number;
  pieces: number;
  customers: number;
  cancelledOrders: number;
  cancelledValue: number;
}

/** One bar of a revenue chart: a day, a week or a month (dates are inclusive, `yyyy-MM-dd`). */
export interface SeriesPoint {
  start: string;
  end: string;
  revenue: number;
  orders: number;
}

export interface SalesReport {
  from: string;
  to: string;
  granularity: ReportGranularity;
  basis: ReportBasis;
  totals: PeriodTotals;
  previousFrom: string;
  previousTo: string;
  previousTotals: PeriodTotals;
  series: SeriesPoint[];
  byStatus: { status: OrderStatus; orders: number; value: number }[];
  byBox: { boxId: string; nameFr: string; orders: number; revenue: number }[];
  topSweets: { sweetId: string; nameFr: string; quantity: number }[];
  orders: OrderSummary[];
  ordersInPeriod: number;
}
