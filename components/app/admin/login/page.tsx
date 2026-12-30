import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/admin/login-form'
import { getAdminStatus } from '@/lib/auth'

export const metadata: Metadata = { title: 'Staff sign in', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default async function AdminLoginPage() {
  const status = await getAdminStatus()
  if (status.status === 'admin') redirect('/admin')
  return (
    <main className="backdrop-pool flex min-h-dvh items-center justify-center px-4">
      <div className="glass flex w-full max-w-sm flex-col gap-6 rounded-3xl border p-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold">Staff sign in</h1>
          <p className="text-sm text-muted-foreground">Access is restricted to SnapKino administrators. Accounts are created by the store owner.</p>
        </div>
        <LoginForm />
      </div>
    </main>
  )
}
