import { Backdrop } from '@/components/store/backdrop'
import { CartProvider } from '@/components/store/cart-context'
import { BagDrop } from '@/components/store/bag-drop'
import { bagTones } from '@/lib/bag'
import { toBagDesign } from '@/lib/bag-designs'
import { BagDrawer } from '@/components/store/bag-drawer'
import { Footer } from '@/components/store/footer'
import { Navbar } from '@/components/store/navbar'
import { QuickViewProvider } from '@/components/store/quick-view-context'
import { getStoreSettings } from '@/lib/data'

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const settings = await getStoreSettings()
  return (
    <CartProvider>
      <QuickViewProvider sizeGuide={settings.size_guide}>
        <div className="store-bg relative isolate flex min-h-dvh flex-col" style={bagTones(settings.bag_color)}>
          <Backdrop />
          <Navbar tickerText={settings.ticker_text} storeName={settings.store_name} logoUrl={settings.logo_url} />
          <main className="flex-1">{children}</main>
          <Footer settings={settings} />
        </div>
        <BagDrop design={toBagDesign(settings.bag_design).id} name={settings.bag_name || settings.store_name} fold={Boolean(settings.fold_bag)} />
        <BagDrawer freeThreshold={settings.free_delivery_threshold} />
      </QuickViewProvider>
    </CartProvider>
  )
}
