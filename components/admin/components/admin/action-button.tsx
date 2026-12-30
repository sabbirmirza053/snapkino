'use client'

import { useRouter } from 'next/navigation'
import { useRunAction } from '@/components/admin/action-form'
import type { ActionResult } from '@/lib/admin/actions'
import { cn } from '@/lib/utils'

export function ActionButton({
  action,
  children,
  confirmText,
  danger,
}: {
  action: () => Promise<ActionResult>
  children: React.ReactNode
  confirmText?: string
  danger?: boolean
}) {
  const router = useRouter()
  const { run, pending } = useRunAction()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirmText && !window.confirm(confirmText)) return
        run(action, () => router.refresh())
      }}
      className={cn('w-fit rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50', danger && 'border-destructive text-destructive')}
    >
      {children}
    </button>
  )
}
