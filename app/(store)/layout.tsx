import { CartProvider } from '@/components/store/cart-context'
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
        <div className="backdrop-pool flex min-h-dvh flex-col">
          <Navbar storeName={settings.store_name} logoUrl={settings.logo_url} defaultTheme={settings.default_theme} />
          <main className="flex-1">{children}</main>
          <Footer settings={settings} />
        </div>
        <BagDrawer freeThreshold={settings.free_delivery_threshold} />
      </QuickViewProvider>
    </CartProvider>
  )
}
