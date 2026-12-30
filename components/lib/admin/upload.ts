import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

const BUCKETS = {
  'store-assets': {
    maxBytes: 2 * 1024 * 1024,
    types: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon'],
  },
  'product-images': {
    maxBytes: 5 * 1024 * 1024,
    types: ['image/png', 'image/jpeg', 'image/webp', 'image/avif'],
  },
} as const

export type Bucket = keyof typeof BUCKETS

export class UploadError extends Error {}

/**
 * Uploads with the admin's session client, so Storage RLS (is_admin()) is enforced a second time.
 * Returns null when no file was provided.
 */
export async function uploadImage(supabase: SupabaseClient, bucket: Bucket, file: FormDataEntryValue | null, prefix: string) {
  if (!(file instanceof File) || file.size === 0) return null
  const rules = BUCKETS[bucket]
  if (!(rules.types as readonly string[]).includes(file.type)) {
    throw new UploadError(`"${file.name}" is ${file.type || 'an unknown type'}. Allowed: ${rules.types.map((t) => t.split('/')[1]).join(', ')}.`)
  }
  if (file.size > rules.maxBytes) {
    throw new UploadError(`"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB. Max size is ${rules.maxBytes / 1024 / 1024} MB. Compress it and try again.`)
  }
  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)
  const path = `${prefix}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false, cacheControl: '31536000' })
  if (error) {
    const msg = error.message.toLowerCase()
    if (msg.includes('row-level security') || msg.includes('unauthorized') || msg.includes('403')) {
      throw new UploadError('Storage rejected the upload: your account is not an admin in the profiles table. Sign out and back in after your role is updated.')
    }
    if (msg.includes('bucket not found')) {
      throw new UploadError(`Storage bucket "${bucket}" is missing. Run supabase/schema.sql to create it.`)
    }
    throw new UploadError(`Upload failed: ${error.message}`)
  }
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}
