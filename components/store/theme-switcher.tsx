'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import type { ThemeCode } from '@/lib/types'

const THEMES: { code: ThemeCode; label: string; swatch: string }[] = [
  { code: 'cyan', label: 'Cyan Checkerboard Glow', swatch: 'conic-gradient(#0b6f79 25%, #cdeef0 0 50%, #0b6f79 0 75%, #cdeef0 0)' },
  { code: 'sand', label: 'Warm Sand', swatch: 'linear-gradient(135deg, #f1e7d6, #d8c6a8)' },
  { code: 'sky', label: 'Soft Sky', swatch: 'linear-gradient(135deg, #e8f0fa, #2a5fa3)' },
]

const STORAGE_KEY = 'snapkino-theme'

export function ThemeSwitcher({ defaultTheme }: { defaultTheme: ThemeCode }) {
  const [theme, setTheme] = useState<ThemeCode>(defaultTheme)

  useEffect(() => {
    // A customer's choice lasts until the admin changes the store color.
    const [choice, base] = (window.localStorage.getItem(STORAGE_KEY) ?? '').split('|')
    const saved = choice as ThemeCode
    if (base === defaultTheme && THEMES.some((t) => t.code === saved)) {
      setTheme(saved)
      document.documentElement.dataset.theme = saved
    }
  }, [defaultTheme])

  function choose(code: ThemeCode) {
    setTheme(code)
    document.documentElement.dataset.theme = code
    window.localStorage.setItem(STORAGE_KEY, `${code}|${defaultTheme}`)
  }

  return (
    <div role="radiogroup" aria-label="Backdrop theme" className="flex items-center gap-1.5">
      {THEMES.map((t) => (
        <button
          key={t.code}
          type="button"
          role="radio"
          aria-checked={theme === t.code}
          aria-label={t.label}
          title={t.label}
          onClick={() => choose(t.code)}
          className={cn(
            'size-6 rounded-full border-2 transition-transform',
            theme === t.code ? 'scale-110 border-foreground' : 'border-card hover:scale-105',
          )}
          style={{ background: t.swatch, backgroundSize: t.code === 'cyan' ? '10px 10px' : undefined }}
        />
      ))}
    </div>
  )
}
