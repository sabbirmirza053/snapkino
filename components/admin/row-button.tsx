'use client'
import { useRunAction } from './action-form'
import type { ActionResult } from '@/lib/admin/actions'

export function RowButton({ action, label, confirmLabel }: { action: () => Promise<ActionResult>; label: string; confirmLabel?: string }) {
  const { run, pending } = useRunAction()
  return (
    <button type="button" disabled={pending} className="rounded-lg border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-50"
      onClick={() => { if (!confirmLabel || window.confirm(confirmLabel)) run(action) }}>
      {label}
    </button>
  )
}
