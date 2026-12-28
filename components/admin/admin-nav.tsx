'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Camera, CreditCard, ExternalLink, LogOut, Package, Settings, ShoppingBag } from 'lucide-react'
import { signOutAction } from '@/lib/admin/actions'
import { cn } from '@/lib/utils'

const LINKS = [
  { href: '/admin', label: 'Orders', icon: ShoppingBag },
  { href: '/admin/products', label: 'Products & Rail', icon: Package },
  { href: '/admin/lookbook', label: 'Lookbook', icon: Camera },
  { href: '/admin/payments', label: 'Payments & Shipping', icon: CreditCard },
  { href: '/admin/settings', label: 'Store Settings', icon: Settings },
]

export function AdminNav({ email }: { email: string | null }) {
  const pathname = usePathname()
  return (
    <aside className="flex flex-col gap-4 border-b bg-card p-4 md:sticky md:top-0 md:h-dvh md:w-60 md:border-r md:border-b-0">
      <div className="flex items-center justify-between md:flex-col md:items-start md:gap-1">
        <p className="font-display text-lg font-bold">SnapKino Admin</p>
        <p className="truncate text-xs text-muted-foreground">{email}</p>
      </div>
      <nav aria-label="Admin" className="flex gap-1 overflow-x-auto md:flex-col">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary',
              )}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </Link>
          )
        })}
      </nav>
      <div className="mt-auto hidden flex-col gap-1 md:flex">
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-secondary">
          <ExternalLink className="size-4" aria-hidden /> View store
        </a>
        <form action={signOutAction}>
          <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-destructive/10">
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </form>
      </div>
    </aside>
  )
}
