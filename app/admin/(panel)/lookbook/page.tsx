import { ActionForm, Checkbox, SubmitButton } from '@/components/admin/action-form'
import { Field } from '@/components/admin/field'
import { RowButton } from '@/components/admin/row-button'
import { deleteLookbookItem, saveLookbookItem } from '@/lib/admin/actions'
import { requireAdmin } from '@/lib/auth'
import type { LookbookItem } from '@/lib/types'

export default async function LookbookPage() {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase.from('lookbook_items').select('*').order('display_order')
  const items: (LookbookItem | undefined)[] = [undefined, ...((data ?? []) as LookbookItem[])]
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold">Lookbook</h1>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {items.map((i) => (
        <details key={i?.id ?? 'new'} className="rounded-2xl border bg-card p-4">
          <summary className="cursor-pointer font-semibold">{i?.title ?? 'Add card'}</summary>
          <ActionForm action={saveLookbookItem} resetOnSuccess={!i} className="grid gap-3 pt-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={i?.id ?? ''} />
            <Field label="Title" name="title" value={i?.title} />
            <Field label="Subtitle" name="subtitle" value={i?.subtitle} />
            <Field label="Link" name="link_url" value={i?.link_url} />
            <Field label="Display order" name="display_order" type="number" value={i?.display_order ?? 0} />
            <Field label="Image (max 2 MB)" name="image" type="file" wide />
            <Checkbox id={`lb-${i?.id ?? 'new'}`} name="is_active" label="Visible" defaultChecked={i?.is_active ?? true} />
            <SubmitButton className="sm:col-span-2">Save card</SubmitButton>
          </ActionForm>
          {i && <div className="mt-3"><RowButton action={deleteLookbookItem.bind(null, i.id)} label="Delete card" confirmLabel="Delete this card?" /></div>}
        </details>
      ))}
    </div>
  )
}
