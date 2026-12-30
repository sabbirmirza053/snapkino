'use client'

import { useState, useTransition } from 'react'
import { deleteUnusedFiles } from '@/lib/admin/cleanup-actions'

export function FileCleanup() {
  const [message, setMessage] = useState('')
  const [pending, start] = useTransition()
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3 text-sm">
      <button
        type="button"
        disabled={pending}
        className="rounded-full border-2 border-destructive px-4 py-1.5 font-semibold text-destructive disabled:opacity-50"
        onClick={() => {
          if (!window.confirm('Permanently delete all images that nothing on the site uses?')) return
          start(async () => {
            const r = await deleteUnusedFiles()
            setMessage(r.ok ? `${r.count} unused file(s) deleted.` : r.error)
          })
        }}
      >
        {pending ? 'Deleting…' : 'Delete unused images'}
      </button>
      <p role="status" className="text-muted-foreground">{message}</p>
    </div>
  )
}
