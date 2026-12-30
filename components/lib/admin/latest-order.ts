'use server'

import { getAdminStatus } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export async function getLatestOrder() {
  if ((await getAdminStatus()).status !== 'admin') return null
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('orders')
    .select('id, order_number, phone, total')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) return null
  return { order: data }
}
