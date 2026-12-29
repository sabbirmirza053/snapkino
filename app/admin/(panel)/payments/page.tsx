import { ActionButton } from '@/components/admin/action-button'
import { ActionForm, Checkbox, FieldLabel, SubmitButton, adminInput } from '@/components/admin/action-form'
import { Area, Field, PageHeader, card } from '@/components/admin/ui'
import { createCoupon, deleteCoupon, savePaymentMethod, saveShipping, toggleCoupon } from '@/lib/admin/actions'
import { requirePage } from '@/lib/auth'
import type { Coupon, PaymentMethod, ShippingZone } from '@/lib/types'

export default async function PaymentsPage() {
  const { supabase } = await requirePage()
  const [methods, zones, coupons, settings] = await Promise.all([
    supabase.from('payment_methods').select('*').order('display_order'),
    supabase.from('shipping_zones').select('*').order('display_order'),
    supabase.from('coupons').select('*').order('code'),
    supabase.from('store_settings').select('free_delivery_threshold').eq('id', 1).maybeSingle(),
  ])
  const error = methods.error ?? zones.error ?? coupons.error ?? settings.error
  if (error) return <p className="text-sm text-destructive">Could not load settings: {error.message}</p>

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Payments & Shipping" hint="Wallet numbers, delivery charges and coupons." />
      <div className="grid gap-4 lg:grid-cols-2">
        {((methods.data ?? []) as PaymentMethod[]).map((m) => (
          <ActionForm key={m.code} action={savePaymentMethod} className={`${card} flex flex-col gap-3`}>
            <input type="hidden" name="code" value={m.code} />
            <Field id={`l-${m.code}`} name="label" label="Name shown to customers" value={m.label} />
            <Field id={`n-${m.code}`} name="account_number" label="Wallet number" value={m.account_number} />
            <Field id={`t-${m.code}`} name="account_type" label="Account type" value={m.account_type} />
            <Area id={`i-${m.code}`} name="instructions" label="Instructions" value={m.instructions} />
            <Checkbox id={`e-${m.code}`} name="enabled" label="Enabled" defaultChecked={m.enabled} />
            {m.api_enabled && <input type="hidden" name="api_enabled" value="on" />}
            <SubmitButton className="self-start">Save {m.label}</SubmitButton>
          </ActionForm>
        ))}
      </div>

      <ActionForm action={saveShipping} className={`${card} flex flex-col gap-3`}>
        <h2 className="font-semibold">Delivery zones</h2>
        {((zones.data ?? []) as ShippingZone[]).map((z) => (
          <div key={z.code} className="grid items-end gap-3 md:grid-cols-3">
            <input type="hidden" name="zone_code" value={z.code} />
            <Field id={`fee-${z.code}`} name={`fee_${z.code}`} label={`${z.label} charge (৳)`} type="number" value={z.fee} />
            <Field id={`eta-${z.code}`} name={`eta_${z.code}`} label="Delivery time" value={z.eta} />
            <Checkbox id={`en-${z.code}`} name={`enabled_${z.code}`} label="Enabled" defaultChecked={z.enabled} />
          </div>
        ))}
        <Field id="threshold" name="free_delivery_threshold" label="Free delivery above (৳, 0 = off)" type="number" value={settings.data?.free_delivery_threshold} />
        <SubmitButton className="self-start">Save delivery</SubmitButton>
      </ActionForm>

      <ActionForm action={createCoupon} resetOnSuccess className={`${card} grid gap-3 md:grid-cols-3`}>
        <h2 className="font-semibold md:col-span-3">New coupon</h2>
        <Field id="code" name="code" label="Code" required />
        <FieldLabel label="Type" htmlFor="dtype">
          <select id="dtype" name="discount_type" className={adminInput}>
            <option value="percent">Percent</option>
            <option value="fixed">Fixed ৳</option>
          </select>
        </FieldLabel>
        <Field id="value" name="value" label="Value" type="number" required />
        <Field id="min" name="min_subtotal" label="Minimum order (৳)" type="number" />
        <Field id="max" name="max_discount" label="Max discount (৳)" type="number" />
        <Field id="limit" name="usage_limit" label="Usage limit" type="number" />
        <Field id="exp" name="expires_at" label="Expires" type="date" />
        <SubmitButton className="self-end">Create coupon</SubmitButton>
      </ActionForm>

      <ul className="flex flex-col gap-2">
        {((coupons.data ?? []) as Coupon[]).map((c) => (
          <li key={c.id} className={`${card} flex flex-wrap items-center gap-3 text-sm`}>
            <strong className="font-mono">{c.code}</strong>
            <span>{c.discount_type === 'percent' ? `${Number(c.value)}%` : `৳${Number(c.value)}`} · used {c.used_count}{c.usage_limit ? `/${c.usage_limit}` : ''}</span>
            <span className="ml-auto flex gap-2">
              <ActionButton action={toggleCoupon.bind(null, c.id, !c.is_active)}>{c.is_active ? 'Disable' : 'Enable'}</ActionButton>
              <ActionButton danger confirmText={`Delete ${c.code}?`} action={deleteCoupon.bind(null, c.id)}>Delete</ActionButton>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
