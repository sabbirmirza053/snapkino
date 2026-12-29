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
      <section id="overview" className="flex scroll-mt-24 flex-col gap-4 pt-6">
        <div className="mx-auto w-full max-w-6xl px-4">
          <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-5xl">Pick it off the rail.</h1>
          <p className="text-muted-foreground">{settings.tagline}. Tap a garment to see it up close.</p>
        </div>
        <div id="pool-rail" className="scroll-mt-20">
          <h2 className="sr-only">Pool Rail</h2>
          <GarmentRail products={railProducts.length ? railProducts : products.slice(0, 6)} storeName={settings.store_name} logoUrl={settings.logo_url} />
        </div>
      </section>

      <section id="catalog" className="mx-auto mt-12 flex max-w-6xl scroll-mt-24 flex-col gap-6 px-4">
        <p className="glass rounded-full border px-4 py-2 text-center text-sm font-medium">
          {settings.free_delivery_threshold > 0 ? `Free delivery over ${formatBDT(settings.free_delivery_threshold)}. ` : ''}Delivery inside and outside Dhaka.
        </p>
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-3xl font-bold tracking-tight md:text-4xl">The Pool Rail Collection</h2>
          <p className="text-muted-foreground">Breathable cuts in linen and combed cotton.</p>
        </div>
        <CollectionGrid products={products} />
      </section>

      <section id="lookbook" className="mx-auto mt-20 flex max-w-6xl scroll-mt-24 flex-col gap-6 px-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Garments in Motion &amp; Light</h2>
          <p className="text-muted-foreground">Editorial notes from the SnapKino lookbook.</p>
        </div>
        <Lookbook items={lookbook} />
      </section>
    </>
  )
}
