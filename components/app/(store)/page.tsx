import { CollectionGrid } from '@/components/store/collection-grid'
import { GarmentRail } from '@/components/store/garment-rail'
import { Lookbook } from '@/components/store/lookbook'
import { getActiveProducts, getLookbook, getStoreSettings } from '@/lib/data'
import { formatBDT } from '@/lib/format'

export const revalidate = 60

export default async function HomePage() {
  const [settings, products, lookbook] = await Promise.all([getStoreSettings(), getActiveProducts(), getLookbook()])
  const railProducts = products.filter((p) => p.show_on_rail).sort((a, b) => a.rail_order - b.rail_order)

  return (
    <>
      <section id="overview">
        <h1 className="sr-only">{settings.store_name}: {settings.tagline}</h1>
        <div id="pool-rail" className="scroll-mt-28">
          <GarmentRail products={railProducts.length ? railProducts : products} logoUrl={settings.logo_url} autoplay={Boolean(settings.rail_autoplay)} variant={settings.rail_style} />
        </div>
      </section>

      <section id="catalog" className="mx-auto mt-20 flex max-w-6xl scroll-mt-24 flex-col gap-6 px-4">
        <div className="section-head flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <p className="w-fit rounded-full bg-black px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-white">Full catalog</p>
            <h2 className="font-display text-2xl font-black md:text-4xl">The Pool Rail Collection</h2>
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">Breathable cuts in linen and combed cotton.</p>
        </div>
        <CollectionGrid products={products} />
      </section>

      <section id="lookbook" className="mx-auto mt-20 flex max-w-6xl scroll-mt-24 flex-col gap-6 px-4">
        <div className="section-head flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <p className="w-fit rounded-full bg-black px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-white">Editorial study</p>
            <h2 className="font-display text-2xl font-black md:text-4xl">Garments in Motion &amp; Light</h2>
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">Editorial notes from the SnapKino lookbook.</p>
        </div>
        <Lookbook items={lookbook} />
      </section>
    </>
  )
}
