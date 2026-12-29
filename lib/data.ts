import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { LookbookItem, PaymentMethod, Product, ShippingZone, StoreSettings } from '@/lib/types'
import { SIZES } from '@/lib/types'
import { toTheme } from '@/lib/themes'

const FALLBACK_SETTINGS: StoreSettings = {
  store_name: 'SnapKino',
  tagline: 'Garments in motion & light',
  logo_url: null,
  favicon_url: null,
  default_theme: 'cyan',
  support_phone: '',
  support_email: '',
  facebook_url: '',
  instagram_url: '',
  tiktok_url: '',
  free_delivery_threshold: 3000,
  size_guide: [],
  return_policy: '',
  privacy_policy: '',
  terms: '',
}

function normalizeProduct(p: Product): Product {
  const variants = [...(p.product_variants ?? [])].sort(
    (a, b) => SIZES.indexOf(a.size) - SIZES.indexOf(b.size),
  )
  return {
    ...p,
    price: Number(p.price),
    compare_at_price: p.compare_at_price == null ? null : Number(p.compare_at_price),
    colors: Array.isArray(p.colors) ? p.colors : [],
    product_variants: variants,
  }
}

export const getStoreSettings = cache(async (): Promise<StoreSettings> => {
  const supabase = await createClient()
  const { data } = await supabase.from('store_settings').select('*').eq('id', 1).maybeSingle()
  if (!data) return FALLBACK_SETTINGS
  return {
    ...FALLBACK_SETTINGS,
    ...data,
    default_theme: toTheme(data.default_theme),
    free_delivery_threshold: Number(data.free_delivery_threshold),
    size_guide: Array.isArray(data.size_guide) ? data.size_guide : [],
  }
})

export async function getActiveProducts(): Promise<Product[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('products')
    .select('*, product_variants(id, size, stock)')
    .eq('is_active', true)
    .order('rail_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) {
    console.error('[snapkino] products query failed:', error.message)
    return []
  }
  return (data as Product[]).map(normalizeProduct)
}

export async function getAllProductsForAdmin(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase
    .from('products')
    .select('*, product_variants(id, size, stock)')
    .order('rail_order', { ascending: true })
    .order('created_at', { ascending: false })
  return ((data ?? []) as Product[]).map(normalizeProduct)
}

export async function getLookbook(): Promise<LookbookItem[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('lookbook_items')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true })
  return (data ?? []) as LookbookItem[]
}

export async function getCheckoutConfig() {
  const supabase = await createClient()
  const [{ data: zones }, { data: methods }] = await Promise.all([
    supabase.from('shipping_zones').select('*').eq('enabled', true).order('display_order'),
    supabase
      .from('payment_methods')
      .select('code, label, enabled, account_number, account_type, instructions, requires_trx, api_enabled, display_order')
      .eq('enabled', true)
      .order('display_order'),
  ])
  return {
    zones: ((zones ?? []) as ShippingZone[]).map((z) => ({ ...z, fee: Number(z.fee) })),
    methods: (methods ?? []) as PaymentMethod[],
  }
}
