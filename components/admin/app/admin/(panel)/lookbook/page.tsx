import { ActionButton } from '@/components/admin/action-button'
import { ActionForm, Checkbox, SubmitButton } from '@/components/admin/action-form'
import { Field, PageHeader, card } from '@/components/admin/ui'
import { deleteLookbookItem, saveLookbookItem } from '@/lib/admin/actions'
import { requirePage } from '@/lib/auth'
import type { LookbookItem } from '@/lib/types'

function ItemForm({ item }: { item?: LookbookItem }) {
  const k = item?.id ?? 'new'
  return (
    <ActionForm action={saveLookbookItem} resetOnSuccess={!item} className="grid gap-3 md:grid-cols-2">
      <input type="hidden" name="id" value={item?.id ?? ''} />
      <Field id={`t-${k}`} name="title" label="Title" value={item?.title} required />
      <Field id={`s-${k}`} name="subtitle" label="Subtitle" value={item?.subtitle} />
      <Field id={`l-${k}`} name="link_url" label="Link (https://, / or #)" value={item?.link_url} />
      <Field id={`o-${k}`} name="display_order" label="Order" type="number" value={item?.display_order ?? 0} />
      <Field id={`i-${k}`} name="image" label="Image (max 2 MB)" type="file" />
      <Checkbox id={`a-${k}`} name="is_active" label="Visible" defaultChecked={item?.is_active ?? true} />
      <SubmitButton className="md:col-span-2 md:justify-self-start">{item ? 'Save card' : 'Add card'}</SubmitButton>
    </ActionForm>
  )
}

export default async function LookbookPage() {
  const { supabase } = await requirePage(['admin', 'manager'])
  const { data, error } = await supabase.from('lookbook_items').select('*').order('display_order')
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Lookbook" hint="Photo cards shown on the home page." />
      {error && <p className="text-sm text-destructive">Could not load: {error.message}</p>}
      <div className={card}>
        <h2 className="mb-3 font-semibold">New card</h2>
        <ItemForm />
      </div>
      {((data ?? []) as LookbookItem[]).map((item) => (
        <details key={item.id} className={card}>
          <summary className="cursor-pointer text-sm font-semibold">{item.title}</summary>
          <div className="mt-4 flex flex-col gap-3">
            <ItemForm item={item} />
            <ActionButton danger confirmText="Delete this card?" action={deleteLookbookItem.bind(null, item.id)}>Delete</ActionButton>
          </div>
        </details>
      ))}
    </div>
  )
}
