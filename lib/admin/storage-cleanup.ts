import 'server-only'
import { createServiceClient } from '@/lib/supabase/service'

const BUCKETS = ['store-assets', 'product-images']
type Db = ReturnType<typeof createServiceClient>

/** Every image URL the site still uses. Throws on any read error, so nothing is deleted by guesswork. */
async function usedUrls(db: Db) {
  const used = new Set<string>()
  for (const [table, columns] of [
    ['store_settings', 'logo_url, favicon_url'],
    ['products', 'front_image_url, back_image_url'],
    ['lookbook_items', 'image_url'],
  ]) {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from(table).select(columns).range(from, from + 999)
      if (error) throw error
      for (const row of data as unknown as Record<string, string | null>[]) {
        for (const url of Object.values(row)) if (url) used.add(decodeURIComponent(url))
      }
      if (data.length < 1000) break
    }
  }
  return used
}

const fileUrl = (db: Db, bucket: string, path: string) => decodeURIComponent(db.storage.from(bucket).getPublicUrl(path).data.publicUrl)

/** Deletes replaced or removed images from Storage, unless something else still uses them. Never fails the save. */
export async function removeUnused(urls: (string | null | undefined)[]) {
  try {
    const old = urls.filter((u): u is string => Boolean(u)).map(decodeURIComponent)
    if (!old.length) return
    const db = createServiceClient()
    const used = await usedUrls(db)
    for (const bucket of BUCKETS) {
      const base = fileUrl(db, bucket, 'x').slice(0, -1)
      const paths = old.filter((u) => u.startsWith(base) && !used.has(u)).map((u) => u.slice(base.length))
      if (!paths.length) continue
      const { error } = await db.storage.from(bucket).remove(paths)
      if (error) throw error
    }
  } catch (e) {
    console.error('[snapkino] old image cleanup failed:', e)
  }
}

/** Deletes every stored image nothing points to. Files newer than an hour are kept (may be mid-save). */
export async function removeAllUnused() {
  const db = createServiceClient()
  const used = await usedUrls(db)
  const cutoff = Date.now() - 3_600_000
  let count = 0
  for (const bucket of BUCKETS) {
    const unused: string[] = []
    const folders = ['']
    while (folders.length) {
      const folder = folders.pop()!
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await db.storage.from(bucket).list(folder, { limit: 1000, offset })
        if (error) throw error
        for (const item of data) {
          const path = folder ? `${folder}/${item.name}` : item.name
          if (item.id === null) folders.push(path)
          else if (Date.parse(item.created_at ?? '') < cutoff && !used.has(fileUrl(db, bucket, path))) unused.push(path)
        }
        if (data.length < 1000) break
      }
    }
    for (let i = 0; i < unused.length; i += 100) {
      const { data, error } = await db.storage.from(bucket).remove(unused.slice(i, i + 100))
      if (error) throw error
      count += data.length
    }
  }
  return count
}
