import type { ThemeCode } from '@/lib/types'

/** All colors the admin can set. Customers only get the first three in the navbar. */
export const THEMES: { code: ThemeCode; label: string; swatch: string }[] = [
  { code: 'cyan', label: 'Cyan', swatch: '#0b6f79' },
  { code: 'sand', label: 'Warm Sand', swatch: '#d8c6a8' },
  { code: 'sky', label: 'Soft Sky', swatch: '#2a5fa3' },
  { code: 'obsidian', label: 'Obsidian Dark', swatch: '#0c0f14' },
  { code: 'forest', label: 'Forest Sage', swatch: '#24573d' },
  { code: 'terracotta', label: 'Terracotta Clay', swatch: '#9c3d22' },
  { code: 'slate', label: 'Slate Minimal', swatch: '#2f3a4a' },
  { code: 'plum', label: 'Royal Plum', swatch: '#5b2a6b' },
  { code: 'navy', label: 'Midnight Navy', swatch: '#0d1a2e' },
]
