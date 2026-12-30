import { FileCleanup } from '@/components/admin/file-cleanup'
import { AutoRefresh } from '@/components/admin/auto-refresh'
import { OrderCleanup } from '@/components/admin/order-cleanup'
import { getStorageUsage } from '@/lib/admin/storage-usage-data'

const MB = 1024 * 1024
// Free plan limits. Change these if you upgrade.
const LIMITS = [
  ['Database', 'database', 500 * MB],
  ['Images & files', 'files', 1024 * MB],
] as const

export async function StorageUsage() {
  const data = await getStorageUsage()
  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="mb-3 font-display text-lg font-bold">Storage usage</h2>
      <AutoRefresh seconds={60} />
      <div className="grid items-start gap-4 md:grid-cols-2">
        {LIMITS.map(([label, key, limit]) => {
          const used = data[key]
          const percent = used === null ? 0 : Math.min(100, (used / limit) * 100)
          return (
            <div key={key} className="flex flex-col gap-1 rounded-xl border p-3 text-sm">
              <p className="font-semibold">{label}</p>
              {used === null ? (
                <p className="text-muted-foreground">Could not load right now. Check it on the Supabase Usage page.</p>
              ) : (
                <>
                  <div role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full bg-secondary">
                    <div className={percent > 80 ? 'h-full bg-destructive' : 'h-full bg-primary'} style={{ width: `${percent}%` }} />
                  </div>
                  <p>Used {(used / MB).toFixed(1)} MB of {limit / MB} MB ({percent.toFixed(0)}%)</p>
                  <p className="text-muted-foreground">Free: {Math.max(0, (limit - used) / MB).toFixed(1)} MB</p>
                </>
              )}
            </div>
          )
        })}
      </div>
      <details className="mt-4 rounded-xl border p-4">
        <summary className="cursor-pointer font-display text-lg font-bold text-destructive">Delete data</summary>
        <div className="mt-2 grid items-start gap-4 text-sm md:grid-cols-2">
          <div><OrderCleanup /></div>
          <div><FileCleanup /></div>
        </div>
      </details>
    </section>
  )
}
