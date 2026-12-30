import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ShieldAlert } from 'lucide-react'
import { AdminNav } from '@/components/admin/admin-nav'
import { OrderAlert } from '@/components/admin/order-alert'
import { getAdminStatus } from '@/lib/auth'
import { signOutAction } from '@/lib/admin/actions'

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const status = await getAdminStatus()
  if (status.status === 'anonymous') redirect('/admin/login')

  if (status.status === 'forbidden') {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-secondary px-4">
        <div className="flex max-w-md flex-col items-center gap-4 rounded-3xl border bg-card p-8 text-center">
          <ShieldAlert className="size-10 text-destructive" aria-hidden />
          <h1 className="font-display text-2xl font-bold">403 · Access denied</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            You are signed in as <strong className="text-foreground">{status.email}</strong>, but this account does not have the admin role.
            If an owner just promoted you, sign out and sign in again to refresh your session.
          </p>
          <form action={signOutAction}>
            <button type="submit" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
              Sign out &amp; re-login
            </button>
          </form>
        </div>
      </main>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-secondary/60 md:flex-row">
      <AdminNav email={status.email} role={status.role} />
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
      <OrderAlert />
    </div>
  )
}
