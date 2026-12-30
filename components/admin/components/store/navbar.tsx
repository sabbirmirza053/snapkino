'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Menu, ShoppingBag, X } from 'lucide-react'
import { useCart } from '@/components/store/cart-context'

const NAV = [
  { href: '/#overview', label: 'Overview' },
  { href: '/#catalog', label: 'Catalog' },
  { href: '/#pool-rail', label: 'Pool Rail' },
  { href: '/#lookbook', label: 'Lookbook' },
  { href: '/track-order', label: 'Track Order' },
]

export function Navbar({
  storeName,
  logoUrl,
  tickerText,
}: {
  storeName: string
  logoUrl: string | null
  tickerText?: string | null
}) {
  const { count, setOpen } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)

  const line = tickerText || `${storeName} — slide along the rail — tap any piece for front and back — cash on delivery available`
  // Short text is repeated so the moving line never shows a gap; longer lines take longer, keeping one speed.
  const run = `${line} — `.repeat(Math.max(2, Math.ceil(220 / (line.length + 3))))

  return (
    <header className="no-print sticky top-0 z-40 bg-[var(--nav)]">
      <div aria-hidden className="overflow-hidden bg-black py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-white">
        <div className="ticker flex w-max whitespace-nowrap" style={{ animationDuration: `${run.length * 0.14}s` }}>
          {[0, 1].map((i) => (
            <span key={i} className="px-6">{run}</span>
          ))}
        </div>
      </div>
      <nav
        aria-label="Main"
        className="flex items-center justify-between gap-3 px-4 py-2.5"
      >
        <Link href="/" className="flex items-center gap-2" aria-label={`${storeName} home`}>
          {logoUrl ? (
            <img src={logoUrl || "/placeholder.svg"} alt="" className="h-8 w-auto max-w-32 object-contain" />
          ) : (
            <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-[#0d1b2e] font-display text-sm font-bold text-white">
              {storeName.slice(0, 1)}
            </span>
          )}
          <span className="font-display text-lg font-black uppercase">{storeName}</span>
        </Link>

        <ul className="hidden items-center gap-1 rounded-full bg-white/30 p-1 lg:flex">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="rounded-full px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-black hover:text-white"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          <button
            type="button"
            data-bag-target
            onClick={() => setOpen(true)}
            className="relative flex items-center gap-2 rounded-full bg-black px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <ShoppingBag className="size-4" aria-hidden />
            <span>Bag</span>
            <span className="sr-only">, {count} items</span>
            {count > 0 && (
              <span key={count} aria-hidden className="bag-pulse grid h-5 min-w-5 place-items-center rounded-full border border-white/50 bg-[var(--bag)] px-1 text-xs text-[var(--bag-ink)]">
                {count}
              </span>
            )}
          </button>
          <button
            type="button"
            className="rounded-full p-2 lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div id="mobile-nav" className="glass mx-auto mt-2 flex max-w-6xl flex-col gap-1 rounded-2xl border border-border/70 p-3 lg:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-secondary"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  )
}
