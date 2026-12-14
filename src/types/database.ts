export type UserRole = 'owner' | 'customer' | 'driver';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type DeliveryStatus =
  | 'awaiting_driver'
  | 'assigned'
  | 'arrived_at_shop'
  | 'picked_up'
  | 'delivered'
  | 'failed';

export type PayoutStatus = 'scheduled' | 'processing' | 'paid' | 'failed';

export type CurrencyCode = 'USD' | 'INR' | 'GBP' | 'EUR';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Shop {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string;
  address_line: string;
  neighbourhood: string;
  city: string;
  postal_code: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  banner_url: string | null;
  logo_url: string | null;
  currency: CurrencyCode;
  is_open: boolean;
  auto_accept_orders: boolean;
  prep_time_minutes: number;
  delivery_radius_km: number;
  min_order_amount: number;
  delivery_fee: number;
  rating: number;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  shop_id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface Product {
  id: string;
  shop_id: string;
  category_id: string | null;
  category_name: string;
  sku: string;
  name: string;
  description: string | null;
  unit: string;
  price: number;
  compare_at_price: number | null;
  stock_quantity: number;
  low_stock_threshold: number;
  image_url: string | null;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface Delivery {
  id: string;
  order_id: string;
  shop_id: string;
  driver_id: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_info: string | null;
  status: DeliveryStatus;
  pickup_otp: string;
  eta_minutes: number | null;
  distance_km: number | null;
  assigned_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  shop_id: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  delivery_lat?: number | null;
  delivery_lng?: number | null;
  shop_lat?: number | null;
  shop_lng?: number | null;
  driver_lat?: number | null;
  driver_lng?: number | null;
  delivery_notes: string | null;
  status: OrderStatus;
  subtotal: number;
  delivery_fee: number;
  tax_amount: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  cancellation_reason: string | null;
  accepted_at: string | null;
  ready_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  delivery: Delivery | null;
}

export interface Payout {
  id: string;
  shop_id: string;
  reference_code: string;
  period_start: string;
  period_end: string;
  gross_sales: number;
  platform_fee: number;
  net_payout: number;
  status: PayoutStatus;
  paid_at: string | null;
  created_at: string;
}

export type PortalSection =
  | 'overview'
  | 'orders'
  | 'catalog'
  | 'deliveries'
  | 'payouts'
  | 'settings'
  | 'architecture';
