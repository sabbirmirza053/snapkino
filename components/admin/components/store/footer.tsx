import Link from 'next/link'
import type { StoreSettings } from '@/lib/types'

export function Footer({ settings }: { settings: StoreSettings }) {
  const socials = [
    { label: 'Facebook', href: settings.facebook_url },
    { label: 'Instagram', href: settings.instagram_url },
    { label: 'TikTok', href: settings.tiktok_url },
  ].filter((s) => s.href)

  return (
    <footer className="no-print mt-20 border-t bg-card/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-4">
        <div className="flex flex-col gap-2 md:col-span-2">
          <p className="font-display text-xl font-bold">{settings.store_name}</p>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            {settings.tagline}. Delivered across all 64 districts. Pay with bKash, Nagad, or cash on delivery.
          </p>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">Help</p>
          <Link href="/track-order" className="text-muted-foreground hover:text-foreground">Track Order</Link>
          <Link href="/policies/returns" className="text-muted-foreground hover:text-foreground">Return &amp; Refund</Link>
          <Link href="/policies/privacy" className="text-muted-foreground hover:text-foreground">Privacy Policy</Link>
          <Link href="/policies/terms" className="text-muted-foreground hover:text-foreground">Terms</Link>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">Contact</p>
          {settings.support_phone && (
            <a href={`tel:${settings.support_phone}`} className="text-muted-foreground hover:text-foreground">{settings.support_phone}</a>
          )}
          {settings.support_email && (
            <a href={`mailto:${settings.support_email}`} className="text-muted-foreground hover:text-foreground">{settings.support_email}</a>
          )}
          {socials.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground">
              {s.label}
            </a>
          ))}
        </div>
      </div>
      <p className="border-t py-4 text-center text-xs text-muted-foreground">
        {'© '}
        {new Date().getFullYear()} {settings.store_name}. Prices in BDT (৳).
      </p>
    </footer>
  )
}
