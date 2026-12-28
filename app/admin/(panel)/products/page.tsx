import { ActionForm, Checkbox, SubmitButton } from '@/components/admin/action-form'
import { Field } from '@/components/admin/field'
import { RowButton } from '@/components/admin/row-button'
import { deleteProduct, saveProduct, toggleRail } from '@/lib/admin/actions'
import { requireAdmin } from '@/lib/auth'
import { formatBDT } from '@/lib/format'
import { SIZES, type Product } from '@/lib/types'

function ProductForm({ p }: { p?: Product }) {
  const key = p?.id ?? 'new'
  return (
    <ActionForm action={saveProduct} resetOnSuccess={!p} className="grid gap-3 pt-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={p?.id ?? ''} />
      <Field label="Name" name="name" value={p?.name} />
      <Field label="Slug (optional)" name="slug" value={p?.slug} />
      <Field label="Category" name="category" value={p?.category} />
      <Field label="Price (৳)" name="price" type="number" value={p?.price} />
      <Field label="Compare-at price (৳)" name="compare_at_price" type="number" value={p?.compare_at_price} />
      <Field label="Rail order" name="rail_order" type="number" value={p?.rail_order ?? 0} />
      <Field label="Colors (Name:#hex, comma separated)" name="colors" wide value={p?.colors.map((c) => `${c.name}:${c.hex}`).join(', ')} />
      <Field label="Description" name="description" area value={p?.description} />
      <Field label="Fit notes" name="fit_notes" area value={p?.fit_notes} />
      <Field label="Front image (max 5 MB)" name="front_image" type="file" />
      <Field label="Back image (max 5 MB)" name="back_image" type="file" />
      {SIZES.map((size) => (
        <Field key={size} label={`Stock ${size}`} name={`stock_${size}`} type="number" value={p?.product_variants.find((v) => v.size === size)?.stock ?? 0} />
      ))}
      <Checkbox id={`rail-${key}`} name="show_on_rail" label="Show on Hanger Rail" defaultChecked={p?.show_on_rail} />
      <Checkbox id={`active-${key}`} name="is_active" label="Visible in store" defaultChecked={p?.is_active ?? true} />
      <SubmitButton className="sm:col-span-2">{p ? 'Save product' : 'Create product'}</SubmitButton>
    </ActionForm>
  )
}

export default async function ProductsPage() {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase.from('products').select('*, product_variants(*)').order('rail_order')
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold">Products &amp; Hanger Rail</h1>
      {error && <p className="text-sm text-destructive">Could not load products: {error.message}</p>}
      <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">Add product</summary><ProductForm /></details>
      {((data ?? []) as Product[]).map((p) => (
        <details key={p.id} className="rounded-2xl border bg-card p-4">
          <summary className="cursor-pointer font-semibold">{p.name}, {formatBDT(Number(p.price))}</summary>
          <ProductForm p={p} />
          <div className="mt-3 flex gap-2">
            <RowButton action={toggleRail.bind(null, p.id, !p.show_on_rail)} label={p.show_on_rail ? 'Remove from rail' : 'Show on rail'} />
            <RowButton action={deleteProduct.bind(null, p.id)} label="Delete product" confirmLabel={`Delete ${p.name}?`} />
          </div>
        </details>
      ))}
    </div>
  )
}
