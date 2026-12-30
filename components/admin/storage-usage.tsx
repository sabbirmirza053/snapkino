import { createClient } from '@/lib/supabase/server'

const MB = 1024 * 1024
// Free plan limits. Change these if you upgrade.
const LIMITS = [
  ['Database', 'database', 500 * MB],
  ['Images & files', 'files', 1024 * MB],
] as const

export async function StorageUsage() {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('storage_usage')
  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="mb-3 font-display text-lg font-bold">Storage usage</h2>
      {error || !data ? (
        <p className="text-sm text-muted-foreground">Not set up yet. Run supabase/storage-usage.sql in the Supabase SQL Editor.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {LIMITS.map(([label, key, limit]) => {
            const used = Number((data as Record<string, number>)[key] ?? 0)
            const percent = Math.min(100, (used / limit) * 100)
            return (
              <div key={key} className="flex flex-col gap-1 text-sm">
                <p className="font-semibold">{label}</p>
                <div role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full bg-secondary">
                  <div className={percent > 80 ? 'h-full bg-destructive' : 'h-full bg-primary'} style={{ width: `${percent}%` }} />
                </div>
                <p>
                  Used {(used / MB).toFixed(1)} MB of {limit / MB} MB ({percent.toFixed(0)}%)
                </p>
                <p className="text-muted-foreground">Free: {Math.max(0, (limit - used) / MB).toFixed(1)} MB</p>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
