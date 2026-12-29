import type { ThemeCode } from '@/lib/types'

export const THEMES: { code: ThemeCode; label: string; themeColor: string }[] = [
  { code: 'cyan', label: 'Pool Aqua', themeColor: '#e3f6f7' },
  { code: 'obsidian', label: 'Obsidian Dark', themeColor: '#0c0f14' },
  { code: 'sand', label: 'Warm Sand', themeColor: '#f1e7d6' },
  { code: 'forest', label: 'Forest Sage', themeColor: '#e7eee6' },
  { code: 'terracotta', label: 'Terracotta Clay', themeColor: '#f6e6de' },
  { code: 'slate', label: 'Slate Minimal', themeColor: '#eef0f3' },
]

export function toTheme(value: unknown): ThemeCode {
  if (value === 'sky') return 'slate' // retired preset
  return THEMES.find((t) => t.code === value)?.code ?? 'cyan'
}
