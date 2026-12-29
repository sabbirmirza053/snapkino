import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Geist } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import { getStoreSettings } from '@/lib/data'
import { THEMES } from '@/lib/themes'
import './globals.css'

const heading = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-heading', display: 'swap' })
const body = Geist({ subsets: ['latin'], variable: '--font-body', display: 'swap' })

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getStoreSettings()
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  return {
    metadataBase: siteUrl ? new URL(siteUrl) : undefined,
    title: { default: `${settings.store_name} — Clothing in Bangladesh`, template: `%s · ${settings.store_name}` },
    description: `${settings.store_name}: ${settings.tagline}. Linen shirts, panjabi, and tees delivered across Bangladesh. Pay with bKash, Nagad, or Cash on Delivery.`,
    icons: settings.favicon_url ? { icon: settings.favicon_url } : { icon: '/icon.svg' },
    openGraph: { siteName: settings.store_name, type: 'website', locale: 'en_BD' },
  }
}

export async function generateViewport(): Promise<Viewport> {
  const { default_theme } = await getStoreSettings()
  return {
    themeColor: THEMES.find((t) => t.code === default_theme)?.themeColor,
    width: 'device-width',
    initialScale: 1,
  }
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const settings = await getStoreSettings()
  return (
    <html
      lang="en"
      data-theme={settings.default_theme}
      className={`${heading.variable} ${body.variable} bg-background`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh antialiased">
        {children}
        <Toaster position="top-center" />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
