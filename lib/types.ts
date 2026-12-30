import type { BagDesignId } from '@/lib/bag-designs'

export type Size = string

export type RailStyle = 'classic' | 'round' | 'stack'

export type ThemeCode = 'cyan' | 'sand' | 'sky' | 'obsidian' | 'forest' | 'terracotta' | 'slate' | 'plum' | 'navy'

export interface ColorSwatch {
  name: string
  hex: string
}

export interface Variant {
  id: string
  size: Size
  stock: number
  /** Discount price for this size only. Missing until the database column exists. */
  sale_price?: number | null
}

export interface Product {
  id: string
  slug: string
  name: string
  description: string
  fit_notes: string
  category: string
  price: number
  compare_at_price: number | null
  front_image_url: string | null
  back_image_url: string | null
  colors: ColorSwatch[]
  show_on_rail: boolean
  rail_order: number
  is_active: boolean
  product_variants: Variant[]
}

export interface SizeGuideRow {
  size: Size
  chest: string
  length: string
  shoulder: string
}

export interface StoreSettings {
  store_name: string
  tagline: string
  bag_name?: string | null
  ticker_text?: string | null
  logo_url: string | null
  favicon_url: string | null
  default_theme: ThemeCode
  bag_color?: string | null
  bag_design?: BagDesignId | null
  fold_bag?: boolean
  rail_autoplay?: boolean
  rail_style?: RailStyle
  support_phone: string
  support_email: string
  facebook_url: string
  instagram_url: string
  tiktok_url: string
  free_delivery_threshold: number
  size_guide: SizeGuideRow[]
  return_policy: string
  privacy_policy: string
  terms: string
}

export interface LookbookItem {
  id: string
  title: string
  subtitle: string
  image_url: string | null
  link_url: string | null
  display_order: number
  is_active: boolean
}

export type PaymentCode = 'bkash' | 'nagad' | 'cod' | 'card'

export interface PaymentMethod {
  code: PaymentCode
  label: string
  enabled: boolean
  account_number: string
  account_type: string
  instructions: string
  requires_trx: boolean
  api_enabled: boolean
  display_order: number
}

export interface ShippingZone {
  code: string
  label: string
  fee: number
  eta: string
  enabled: boolean
  display_order: number
}

export interface Coupon {
  id: string
  code: string
  discount_type: 'percent' | 'fixed'
  value: number
  min_subtotal: number
  max_discount: number | null
  usage_limit: number | null
  used_count: number
  expires_at: string | null
  is_active: boolean
}

export const ORDER_STATUSES = ['pending', 'payment_verified', 'packed', 'shipped', 'delivered', 'cancelled'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const PAYMENT_STATUSES = [
  'unpaid',
  'pending_verification',
  'verified',
  'rejected',
  'cod',
  'awaiting_gateway',
  'refunded',
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export interface OrderItem {
  id: string
  product_name: string
  image_url: string | null
  size: string
  color: string
  unit_price: number
  quantity: number
  line_total: number
}

export interface Order {
  id: string
  order_number: string
  customer_name: string
  phone: string
  district: string
  thana: string
  address: string
  delivery_note: string
  shipping_zone: string
  payment_method: PaymentCode
  trx_id: string | null
  payer_number: string | null
  payment_status: PaymentStatus
  status: OrderStatus
  subtotal: number
  discount: number
  shipping_fee: number
  total: number
  coupon_code: string | null
  courier_name: string
  courier_tracking_id: string
  tracking_note: string
  admin_note: string
  created_at: string
  order_items: OrderItem[]
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  payment_verified: 'Payment Verified',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  pending_verification: 'TrxID pending',
  verified: 'Verified',
  rejected: 'Rejected',
  cod: 'Cash on Delivery',
  awaiting_gateway: 'Awaiting gateway',
  refunded: 'Refunded',
}
