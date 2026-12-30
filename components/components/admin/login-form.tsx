'use client'

import { useActionState } from 'react'
import { Loader2 } from 'lucide-react'
import { signInAction } from '@/lib/admin/actions'
import { adminInput } from '@/components/admin/action-form'

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signInAction, undefined)
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-semibold">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required className={adminInput} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-semibold">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={adminInput} />
      </div>
      {state?.error && <p role="alert" className="text-sm font-medium text-destructive">{state.error}</p>}
      <button type="submit" disabled={pending} className="flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground disabled:opacity-60">
        {pending && <Loader2 className="size-4 animate-spin" />} Sign in
      </button>
    </form>
  )
}
