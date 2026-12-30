import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

export type Usage = { database: number | null; files: number | null }

const PAGE = 1000

/** Total size of every file in every bucket, read through the Storage API. */
async function filesSize() {
  const storage = createServiceClient().storage
  const { data: buckets, error } = await storage.listBuckets()
  if (error) throw error
  let total = 0
  for (const bucket of buckets) {
    const folders = ['']
    while (folders.length) {
      const folder = folders.pop()!
      for (let offset = 0; ; offset += PAGE) {
        const { data, error } = await storage.from(bucket.id).list(folder, { limit: PAGE, offset })
        if (error) throw error
        for (const item of data) {
          // Folders come back without an id.
          if (item.id === null) folders.push(folder ? `${folder}/${item.name}` : item.name)
          else total += Number(item.metadata?.size ?? 0)
        }
        if (data.length < PAGE) break
      }
    }
  }
  return total
}

/** Database size from Supabase's Metrics API, so no SQL function is needed. */
async function databaseSize() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured')
  const res = await fetch(new URL('/customer/v1/privileged/metrics', process.env.NEXT_PUBLIC_SUPABASE_URL), {
    headers: { Authorization: `Basic ${Buffer.from(`service_role:${key}`).toString('base64')}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`Metrics API returned ${res.status}`)
  const text = await res.text()
  for (const [name, unit] of [['pg_database_size_bytes', 1], ['pg_database_size_mb', 1024 * 1024]] as const) {
    const values = [...text.matchAll(new RegExp(`^${name}(?:\\{[^}]*\\})?\\s+(\\S+)`, 'gm'))].map((m) => Number(m[1]))
    if (values.length) return values.reduce((sum, v) => sum + v, 0) * unit
  }
  throw new Error('Database size not found in metrics')
}

/** Uses the storage_usage SQL function when it exists, otherwise works it out without SQL. */
export async function getStorageUsage(): Promise<Usage> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('storage_usage')
  if (!error && data) {
    const d = data as Record<string, number>
    return { database: Number(d.database ?? 0), files: Number(d.files ?? 0) }
  }
  const [database, files] = await Promise.all(
    [databaseSize(), filesSize()].map((p) => p.catch((e) => (console.error('storage usage:', e), null))),
  )
  return { database, files }
}
