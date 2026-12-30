import { BagDesignPicker } from '@/components/admin/bag-design-picker'
import { StorageUsage } from '@/components/admin/storage-usage'
import { AdminThemePicker } from '@/components/admin/admin-nav'
import { ActionForm, Checkbox, SubmitButton } from '@/components/admin/action-form'
import { Area, Field, PageHeader, card } from '@/components/admin/ui'
import { saveSettings } from '@/lib/admin/actions'
import { BAG_COLORS, toBagColor } from '@/lib/bag'
import { toBagDesign } from '@/lib/bag-designs'
import { THEMES } from '@/lib/themes'
import { requirePage } from '@/lib/auth'
import { getStoreSettings } from '@/lib/data'
import { GUIDE_SIZES } from '@/lib/sizes'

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
        <Field id="bag_name" name="bag_name" label="Bag name (empty = store name)" value={s.bag_name ?? ''} />
        <label htmlFor="fold_bag" className="flex cursor-pointer items-center justify-between gap-3 self-end rounded-xl border p-3 text-sm font-medium">
          <span>
            Fold-into-bag animation
            <span className="block text-xs text-muted-foreground">Off = the usual bag animation</span>
          </span>
          <input id="fold_bag" type="checkbox" role="switch" name="fold_bag" defaultChecked={Boolean(s.fold_bag)} className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-zinc-300 transition-colors before:absolute before:left-0.5 before:top-0.5 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-primary checked:before:translate-x-5" />
        </label>
        <div className="md:col-span-2">
          <Field id="ticker_text" name="ticker_text" label="Top moving line text (empty = default)" value={s.ticker_text ?? ''} />
        </div>
        <details className="rounded-xl border p-4 md:col-span-2">
          <summary className="cursor-pointer font-display text-lg font-bold">Theme &amp; Colors</summary>
          <div className="mt-4 flex flex-col gap-4">
          <Checkbox id="rail_autoplay" name="rail_autoplay" label="Autoplay the garment rail" defaultChecked={Boolean(s.rail_autoplay)} />
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Rail Design (all customers see this)</legend>
            <div className="flex flex-wrap gap-1.5">
              {([['classic', 'Side Rail'], ['round', 'Round 3D'], ['stack', 'Stacked']] as const).map(([code, label]) => (
                <label key={code} className="flex cursor-pointer items-center rounded-full border-2 px-2.5 py-1 text-xs has-checked:border-primary has-focus-visible:ring-2">
                  <input type="radio" name="rail_style" value={code} defaultChecked={(s.rail_style ?? 'classic') === code} className="sr-only" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-sm font-semibold">Website Theme (all customers see this)</legend>
          <div className="flex flex-wrap gap-1.5">
            {THEMES.map((t) => (
              <label key={t.code} className="flex cursor-pointer items-center gap-2 rounded-full border-2 px-2.5 py-1 text-xs has-checked:border-primary has-focus-visible:ring-2">
                <input type="radio" name="default_theme" value={t.code} defaultChecked={s.default_theme === t.code} className="sr-only" />
                <span aria-hidden className="size-4 shrink-0 rounded-full border" style={{ background: t.swatch }} />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <BagDesignPicker value={toBagDesign(s.bag_design).id} name={s.bag_name || s.store_name} fold={Boolean(s.fold_bag)} />
        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-sm font-semibold">Bag Count Badge Color</legend>
          <div className="flex flex-wrap gap-1.5">
            {BAG_COLORS.map(([hex, label]) => (
              <label key={hex} className="flex cursor-pointer items-center gap-2 rounded-full border-2 px-2.5 py-1 text-xs has-checked:border-primary has-focus-visible:ring-2">
                <input type="radio" name="bag_color" value={hex} defaultChecked={toBagColor(s.bag_color) === hex} className="sr-only" />
                <span aria-hidden className="size-4 shrink-0 rounded-full border" style={{ background: hex }} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Admin Panel Color</legend>
            <AdminThemePicker />
            <p className="mt-2 text-xs text-muted-foreground">Changes right away, on this device only.</p>
          </fieldset>
        </div>
        </details>
        <details className="rounded-xl border p-4 md:col-span-2">
          <summary className="cursor-pointer font-display text-lg font-bold">Contact &amp; Social media</summary>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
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
        <details className="rounded-xl border p-4 md:col-span-2">
          <summary className="cursor-pointer font-display text-lg font-bold">Size guide</summary>
          <div className="mt-4 flex flex-col gap-2">
          {GUIDE_SIZES.map((size) => {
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
        </details>
        <details className="rounded-xl border p-4 md:col-span-2">
          <summary className="cursor-pointer font-display text-lg font-bold">Policies &amp; Terms</summary>
          <div className="mt-4 flex flex-col gap-3">
          <Area id="return_policy" name="return_policy" label="Return policy" value={s.return_policy} rows={6} />
          <Area id="privacy_policy" name="privacy_policy" label="Privacy policy" value={s.privacy_policy} rows={6} />
          <Area id="terms" name="terms" label="Terms" value={s.terms} rows={6} />
          </div>
        </details>
        <SubmitButton className="justify-self-start">Save settings</SubmitButton>
      </ActionForm>
    </div>
  )
}
