import { ActionButton } from '@/components/admin/action-button'
import { LiveStock, LiveStockProvider } from '@/components/admin/live-stock'
import { ActionForm, Checkbox, SubmitButton } from '@/components/admin/action-form'
import { SizeStockEditor } from '@/components/admin/size-stock-editor'
import { Area, Field, PageHeader, card } from '@/components/admin/ui'
import { deleteProduct, saveProduct, toggleRail } from '@/lib/admin/actions'
import { readStock } from '@/lib/admin/stock-data'
import { requirePage } from '@/lib/auth'
import { getAllProductsForAdmin } from '@/lib/data'
import { formatBDT } from '@/lib/format'
import type { Product } from '@/lib/types'

function ProductForm({ p, discounts }: { p?: Product; discounts: boolean }) {
  const k = p?.id ?? 'new'
  return (
    <ActionForm action={saveProduct} resetOnSuccess={!p} className="grid gap-3 md:grid-cols-2">
      <input type="hidden" name="id" value={p?.id ?? ''} />
      <Field id={`n-${k}`} name="name" label="Name" value={p?.name} required />
      <Field id={`s-${k}`} name="slug" label="Slug (blank = from name)" value={p?.slug} />
      <Field id={`p-${k}`} name="price" label="Price (৳)" type="number" value={p?.price} required />
      <Field id={`c-${k}`} name="compare_at_price" label="Old price (optional)" type="number" value={p?.compare_at_price} />
      <Field id={`g-${k}`} name="category" label="Category" value={p?.category ?? 'Shirts'} />
      <Field id={`r-${k}`} name="rail_order" label="Rail order" type="number" value={p?.rail_order ?? 0} />
      <Field id={`co-${k}`} name="colors" label="Colors, e.g. Black:#000000, Sand:#d8c3a5" value={p?.colors.map((c) => `${c.name}:${c.hex}`).join(', ')} />
      <SizeStockEditor variants={p?.product_variants} discounts={discounts} />
      <Area id={`d-${k}`} name="description" label="Description" value={p?.description} />
      <Area id={`f-${k}`} name="fit_notes" label="Fit notes" value={p?.fit_notes} />
      <Field id={`fi-${k}`} name="front_image" label="Front image (max 5 MB)" type="file" />
      <Field id={`bi-${k}`} name="back_image" label="Back image" type="file" />
      <Checkbox id={`a-${k}`} name="is_active" label="Visible in store" defaultChecked={p?.is_active ?? true} />
      <Checkbox id={`sr-${k}`} name="show_on_rail" label="Show on rail" defaultChecked={p?.show_on_rail ?? true} />
      <SubmitButton className="md:col-span-2 md:justify-self-start">{p ? 'Save product' : 'Add product'}</SubmitButton>
    </ActionForm>
  )
}

export default async function ProductsPage() {
  const { supabase } = await requirePage(['admin', 'manager'])
  const [products, stock] = await Promise.all([getAllProductsForAdmin(supabase), readStock(supabase)])
  // The discount box appears once the database has the sale_price column.
  const discounts = !(await supabase.from('product_variants').select('sale_price').limit(1)).error
  return (
    <LiveStockProvider initial={stock ?? {}}>
    <div className="flex flex-col gap-4">
      <PageHeader title="Products & Rail" hint="Add products, set stock and choose what shows on the rail. Stock numbers update by themselves." />
      <details className={card}>
        <summary className="cursor-pointer font-semibold">+ New product</summary>
        <div className="mt-4">
          <ProductForm discounts={discounts} />
        </div>
      </details>
      {products.map((p) => (
        <details key={p.id} className={card}>
          <summary className="flex cursor-pointer list-none gap-3 text-sm [&::-webkit-details-marker]:hidden">
            {p.front_image_url ? (
              <img src={p.front_image_url} alt="" loading="lazy" className="h-24 w-20 shrink-0 rounded-lg border bg-secondary object-contain" />
            ) : (
              <span className="grid h-24 w-20 shrink-0 place-items-center rounded-lg border bg-secondary text-center text-xs text-muted-foreground">No image</span>
            )}
            <span className="flex min-w-0 flex-col gap-1.5">
              <span>
                <strong>{p.name}</strong> · {formatBDT(p.price)}
                {!p.is_active && ' · Hidden'}
              </span>
              <LiveStock productId={p.id} />
              <span className="text-xs text-primary underline">Edit product</span>
            </span>
          </summary>
          <div className="mt-4 flex flex-col gap-3">
            <ProductForm key={p.product_variants.map((v) => `${v.size}:${v.stock}:${v.sale_price}`).join('|')} p={p} discounts={discounts} />
            <div className="flex gap-2">
              <ActionButton action={toggleRail.bind(null, p.id, !p.show_on_rail)}>{p.show_on_rail ? 'Remove from rail' : 'Add to rail'}</ActionButton>
              <ActionButton danger confirmText={`Delete ${p.name}?`} action={deleteProduct.bind(null, p.id)}>Delete</ActionButton>
            </div>
          </div>
        </details>
      ))}
    </div>
    </LiveStockProvider>
  )
}
