import 'server-only'
import { createClient } from '@/lib/supabase/server'

export type AdminCheck =
  | { status: 'anonymous' }
  | { status: 'forbidden'; email: string | null }
  | { status: 'admin'; email: string | null; userId: string }

/** Verifies the session with Supabase Auth and the role via the is_admin() SECURITY DEFINER helper. */
export async function getAdminStatus(): Promise<AdminCheck> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { status: 'anonymous' }

  const { data: isAdmin, error } = await supabase.rpc('is_admin')
  if (error || isAdmin !== true) return { status: 'forbidden', email: user.email ?? null }
  return { status: 'admin', email: user.email ?? null, userId: user.id }
}

export class AdminAuthError extends Error {}

/** Use at the top of every admin Server Action / Route Handler. Returns a session-bound client. */
export async function requireAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new AdminAuthError('Not signed in')
  const { data: isAdmin, error } = await supabase.rpc('is_admin')
  if (error || isAdmin !== true) throw new AdminAuthError('Admin access required')
  return { supabase, user }
}
