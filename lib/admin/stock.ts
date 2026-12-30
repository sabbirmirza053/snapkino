'use server'

import { readStock } from '@/lib/admin/stock-data'
import { requireAdmin } from '@/lib/auth'

export async function getLiveStock() {
  try {
    const { supabase } = await requireAdmin(['admin', 'manager'])
    return await readStock(supabase)
  } catch {
    return null
  }
}
