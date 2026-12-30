'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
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

// Admin colors are separate from the store theme and remembered on this device.
const ADMIN_CSS = `
@media screen {
:root:has([data-admin-theme='light']) { --background: #f4f5f7; --foreground: #1f2933; --card: #ffffff; --card-foreground: #1f2933; --popover: #ffffff; --popover-foreground: #1f2933; --primary: #2f5d8a; --primary-foreground: #ffffff; --secondary: #eceef1; --secondary-foreground: #1f2933; --muted: #eceef1; --muted-foreground: #566170; --accent: #eceef1; --accent-foreground: #1f2933; --border: #d9dde3; --input: #d9dde3; --ring: #2f5d8a; --tile: #eceef1; }
:root:has([data-admin-theme='warm']) { --background: #f5f1ea; --foreground: #2e2a24; --card: #fdfbf7; --card-foreground: #2e2a24; --popover: #fdfbf7; --popover-foreground: #2e2a24; --primary: #4f6b4a; --primary-foreground: #ffffff; --secondary: #ede7dc; --secondary-foreground: #2e2a24; --muted: #ede7dc; --muted-foreground: #655e53; --accent: #ede7dc; --accent-foreground: #2e2a24; --border: #ddd4c5; --input: #ddd4c5; --ring: #4f6b4a; --tile: #ede7dc; }
:root:has([data-admin-theme='dark']) { --background: #171a1f; --foreground: #e3e6ea; --card: #20242b; --card-foreground: #e3e6ea; --popover: #20242b; --popover-foreground: #e3e6ea; --primary: #8ab4d8; --primary-foreground: #10202e; --secondary: #2a2f37; --secondary-foreground: #e3e6ea; --muted: #2a2f37; --muted-foreground: #a0a8b3; --accent: #2a2f37; --accent-foreground: #e3e6ea; --border: #363c46; --input: #363c46; --ring: #8ab4d8; --tile: #2a2f37; }
:root:has([data-admin-theme='sage']) { --background: #eef3ee; --foreground: #1f2d24; --card: #fafcf9; --card-foreground: #1f2d24; --popover: #fafcf9; --popover-foreground: #1f2d24; --primary: #356247; --primary-foreground: #ffffff; --secondary: #e3ebe3; --secondary-foreground: #1f2d24; --muted: #e3ebe3; --muted-foreground: #526056; --accent: #e3ebe3; --accent-foreground: #1f2d24; --border: #d0dbd0; --input: #d0dbd0; --ring: #356247; --tile: #e3ebe3; }
:root:has([data-admin-theme='ocean']) { --background: #eef4f9; --foreground: #1b2a38; --card: #fafcfe; --card-foreground: #1b2a38; --popover: #fafcfe; --popover-foreground: #1b2a38; --primary: #1f5f8b; --primary-foreground: #ffffff; --secondary: #e1ebf3; --secondary-foreground: #1b2a38; --muted: #e1ebf3; --muted-foreground: #4e5f70; --accent: #e1ebf3; --accent-foreground: #1b2a38; --border: #ccdae7; --input: #ccdae7; --ring: #1f5f8b; --tile: #e1ebf3; }
:root:has([data-admin-theme='lavender']) { --background: #f3f0f8; --foreground: #2a2438; --card: #fcfbfe; --card-foreground: #2a2438; --popover: #fcfbfe; --popover-foreground: #2a2438; --primary: #5b4a8a; --primary-foreground: #ffffff; --secondary: #ebe6f4; --secondary-foreground: #2a2438; --muted: #ebe6f4; --muted-foreground: #5c5570; --accent: #ebe6f4; --accent-foreground: #2a2438; --border: #dbd4e8; --input: #dbd4e8; --ring: #5b4a8a; --tile: #ebe6f4; }
:root:has([data-admin-theme='rose']) { --background: #f8f0f1; --foreground: #382427; --card: #fefbfb; --card-foreground: #382427; --popover: #fefbfb; --popover-foreground: #382427; --primary: #93445a; --primary-foreground: #ffffff; --secondary: #f2e5e7; --secondary-foreground: #382427; --muted: #f2e5e7; --muted-foreground: #705559; --accent: #f2e5e7; --accent-foreground: #382427; --border: #e6d3d6; --input: #e6d3d6; --ring: #93445a; --tile: #f2e5e7; }
:root:has([data-admin-theme='sand']) { --background: #f3eee4; --foreground: #302a20; --card: #fbf8f2; --card-foreground: #302a20; --popover: #fbf8f2; --popover-foreground: #302a20; --primary: #765a2e; --primary-foreground: #ffffff; --secondary: #eae2d2; --secondary-foreground: #302a20; --muted: #eae2d2; --muted-foreground: #645b4c; --accent: #eae2d2; --accent-foreground: #302a20; --border: #dbd0ba; --input: #dbd0ba; --ring: #765a2e; --tile: #eae2d2; }
:root:has([data-admin-theme='slate']) { --background: #1f242c; --foreground: #e4e7ec; --card: #282e38; --card-foreground: #e4e7ec; --popover: #282e38; --popover-foreground: #e4e7ec; --primary: #9bb8d8; --primary-foreground: #132131; --secondary: #323945; --secondary-foreground: #e4e7ec; --muted: #323945; --muted-foreground: #abb3bf; --accent: #323945; --accent-foreground: #e4e7ec; --border: #404857; --input: #404857; --ring: #9bb8d8; --tile: #323945; }
:root:has([data-admin-theme='navy']) { --background: #101a2b; --foreground: #e2e8f2; --card: #172338; --card-foreground: #e2e8f2; --popover: #172338; --popover-foreground: #e2e8f2; --primary: #8fc7c0; --primary-foreground: #0d2522; --secondary: #1f2e48; --secondary-foreground: #e2e8f2; --muted: #1f2e48; --muted-foreground: #a3b0c6; --accent: #1f2e48; --accent-foreground: #e2e8f2; --border: #2c3e5c; --input: #2c3e5c; --ring: #8fc7c0; --tile: #1f2e48; }
:root:has([data-admin-theme]) { color-scheme: light; }
:root:has([data-admin-theme='dark']), :root:has([data-admin-theme='slate']), :root:has([data-admin-theme='navy']) { color-scheme: dark; }
}
@media print {
:root:has([data-admin-theme]) { --background: #fff; --foreground: #000; --card: #fff; --card-foreground: #000; --popover: #fff; --popover-foreground: #000; --primary: #000; --primary-foreground: #fff; --secondary: #eee; --secondary-foreground: #000; --muted: #eee; --muted-foreground: #444; --accent: #eee; --accent-foreground: #000; --border: #ccc; --input: #ccc; --ring: #000; --tile: #eee; }
}
`

const ADMIN_THEMES = [
  ['light', 'Light', '#2f5d8a'],
  ['warm', 'Warm', '#4f6b4a'],
  ['sage', 'Sage', '#356247'],
  ['ocean', 'Ocean', '#1f5f8b'],
  ['lavender', 'Lavender', '#5b4a8a'],
  ['rose', 'Rose', '#93445a'],
  ['sand', 'Sand', '#765a2e'],
  ['dark', 'Dark', '#20242b'],
  ['slate', 'Slate', '#282e38'],
  ['navy', 'Navy', '#172338'],
]

const KEY = 'snapkino-admin-theme'

function useAdminTheme() {
  const [theme, setTheme] = useState('light')
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY)
      if (ADMIN_THEMES.some(([code]) => code === saved)) setTheme(saved!)
    } catch {}
    const onChange = (e: Event) => setTheme((e as CustomEvent<string>).detail)
    window.addEventListener(KEY, onChange)
    return () => window.removeEventListener(KEY, onChange)
  }, [])
  return theme
}

// Stays in the sidebar so the chosen color applies on every admin page.
function AdminTheme() {
  return (
    <span data-admin-theme={useAdminTheme()} hidden>
      <style>{ADMIN_CSS}</style>
    </span>
  )
}

export function AdminThemePicker() {
  const theme = useAdminTheme()
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {ADMIN_THEMES.map(([code, label, color]) => (
        <button
          key={code}
          type="button"
          aria-pressed={theme === code}
          className={cn('flex items-center gap-2 rounded-lg border-2 px-2 py-1 text-xs', theme === code && 'border-primary')}
          onClick={() => {
            try {
              window.localStorage.setItem(KEY, code)
            } catch {}
            window.dispatchEvent(new CustomEvent(KEY, { detail: code }))
          }}
        >
          <span aria-hidden className="size-4 shrink-0 rounded-full border" style={{ background: color }} />
          {label}
        </button>
      ))}
    </div>
  )
}

export function AdminNav({ email, role }: { email: string | null; role: string }) {
  const pathname = usePathname()
  return (
    <aside className="no-print flex flex-col gap-4 border-b bg-card p-4 md:sticky md:top-0 md:h-dvh md:w-60 md:border-r md:border-b-0">
      <div className="flex items-center justify-between md:flex-col md:items-start md:gap-1">
        <p className="font-display text-lg font-bold">SnapKino Admin</p>
        <p className="truncate text-xs text-muted-foreground">{email}</p>
      </div>
      <AdminTheme />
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
