'use server'

import { THEMES } from '@/lib/themes'
import { toBagColor } from '@/lib/bag'
import { toVisualColumns, toVisualSettings } from '@/lib/visual-presets'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { AdminAuthError, requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { UploadError, uploadImage } from '@/lib/admin/upload'
import { removeUnused } from '@/lib/admin/storage-cleanup'
import { BD_PHONE_REGEX } from '@/lib/format'
import { GUIDE_SIZES, MAX_SIZES, cleanSize, isValidSize } from '@/lib/sizes'
import { ORDER_STATUSES, type OrderStatus } from '@/lib/types'

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string }

async function guarded(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof AdminAuthError) return { ok: false, error: 'You do not have permission for this. Sign out and sign in again if your role changed.' }
    if (e instanceof UploadError) return { ok: false, error: e.message }
    console.error('[snapkino] admin action failed:', e)
    return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' }
  }
}

const s = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? '').trim().slice(0, max)
const num = (fd: FormData, k: string) => {
  const v = s(fd, k, 20)
  if (v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : NaN
}
const bool = (fd: FormData, k: string) => fd.get(k) === 'on' || fd.get(k) === 'true'
const url = (v: string) => (v === '' || /^https?:\/\//.test(v) || v.startsWith('/') || v.startsWith('#') ? v : null)

function revalidateStore() {
  revalidatePath('/', 'layout')
}

/* ---------------- Auth ---------------- */

export async function signInAction(_prev: { error?: string } | undefined, fd: FormData) {
  const email = s(fd, 'email', 200)
  const password = String(fd.get('password') ?? '')
  if (!email || !password) return { error: 'Enter your email and password.' }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    const code = (error as { code?: string }).code
    if (code === 'email_not_confirmed') return { error: 'Confirm your email address before signing in.' }
    if (error.status === 429) return { error: 'Too many attempts. Wait a minute and try again.' }
    if (code === 'invalid_credentials' || error.status === 400) return { error: 'Invalid email or password.' }
    console.error('[snapkino] sign-in failed:', error.message)
    return { error: 'Sign-in is unavailable right now. Try again shortly.' }
  }
  redirect('/admin')
}

export async function signOutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/admin/login')
}

/* ---------------- Store settings ---------------- */

export async function saveSettings(fd: FormData) {
  return guarded(async () => {
    const { supabase } = await requireAdmin()
    const theme = s(fd, 'default_theme', 20)
    if (!THEMES.some((t) => t.code === theme)) return { ok: false, error: 'Choose a valid theme.' }
    const links = ['facebook_url', 'instagram_url', 'tiktok_url'].map((k) => [k, url(s(fd, k, 300))] as const)
    if (links.some(([, v]) => v === null)) return { ok: false, error: 'Social links must start with https://' }
    const email = s(fd, 'support_email', 120)
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Enter a valid support email.' }

    const size_guide = GUIDE_SIZES.map((size) => ({
      size,
      chest: s(fd, `guide_${size}_chest`, 8),
      length: s(fd, `guide_${size}_length`, 8),
      shoulder: s(fd, `guide_${size}_shoulder`, 8),
    }))

    const update: Record<string, unknown> = {
      store_name: s(fd, 'store_name', 60) || 'SnapKino',
      tagline: s(fd, 'tagline', 140),
      bag_name: s(fd, 'bag_name', 20),
      ticker_text: s(fd, 'ticker_text', 300),
      default_theme: theme,
      bag_color: toBagColor(s(fd, 'bag_color', 7)),
      // Skipped if the form has no visual panel, so nothing gets reset by accident.
      ...(fd.has('backdrop_preset') &&
        toVisualColumns(
          toVisualSettings({
            backdrop_preset: s(fd, 'backdrop_preset', 30),
            motion_speed: s(fd, 'motion_speed', 8),
            reflection_intensity: s(fd, 'reflection_intensity', 8),
            bag_design: s(fd, 'bag_design', 30),
            drop_physics: bool(fd, 'drop_physics'),
            bag_scale: s(fd, 'bag_scale', 8),
          }),
        )),
      rail_autoplay: bool(fd, 'rail_autoplay'),
      fold_bag: bool(fd, 'fold_bag'),
      rail_style: ['round', 'stack'].includes(s(fd, 'rail_style', 10)) ? s(fd, 'rail_style', 10) : 'classic',
      support_phone: s(fd, 'support_phone', 20),
      support_email: email,
      ...Object.fromEntries(links),
      size_guide,
      return_policy: s(fd, 'return_policy', 8000),
      privacy_policy: s(fd, 'privacy_policy', 8000),
      terms: s(fd, 'terms', 8000),
      updated_at: new Date().toISOString(),
    }
    const { data: before } = await supabase.from('store_settings').select('logo_url, favicon_url').eq('id', 1).maybeSingle()
    const logo = await uploadImage(supabase, 'store-assets', fd.get('logo'), 'logo')
    if (logo) update.logo_url = logo
    if (bool(fd, 'remove_logo')) update.logo_url = null
    const favicon = await uploadImage(supabase, 'store-assets', fd.get('favicon'), 'favicon')
    if (favicon) update.favicon_url = favicon

    let { error } = await supabase.from('store_settings').update(update).eq('id', 1)
    // Theme SQL not run yet: keep the old theme and save the rest.
    const oldThemes = error?.code === '23514' && error.message.includes('default_theme')
    if (oldThemes) {
      delete update.default_theme
      ;({ error } = await supabase.from('store_settings').update(update).eq('id', 1))
    }
    // Columns not added yet: drop them one by one and save everything else.
    const sqlFor: Record<string, string> = {
      ...Object.fromEntries(Object.keys(toVisualColumns(toVisualSettings({}))).map((c) => [c, 'visual-settings.sql'])),
      fold_bag: 'fold-bag.sql',
      bag_name: 'store-updates.sql',
      ticker_text: 'store-updates.sql',
      bag_color: '',
      rail_autoplay: '',
      rail_style: '',
    }
    const missing: string[] = []
    while (error?.code === 'PGRST204') {
      const name = Object.keys(sqlFor).find((c) => c in update && error?.message.includes(`'${c}'`))
      if (!name) break
      delete update[name]
      missing.push(sqlFor[name] ? `${name} (run supabase/${sqlFor[name]})` : name)
      ;({ error } = await supabase.from('store_settings').update(update).eq('id', 1))
    }
    if (error) return { ok: false, error: error.message }
    await removeUnused([before?.logo_url, before?.favicon_url])
    revalidateStore()
    if (oldThemes) return { ok: false, error: 'Theme not saved. Run supabase/run-all.sql first.' }
    if (missing.length) return { ok: false, error: `Other settings saved. Add the database column to save: ${missing.join(', ')}.` }
    return { ok: true, message: 'Store settings saved.' }
  })
}

/* ---------------- Products ---------------- */

export async function saveProduct(fd: FormData) {
  return guarded(async () => {
    const { supabase } = await requireAdmin(['admin', 'manager'])
    const id = s(fd, 'id', 36)
    const name = s(fd, 'name', 120)
    const slug = (s(fd, 'slug', 80) || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const price = num(fd, 'price')
    const compare = num(fd, 'compare_at_price')
    const rail_order = num(fd, 'rail_order') ?? 0
    if (!name) return { ok: false, error: 'Product name is required.' }
    if (slug.length < 2) return { ok: false, error: 'Slug must be at least 2 characters.' }
    if (price === null || Number.isNaN(price) || price < 0) return { ok: false, error: 'Enter a valid price in BDT.' }
    if (compare !== null && (Number.isNaN(compare) || compare < 0)) return { ok: false, error: 'Compare-at price must be a positive number.' }
    if (!Number.isInteger(rail_order)) return { ok: false, error: 'Rail order must be a whole number.' }

    const colors = s(fd, 'colors', 600)
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
      .map((c) => {
        const [n, hex] = c.split(':').map((x) => x.trim())
        return { name: n.slice(0, 30), hex: /^#[0-9a-fA-F]{6}$/.test(hex ?? '') ? hex : '#999999' }
      })
      .slice(0, 8)

    const names = fd.getAll('size_name').map((v) => cleanSize(String(v)))
    const counts = fd.getAll('size_stock').map((v) => Number(String(v).trim() || 0))
    const stock = new Map<string, number>()
    for (const [i, size] of names.entries()) {
      const v = counts[i] ?? 0
      if (!size) {
        if (v) return { ok: false, error: 'Type a size name for every row that has stock.' }
        continue
      }
      if (!isValidSize(size)) return { ok: false, error: `"${size}" is not a valid size. Use up to 12 letters or numbers.` }
      if (stock.has(size)) return { ok: false, error: `Size ${size} is listed twice.` }
      if (!Number.isInteger(v) || v < 0 || v > 100000) return { ok: false, error: `Stock for ${size} must be a whole number of 0 or more.` }
      stock.set(size, v)
    }
    if (!stock.size) return { ok: false, error: 'Add at least one size. Use FREE SIZE if the product has only one.' }
    if (stock.size > MAX_SIZES) return { ok: false, error: `A product can have up to ${MAX_SIZES} sizes.` }

    const sales = new Map<string, number | null>()
    const saleInputs = fd.getAll('size_sale').map((v) => String(v).trim())
    for (const [i, size] of names.entries()) {
      if (!size || saleInputs[i] === undefined) continue
      const sale = saleInputs[i] === '' ? null : Number(saleInputs[i])
      if (sale !== null && !(sale >= 0 && sale < price)) return { ok: false, error: `Discount price for ${size} must be lower than the regular price.` }
      sales.set(size, sale)
    }

    // Stock per size as it was when the form was opened ("stock:size").
    const original = new Map<string, number>()
    for (const entry of id ? fd.getAll('orig_size').map(String) : []) {
      const at = entry.indexOf(':')
      original.set(entry.slice(at + 1), Number(entry.slice(0, at)))
    }

    const { data: old } = id ? await supabase.from('products').select('front_image_url, back_image_url').eq('id', id).maybeSingle() : { data: null }
    const front = await uploadImage(supabase, 'product-images', fd.get('front_image'), slug)
    const back = await uploadImage(supabase, 'product-images', fd.get('back_image'), slug)

    const record: Record<string, unknown> = {
      name,
      slug,
      category: s(fd, 'category', 40) || 'Shirts',
      description: s(fd, 'description', 2000),
      fit_notes: s(fd, 'fit_notes', 500),
      price,
      compare_at_price: compare,
      colors,
      show_on_rail: bool(fd, 'show_on_rail'),
      rail_order,
      is_active: bool(fd, 'is_active'),
      updated_at: new Date().toISOString(),
    }
    if (front) record.front_image_url = front
    if (back) record.back_image_url = back

    let productId = id
    if (id) {
      const { error } = await supabase.from('products').update(record).eq('id', id)
      if (error) return { ok: false, error: error.code === '23505' ? 'That slug is already used by another product.' : error.message }
    } else {
      const { data, error } = await supabase.from('products').insert(record).select('id').single()
      if (error) return { ok: false, error: error.code === '23505' ? 'That slug is already used by another product.' : error.message }
      productId = data.id
    }

    await removeUnused([old?.front_image_url, old?.back_image_url])

    // Orders may have reduced stock since this form was opened. Only write the sizes the
    // user actually changed, and only if the database still holds the value they saw.
    const conflicts: string[] = []
    const stockFailed = (e: { code?: string; message: string }) => ({
      ok: false as const,
      error: e.code === '23514' ? 'Product saved, but new sizes need a database update. Run supabase/custom-sizes.sql, then save the sizes again.' : `Product saved but stock failed: ${e.message}`,
    })
    for (const [size, count] of stock) {
      const seen = original.get(size)
      if (seen === count) continue
      if (seen === undefined) {
        const { error: vErr } = await supabase.from('product_variants').upsert({ product_id: productId, size, stock: count }, { onConflict: 'product_id,size' })
        if (vErr) return stockFailed(vErr)
      } else {
        const { data, error: vErr } = await supabase
          .from('product_variants')
          .update({ stock: count })
          .eq('product_id', productId)
          .eq('size', size)
          .eq('stock', seen)
          .select('id')
        if (vErr) return stockFailed(vErr)
        if (!data?.length) conflicts.push(size)
      }
    }
    for (const [size, sale_price] of sales) {
      const { error: sErr } = await supabase.from('product_variants').update({ sale_price }).eq('product_id', productId).eq('size', size)
      if (sErr) return { ok: false, error: `Product saved but discount failed: ${sErr.message}` }
    }
    // Removed sizes go last, so a failed insert above never leaves a product with no sizes.
    for (const [size, seen] of original) {
      if (stock.has(size)) continue
      const { data, error: vErr } = await supabase
        .from('product_variants')
        .delete()
        .eq('product_id', productId)
        .eq('size', size)
        .eq('stock', seen)
        .select('id')
      if (vErr) return stockFailed(vErr)
      if (!data?.length) conflicts.push(size)
    }
    if (conflicts.length) {
      revalidateStore()
      return { ok: false, error: `Product saved, but stock for ${conflicts.join(', ')} was NOT changed because it changed while you were editing. Check the new number and save again.` }
    }

    revalidateStore()
    return { ok: true, message: id ? 'Product updated.' : 'Product created.' }
  })
}

export async function deleteProduct(id: string) {
  return guarded(async () => {
    const { supabase } = await requireAdmin(['admin', 'manager'])
    const { data: old } = await supabase.from('products').select('front_image_url, back_image_url').eq('id', id).maybeSingle()
    const { error } = await supabase.from('products').delete().eq('id', id)
    if (error) return { ok: false, error: error.message }
    await removeUnused([old?.front_image_url, old?.back_image_url])
    revalidateStore()
    return { ok: true, message: 'Product deleted.' }
  })
}

export async function toggleRail(id: string, show: boolean) {
  return guarded(async () => {
    const { supabase } = await requireAdmin(['admin', 'manager'])
    const { error } = await supabase.from('products').update({ show_on_rail: show }).eq('id', id)
    if (error) return { ok: false, error: error.message }
    revalidateStore()
    return { ok: true }
  })
}

/* ---------------- Lookbook ---------------- */

export async function saveLookbookItem(fd: FormData) {
  return guarded(async () => {
    const { supabase } = await requireAdmin(['admin', 'manager'])
    const id = s(fd, 'id', 36)
    const title = s(fd, 'title', 100)
    const link = url(s(fd, 'link_url', 300))
    const order = num(fd, 'display_order') ?? 0
    if (!title) return { ok: false, error: 'Title is required.' }
    if (link === null) return { ok: false, error: 'Link must start with https://, / or #.' }
    if (!Number.isInteger(order)) return { ok: false, error: 'Display order must be a whole number.' }
    const record: Record<string, unknown> = {
      title,
      subtitle: s(fd, 'subtitle', 200),
      link_url: link || null,
      display_order: order,
      is_active: bool(fd, 'is_active'),
    }
    const { data: old } = id ? await supabase.from('lookbook_items').select('image_url').eq('id', id).maybeSingle() : { data: null }
    const image = await uploadImage(supabase, 'store-assets', fd.get('image'), 'lookbook')
    if (image) record.image_url = image
    const { error } = id
      ? await supabase.from('lookbook_items').update(record).eq('id', id)
      : await supabase.from('lookbook_items').insert(record)
    if (error) return { ok: false, error: error.message }
    await removeUnused([old?.image_url])
    revalidateStore()
    return { ok: true, message: id ? 'Lookbook card updated.' : 'Lookbook card added.' }
  })
}

export async function deleteLookbookItem(id: string) {
  return guarded(async () => {
    const { supabase } = await requireAdmin(['admin', 'manager'])
    const { data: old } = await supabase.from('lookbook_items').select('image_url').eq('id', id).maybeSingle()
    const { error } = await supabase.from('lookbook_items').delete().eq('id', id)
    if (error) return { ok: false, error: error.message }
    await removeUnused([old?.image_url])
    revalidateStore()
    return { ok: true, message: 'Card removed.' }
  })
}

/* ---------------- Orders ---------------- */

function orderError(message: string) {
  if (message.includes('PAYMENT_NOT_VERIFIED')) return 'Verify the payment before shipping this order.'
  if (message.includes('TRX_DUPLICATE')) return 'This Transaction ID is already used by another order.'
  if (message.includes('DELIVERED_CANNOT_CANCEL')) return 'A delivered order cannot be cancelled.'
  if (message.includes('PAYMENT_REJECTED')) return 'This payment was rejected. Verify the payment before moving the order forward.'
  return message
}

export async function updateOrder(fd: FormData) {
  return guarded(async () => {
    const { supabase, role } = await requireAdmin(['admin', 'manager', 'packer'])
    const id = s(fd, 'id', 36)
    const status = s(fd, 'status', 20) as OrderStatus
    if (!ORDER_STATUSES.includes(status)) return { ok: false, error: 'Invalid status.' }

    if (status === 'cancelled') {
      const { error } = await supabase.rpc('cancel_order', { p_order_id: id })
      if (error) return { ok: false, error: orderError(error.message) }
    }

    const { error } = await supabase
      .from('orders')
      .update({
        ...(status !== 'cancelled' && { status }),
        courier_name: s(fd, 'courier_name', 60),
        courier_tracking_id: s(fd, 'courier_tracking_id', 80),
        tracking_note: s(fd, 'tracking_note', 500),
        ...(role !== 'packer' && { admin_note: s(fd, 'admin_note', 1000) }),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
    if (error) return { ok: false, error: orderError(error.message) }
    revalidatePath('/admin')
    return { ok: true, message: 'Order updated.' }
  })
}

export async function setPaymentVerification(id: string, verdict: 'verified' | 'rejected') {
  return guarded(async () => {
    const { supabase } = await requireAdmin(['admin', 'manager'])
    const { data: order, error: readErr } = await supabase.from('orders').select('status, trx_id, payment_method').eq('id', id).single()
    if (readErr || !order) return { ok: false, error: 'Order not found.' }
    // Card payments are collected through a payment link, so they have no TrxID.
    if (!order.trx_id && order.payment_method !== 'card') return { ok: false, error: 'This order has no payment to verify.' }
    if (order.status === 'cancelled') return { ok: false, error: 'This order is cancelled.' }
    if (verdict === 'rejected' && (order.status === 'shipped' || order.status === 'delivered')) {
      return { ok: false, error: 'This order has already been shipped, so the payment cannot be rejected here.' }
    }
    const { error } = await supabase
      .from('orders')
      .update({
        payment_status: verdict,
        ...(verdict === 'verified' && order.status === 'pending' && { status: 'payment_verified' }),
        ...(verdict === 'rejected' && (order.status === 'payment_verified' || order.status === 'packed') && { status: 'pending' }),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
    if (error) return { ok: false, error: orderError(error.message) }
    revalidatePath('/admin')
    return { ok: true, message: verdict === 'verified' ? 'Payment verified.' : 'Payment rejected.' }
  })
}

/* ---------------- Payments, shipping, coupons ---------------- */

export async function savePaymentMethod(fd: FormData) {
  return guarded(async () => {
    const { supabase } = await requireAdmin()
    const code = s(fd, 'code', 10)
    if (!['bkash', 'nagad', 'cod', 'card'].includes(code)) return { ok: false, error: 'Unknown payment method.' }
    const account_number = s(fd, 'account_number', 20)
    if ((code === 'bkash' || code === 'nagad') && account_number && !BD_PHONE_REGEX.test(account_number)) {
      return { ok: false, error: 'Wallet number must be 11 digits starting with 01.' }
    }
    const { error } = await supabase
      .from('payment_methods')
      .update({
        label: s(fd, 'label', 40) || code,
        enabled: bool(fd, 'enabled'),
        account_number,
        account_type: s(fd, 'account_type', 20),
        instructions: s(fd, 'instructions', 500),
        api_enabled: bool(fd, 'api_enabled'),
      })
      .eq('code', code)
    if (error) return { ok: false, error: error.message }
    revalidateStore()
    return { ok: true, message: 'Payment method saved.' }
  })
}

export async function saveShipping(fd: FormData) {
  return guarded(async () => {
    const { supabase } = await requireAdmin()
    const codes = fd.getAll('zone_code').map(String)
    for (const code of codes) {
      const fee = num(fd, `fee_${code}`)
      if (fee === null || Number.isNaN(fee) || fee < 0) return { ok: false, error: `Enter a valid fee for ${code}.` }
      const { error } = await supabase
        .from('shipping_zones')
        .update({ fee, eta: s(fd, `eta_${code}`, 40), enabled: bool(fd, `enabled_${code}`) })
        .eq('code', code)
      if (error) return { ok: false, error: error.message }
    }
    const threshold = num(fd, 'free_delivery_threshold') ?? 0
    if (Number.isNaN(threshold) || threshold < 0) return { ok: false, error: 'Free-delivery threshold must be 0 or more (0 disables it).' }
    const { error } = await supabase.from('store_settings').update({ free_delivery_threshold: threshold }).eq('id', 1)
    if (error) return { ok: false, error: error.message }
    revalidateStore()
    return { ok: true, message: 'Shipping saved.' }
  })
}

export async function createCoupon(fd: FormData) {
  return guarded(async () => {
    const { supabase } = await requireAdmin()
    const code = s(fd, 'code', 32).toUpperCase()
    const type = s(fd, 'discount_type', 10)
    const value = num(fd, 'value')
    const min = num(fd, 'min_subtotal') ?? 0
    const max = num(fd, 'max_discount')
    const limit = num(fd, 'usage_limit')
    const expires = s(fd, 'expires_at', 30)
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return { ok: false, error: 'Code must be 3-32 letters, numbers, - or _.' }
    if (!['percent', 'fixed'].includes(type)) return { ok: false, error: 'Choose percent or fixed.' }
    if (value === null || Number.isNaN(value) || value <= 0 || (type === 'percent' && value > 100)) return { ok: false, error: 'Enter a valid discount value.' }
    if (Number.isNaN(min) || min < 0) return { ok: false, error: 'Minimum subtotal must be 0 or more.' }
    if (max !== null && (Number.isNaN(max) || max <= 0)) return { ok: false, error: 'Max discount must be positive.' }
    if (limit !== null && (Number.isNaN(limit) || limit < 1 || !Number.isInteger(limit))) return { ok: false, error: 'Usage limit must be a whole number.' }
    const { error } = await supabase.from('coupons').insert({
      code,
      discount_type: type,
      value,
      min_subtotal: min,
      max_discount: max,
      usage_limit: limit,
      // A coupon stays valid until the end of the chosen day, Dhaka time.
      expires_at: expires ? new Date(`${expires}T23:59:59+06:00`).toISOString() : null,
    })
    if (error) return { ok: false, error: error.code === '23505' ? 'That coupon code already exists.' : error.message }
    revalidatePath('/admin/payments')
    return { ok: true, message: `Coupon ${code} created.` }
  })
}

export async function toggleCoupon(id: string, active: boolean) {
  return guarded(async () => {
    const { supabase } = await requireAdmin()
    const { error } = await supabase.from('coupons').update({ is_active: active }).eq('id', id)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/admin/payments')
    return { ok: true }
  })
}

export async function deleteCoupon(id: string) {
  return guarded(async () => {
    const { supabase } = await requireAdmin()
    const { error } = await supabase.from('coupons').delete().eq('id', id)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/admin/payments')
    return { ok: true, message: 'Coupon deleted.' }
  })
}
