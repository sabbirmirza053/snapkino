'use client'

import { useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import type { ActionResult } from '@/lib/admin/actions'
import { cn } from '@/lib/utils'

export const adminInput =
  'w-full rounded-lg border bg-card px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/30'

export function ActionForm({
  action,
  children,
  className,
  onSuccess,
  resetOnSuccess,
}: {
  action: (fd: FormData) => Promise<ActionResult>
  children: React.ReactNode
  className?: string
  onSuccess?: () => void
  resetOnSuccess?: boolean
}) {
  const [pending, start] = useTransition()
  return (
    <form
      className={cn(className, pending && 'pointer-events-none opacity-70')}
      onSubmit={(e) => {
        e.preventDefault()
        const form = e.currentTarget
        const fd = new FormData(form)
        start(async () => {
          const res = await action(fd)
          if (res.ok) {
            if (res.message) toast.success(res.message)
            if (resetOnSuccess) form.reset()
            onSuccess?.()
          } else toast.error(res.error)
        })
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
    </form>
  )
}

export function SubmitButton({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <button
      type="submit"
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50',
        className,
      )}
    >
      <Loader2 className="hidden size-4 animate-spin group-disabled:block" aria-hidden />
      {children}
    </button>
  )
}

export function FieldLabel({ label, htmlFor, children, className }: { label: string; htmlFor: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-xs font-semibold text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  )
}

export function Checkbox({ name, label, defaultChecked, id }: { name: string; label: string; defaultChecked?: boolean; id: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm font-medium">
      <input id={id} type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-primary" />
      {label}
    </label>
  )
}

export function useRunAction() {
  const [pending, start] = useTransition()
  return {
    pending,
    run: (fn: () => Promise<ActionResult>, onOk?: () => void) =>
      start(async () => {
        const res = await fn()
        if (res.ok) {
          if (res.message) toast.success(res.message)
          onOk?.()
        } else toast.error(res.error)
      }),
  }
}
