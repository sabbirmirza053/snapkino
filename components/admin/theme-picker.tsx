'use client'

import { useEffect, useState } from 'react'
import { THEMES } from '@/lib/themes'
import type { ThemeCode } from '@/lib/types'

export function ThemePicker({ saved }: { saved: ThemeCode }) {
  const [theme, setTheme] = useState(saved)

  // Preview on the whole page; leaving without saving restores the saved theme.
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    return () => {
      document.documentElement.dataset.theme = saved
    }
  }, [theme, saved])

  return (
    <fieldset className="flex flex-col gap-2 md:col-span-2">
      <legend className="mb-2 font-semibold">Theme &amp; Brand Colors</legend>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {THEMES.map((t) => (
          <label key={t.code} data-theme={t.code} className="flex cursor-pointer flex-col gap-2 rounded-xl border-2 bg-background p-3 text-foreground has-checked:border-primary has-focus-visible:ring-2">
            <span className="flex gap-1" aria-hidden>
              {['bg-[var(--rail-backdrop)]', 'bg-card', 'bg-primary', 'bg-accent', 'bg-foreground'].map((c) => (
                <span key={c} className={`size-6 rounded-full border ${c}`} />
              ))}
            </span>
            <span className="flex items-center gap-2 text-sm font-semibold">
              <input type="radio" name="default_theme" value={t.code} checked={theme === t.code} onChange={() => setTheme(t.code)} className="accent-primary" />
              {t.label}
            </span>
          </label>
        ))}
      </div>
      <button type="button" onClick={() => setTheme('cyan')} className="self-start text-sm font-semibold text-primary underline">
        Reset to Default
      </button>
      <p className="text-xs text-muted-foreground">Select to preview, then save settings to apply it to the store.</p>
    </fieldset>
  )
}
