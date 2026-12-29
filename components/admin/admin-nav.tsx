'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, Camera, History, UserCog, Users, CreditCard, ExternalLink, LogOut, Package, Settings, ShoppingBag } from 'lucide-react'
import { signOutAction } from '@/lib/admin/actions'
import { cn } from '@/lib/utils'

const LINKS = [
  { href: '/admin', label: 'Orders', icon: ShoppingBag, roles: ['admin', 'manager', 'packer'] },
  { href: '/admin/products', label: 'Products & Rail', icon: Package, roles: ['admin', 'manager'] },
  { href: '/admin/lookbook', label: 'Lookbook', icon: Camera, roles: ['admin', 'manager'] },
  { href: '/admin/customers', label: 'Customers', icon: Users, roles: ['admin', 'manager'] },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3, roles: ['admin', 'manager'] },
  { href: '/admin/payments', label: 'Payments & Shipping', icon: CreditCard, roles: ['admin'] },
  { href: '/admin/settings', label: 'Store Settings', icon: Settings, roles: ['admin'] },
  { href: '/admin/staff', label: 'Staff', icon: UserCog, roles: ['admin'] },
  { href: '/admin/activity', label: 'Activity log', icon: History, roles: ['admin'] },
]

export function AdminNav({ email, role }: { email: string | null; role: string }) {
  const pathname = usePathname()
  return (
    <aside className="no-print flex flex-col gap-4 border-b bg-card p-4 md:sticky md:top-0 md:h-dvh md:w-60 md:border-r md:border-b-0">
      <div className="flex items-center justify-between md:flex-col md:items-start md:gap-1">
        <p className="font-display text-lg font-bold">SnapKino Admin</p>
        <p className="truncate text-xs text-muted-foreground">{email}</p>
      </div>
      <nav aria-label="Admin" className="flex gap-1 overflow-x-auto md:flex-col">
        {LINKS.filter((l) => l.roles.includes(role)).map(({ href, label, icon: Icon }) => {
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
