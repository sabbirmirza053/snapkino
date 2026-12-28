import { ActionForm, Checkbox, SubmitButton } from '@/components/admin/action-form'
import { Field } from '@/components/admin/field'
import { saveSettings } from '@/lib/admin/actions'
import { requireAdmin } from '@/lib/auth'
import { SIZES, type StoreSettings } from '@/lib/types'

export default async function SettingsPage() {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase.from('store_settings').select('*').eq('id', 1).single()
  if (error) return <p className="text-sm text-destructive">Could not load settings: {error.message}</p>
  const s = data as StoreSettings
  return (
    <ActionForm action={saveSettings} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
      <h1 className="font-display text-2xl font-bold sm:col-span-2">Store Settings</h1>
      <Field label="Store name" name="store_name" value={s.store_name} />
      <Field label="Tagline" name="tagline" value={s.tagline} />
      <Field label="Logo (max 2 MB)" name="logo" type="file" />
      <Field label="Favicon" name="favicon" type="file" />
      <Checkbox id="remove_logo" name="remove_logo" label="Remove current logo" />
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">Default backdrop
        <select name="default_theme" defaultValue={s.default_theme} className="rounded-lg border bg-card px-3 py-2 text-sm text-foreground">
          <option value="cyan">Cyan Checkerboard Glow</option><option value="sand">Warm Sand</option><option value="sky">Soft Sky</option>
        </select>
      </label>
      {(['support_phone', 'support_email', 'facebook_url', 'instagram_url', 'tiktok_url'] as const).map((k) => (
        <Field key={k} label={k.replace(/_/g, ' ')} name={k} value={s[k]} />
      ))}
      {SIZES.map((size) => {
        const row = s.size_guide?.find((r) => r.size === size)
        return (['chest', 'length', 'shoulder'] as const).map((k) => (
          <Field key={size + k} label={`Size ${size} ${k}`} name={`guide_${size}_${k}`} value={row?.[k]} />
        ))
      })}
      <Field label="Return / Refund policy" name="return_policy" area value={s.return_policy} />
      <Field label="Privacy policy" name="privacy_policy" area value={s.privacy_policy} />
      <Field label="Terms" name="terms" area value={s.terms} />
      <SubmitButton className="sm:col-span-2">Save settings</SubmitButton>
    </ActionForm>
  )
}
