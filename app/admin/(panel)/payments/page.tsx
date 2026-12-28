import { ActionForm, Checkbox, SubmitButton } from '@/components/admin/action-form'
import { Field } from '@/components/admin/field'
import { RowButton } from '@/components/admin/row-button'
import { createCoupon, deleteCoupon, savePaymentMethod, saveShipping, toggleCoupon } from '@/lib/admin/actions'
import { requireAdmin } from '@/lib/auth'
import type { Coupon, PaymentMethod, ShippingZone } from '@/lib/types'

const box = 'grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2'

export default async function PaymentsPage() {
  const { supabase } = await requireAdmin()
  const [m, z, c, s] = await Promise.all([
    supabase.from('payment_methods').select('*').order('display_order'),
    supabase.from('shipping_zones').select('*').order('display_order'),
    supabase.from('coupons').select('*').order('code'),
    supabase.from('store_settings').select('free_delivery_threshold').eq('id', 1).single(),
  ])
  const error = m.error ?? z.error ?? c.error ?? s.error
  if (error) return <p className="text-sm text-destructive">Could not load settings: {error.message}</p>
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold">Payments &amp; Shipping</h1>
      {((m.data ?? []) as PaymentMethod[]).map((p) => (
        <ActionForm key={p.code} action={savePaymentMethod} className={box}>
          <input type="hidden" name="code" value={p.code} />
          <Field label="Label" name="label" value={p.label} />
          <Field label="Wallet number" name="account_number" value={p.account_number} />
          <Field label="Account type" name="account_type" value={p.account_type} />
          <Field label="Instructions" name="instructions" area value={p.instructions} />
          <Checkbox id={`en-${p.code}`} name="enabled" label={`Enable ${p.label}`} defaultChecked={p.enabled} />
          <Checkbox id={`api-${p.code}`} name="api_enabled" label="API hook" defaultChecked={p.api_enabled} />
          <SubmitButton className="sm:col-span-2">Save {p.label}</SubmitButton>
        </ActionForm>
      ))}
      <ActionForm action={saveShipping} className={box}>
        {((z.data ?? []) as ShippingZone[]).map((x) => (
          <fieldset key={x.code} className="grid gap-2">
            <input type="hidden" name="zone_code" value={x.code} />
            <Field label={`${x.label} fee (৳)`} name={`fee_${x.code}`} type="number" value={x.fee} />
            <Field label="Delivery time" name={`eta_${x.code}`} value={x.eta} />
            <Checkbox id={`z-${x.code}`} name={`enabled_${x.code}`} label="Enabled" defaultChecked={x.enabled} />
          </fieldset>
        ))}
        <Field label="Free-delivery threshold (৳, 0 = off)" name="free_delivery_threshold" type="number" wide value={s.data?.free_delivery_threshold} />
        <SubmitButton className="sm:col-span-2">Save shipping</SubmitButton>
      </ActionForm>
      <ActionForm action={createCoupon} resetOnSuccess className={box}>
        <Field label="Coupon code" name="code" />
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Type
          <select name="discount_type" className="rounded-lg border bg-card px-3 py-2 text-sm text-foreground"><option value="percent">Percent</option><option value="fixed">Fixed ৳</option></select>
        </label>
        <Field label="Value" name="value" type="number" />
        <Field label="Minimum subtotal" name="min_subtotal" type="number" />
        <Field label="Max discount" name="max_discount" type="number" />
        <Field label="Usage limit" name="usage_limit" type="number" />
        <Field label="Expires" name="expires_at" type="date" />
        <SubmitButton className="sm:col-span-2">Create coupon</SubmitButton>
      </ActionForm>
      {((c.data ?? []) as Coupon[]).map((x) => (
        <div key={x.id} className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-sm">
          <b className="mr-auto">{x.code}: {x.value}{x.discount_type === 'percent' ? '%' : '৳'}, used {x.used_count}</b>
          <RowButton action={toggleCoupon.bind(null, x.id, !x.is_active)} label={x.is_active ? 'Disable' : 'Enable'} />
          <RowButton action={deleteCoupon.bind(null, x.id)} label="Delete" confirmLabel={`Delete ${x.code}?`} />
        </div>
      ))}
    </div>
  )
}
