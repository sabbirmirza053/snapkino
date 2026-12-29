import { PageHeader, card } from '@/components/admin/ui'
import { requirePage } from '@/lib/auth'
import { formatDate } from '@/lib/format'

export default async function ActivityPage() {
  const { supabase } = await requirePage()
  const { data, error } = await supabase.from('activity_log').select('*').order('id', { ascending: false }).limit(200)
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Activity log" hint="Last 200 changes made by signed-in staff." />
      {error && <p className="text-sm text-destructive">Could not load: {error.message}</p>}
      <ul className="flex flex-col gap-2">
        {(data ?? []).map((l) => (
          <li key={l.id} className={`${card} text-sm`}>
            <p><strong>{l.actor_email}</strong> · {l.action} {l.entity} {l.ref}</p>
            <p className="text-xs text-muted-foreground">{formatDate(l.at)}{l.details && ` · ${l.details}`}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
