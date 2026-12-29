import 'server-only'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export type Role = 'admin' | 'manager' | 'packer'

export type AdminCheck =
  | { status: 'anonymous' }
  | { status: 'forbidden'; email: string | null }
  | { status: 'admin'; role: Role; email: string | null; userId: string }

/** Falls back to is_admin() so the owner is not locked out before upgrade.sql has been run. */
async function readRole(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Role | null> {
  const { data, error } = await supabase.rpc('staff_role')
  if (!error) return (data as Role | null) ?? null
  const { data: isAdmin } = await supabase.rpc('is_admin')
  return isAdmin === true ? 'admin' : null
}

export async function getAdminStatus(): Promise<AdminCheck> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { status: 'anonymous' }
  const role = await readRole(supabase)
  if (!role) return { status: 'forbidden', email: user.email ?? null }
  return { status: 'admin', role, email: user.email ?? null, userId: user.id }
}

export class AdminAuthError extends Error {}

/** Use at the top of every admin Server Action / Route Handler. Owner-only unless roles are given. */
export async function requireAdmin(roles: Role[] = ['admin']) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new AdminAuthError('Not signed in')
  const role = await readRole(supabase)
  if (!role || !roles.includes(role)) throw new AdminAuthError('You do not have permission for this')
  return { supabase, user, role }
}

/** For pages: sends staff without permission back to Orders. */
export async function requirePage(roles: Role[] = ['admin']) {
  try {
    return await requireAdmin(roles)
  } catch (e) {
    if (e instanceof AdminAuthError) redirect('/admin')
    throw e
  }
}
