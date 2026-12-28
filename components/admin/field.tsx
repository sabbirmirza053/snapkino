'use client'
import { adminInput } from './action-form'

export function Field({ label, name, value, type = 'text', area, wide }: { label: string; name: string; value?: string | number | null; type?: string; area?: boolean; wide?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 text-xs font-semibold text-muted-foreground ${wide || area ? 'sm:col-span-2' : ''}`}>
      {label}
      {area ? (
        <textarea name={name} rows={4} defaultValue={value ?? ''} className={`${adminInput} text-foreground`} />
      ) : (
        <input name={name} type={type} step={type === 'number' ? 'any' : undefined} accept={type === 'file' ? 'image/*' : undefined}
          defaultValue={type === 'file' ? undefined : (value ?? '')} className={`${adminInput} text-foreground`} />
      )}
    </label>
  )
}
