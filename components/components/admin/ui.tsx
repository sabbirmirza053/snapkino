import { FieldLabel, adminInput } from '@/components/admin/action-form'

export const card = 'rounded-2xl border bg-card p-4'

export function PageHeader({ title, hint }: { title: string; hint: string }) {
  return (
    <header className="flex flex-col gap-1">
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </header>
  )
}

export function Field({
  id,
  name,
  label,
  value,
  type = 'text',
  required,
}: {
  id: string
  name: string
  label: string
  value?: string | number | null
  type?: string
  required?: boolean
}) {
  return (
    <FieldLabel label={label} htmlFor={id}>
      <input id={id} name={name} type={type} required={required} step={type === 'number' ? 'any' : undefined} defaultValue={value ?? ''} className={adminInput} />
    </FieldLabel>
  )
}

export function Area({ id, name, label, value, rows = 3 }: { id: string; name: string; label: string; value?: string; rows?: number }) {
  return (
    <FieldLabel label={label} htmlFor={id}>
      <textarea id={id} name={name} rows={rows} defaultValue={value ?? ''} className={adminInput} />
    </FieldLabel>
  )
}
