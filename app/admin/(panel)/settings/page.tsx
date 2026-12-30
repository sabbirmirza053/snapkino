import { StorageUsage } from '@/components/admin/storage-usage'
import { AdminThemePicker } from '@/components/admin/admin-nav'
import { ActionForm, Checkbox, SubmitButton } from '@/components/admin/action-form'
import { Area, Field, PageHeader, card } from '@/components/admin/ui'
import { saveSettings } from '@/lib/admin/actions'
import { BAG_COLORS, toBagColor } from '@/lib/bag'
import { THEMES } from '@/lib/themes'
import { requirePage } from '@/lib/auth'
import { getStoreSettings } from '@/lib/data'
import { SIZES } from '@/lib/types'

export default async function SettingsPage() {
  await requirePage()
  const s = await getStoreSettings()
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Store Settings" hint="Branding, contacts, size guide and policies." />
      <StorageUsage />
      <ActionForm action={saveSettings} className={`${card} grid gap-3 md:grid-cols-2`}>
        <Field id="store_name" name="store_name" label="Store name" value={s.store_name} />
        <Field id="tagline" name="tagline" label="Tagline" value={s.tagline} />
        <section className="flex flex-col gap-2 rounded-xl border p-3 md:col-span-2">
          <h2 className="font-display text-lg font-bold">Colors</h2>
          <details name="colors" className="group rounded-xl border bg-card">
            <summary className="flex cursor-pointer items-center justify-between gap-2 p-3 text-sm font-semibold">
              Website Color
              <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
            </summary>
            <div className="border-t p-3">
              <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3">
            {THEMES.map((t) => (
              <label key={t.code} className="flex cursor-pointer items-center gap-2 rounded-lg border-2 px-2 py-1 text-xs has-checked:border-primary has-focus-visible:ring-2">
                <input type="radio" name="default_theme" value={t.code} defaultChecked={s.default_theme === t.code} className="sr-only" />
                <span aria-hidden className="size-4 shrink-0 rounded-full border" style={{ background: t.swatch }} />
                {t.label}
              </label>
            ))}
          </div>
            </div>
          </details>
          <details name="colors" className="group rounded-xl border bg-card">
            <summary className="flex cursor-pointer items-center justify-between gap-2 p-3 text-sm font-semibold">
              Bag Animation Color
              <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
            </summary>
            <div className="border-t p-3">
              <div className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
            {BAG_COLORS.map(([hex, label]) => (
              <label key={hex} className="flex cursor-pointer items-center gap-2 rounded-lg border-2 px-2 py-1 text-xs has-checked:border-primary has-focus-visible:ring-2">
                <input type="radio" name="bag_color" value={hex} defaultChecked={toBagColor(s.bag_color) === hex} className="sr-only" />
                <span aria-hidden className="size-4 shrink-0 rounded-full border" style={{ background: hex }} />
                {label}
              </label>
            ))}
          </div>
            </div>
          </details>
          <details name="colors" className="group rounded-xl border bg-card">
            <summary className="flex cursor-pointer items-center justify-between gap-2 p-3 text-sm font-semibold">
              Admin Panel Color
              <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
            </summary>
            <div className="border-t p-3">
              <AdminThemePicker />
            <p className="mt-2 text-xs text-muted-foreground">Changes right away, on this device only.</p>
            </div>
          </details>
        </section>
        <details className="group rounded-xl border bg-card md:col-span-2">
          <summary className="flex cursor-pointer items-center justify-between gap-2 p-3 text-sm font-semibold">
            Contact &amp; Social Media
            <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
          </summary>
          <div className="grid gap-3 border-t p-3 md:grid-cols-2">
          <Field id="support_phone" name="support_phone" label="Support phone" value={s.support_phone} />
          <Field id="support_email" name="support_email" label="Support email" value={s.support_email} />
          <Field id="facebook_url" name="facebook_url" label="Facebook URL" value={s.facebook_url} />
          <Field id="instagram_url" name="instagram_url" label="Instagram URL" value={s.instagram_url} />
          <Field id="tiktok_url" name="tiktok_url" label="TikTok URL" value={s.tiktok_url} />
          </div>
        </details>
        <Field id="logo" name="logo" label="Logo (max 2 MB)" type="file" />
        <Field id="favicon" name="favicon" label="Favicon" type="file" />
        <Checkbox id="remove_logo" name="remove_logo" label="Remove current logo" />
        <div className="flex flex-col gap-2 md:col-span-2">
          <h2 className="font-semibold">Size guide</h2>
          {SIZES.map((size) => {
            const row = s.size_guide.find((r) => r.size === size)
            return (
              <div key={size} className="grid grid-cols-3 gap-2">
                <Field id={`${size}c`} name={`guide_${size}_chest`} label={`${size} chest`} value={row?.chest} />
                <Field id={`${size}l`} name={`guide_${size}_length`} label={`${size} length`} value={row?.length} />
                <Field id={`${size}s`} name={`guide_${size}_shoulder`} label={`${size} shoulder`} value={row?.shoulder} />
              </div>
            )
          })}
        </div>
        <div className="flex flex-col gap-3 md:col-span-2">
          <Area id="return_policy" name="return_policy" label="Return policy" value={s.return_policy} rows={6} />
          <Area id="privacy_policy" name="privacy_policy" label="Privacy policy" value={s.privacy_policy} rows={6} />
          <Area id="terms" name="terms" label="Terms" value={s.terms} rows={6} />
        </div>
        <SubmitButton className="justify-self-start">Save settings</SubmitButton>
      </ActionForm>
    </div>
  )
}
