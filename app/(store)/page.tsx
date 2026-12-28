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
      <section id="overview" className="mx-auto flex max-w-6xl scroll-mt-24 flex-col gap-10 px-4 pt-10 md:pt-16">
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="rounded-full border bg-card/80 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
            Made for Bangladeshi summers
          </p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-balance md:text-6xl">
            Pick it off the rail.
          </h1>
          <p className="max-w-xl leading-relaxed text-pretty text-muted-foreground">
            {settings.tagline}. Tap any garment to see front and back, check your size, and bag it.
            {settings.free_delivery_threshold > 0 && ` Free delivery over ${formatBDT(settings.free_delivery_threshold)}.`}
          </p>
        </div>
        <div id="pool-rail" className="scroll-mt-24">
          <h2 className="sr-only">Pool Rail</h2>
          <GarmentRail products={railProducts.length ? railProducts : products.slice(0, 6)} />
        </div>
      </section>

      <section id="catalog" className="mx-auto mt-20 flex max-w-6xl scroll-mt-24 flex-col gap-6 px-4">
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
