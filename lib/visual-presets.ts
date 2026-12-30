/** Admin "Colors & Visual Style" choices: backdrop presets, limits and the mapping to database columns. */
import { toBagDesign, type BagDesignId } from '@/lib/bag-designs'

export interface BackdropPreset {
  id: string
  label: string
  /** Decides whether text laid over it is white or dark. */
  tone: 'dark' | 'light'
  base: string
  grout: string
  caustic: string
  /** On-screen size of one repeat of the texture, in px. */
  repeat: number
}

export const BACKDROP_PRESETS = [
  { id: 'deep-sapphire', label: 'Deep Sapphire Blue Pool (Classic)', tone: 'dark', base: '#0b559f', grout: '#9cc9e8', caustic: '#bdf3ff', repeat: 384 },
  { id: 'emerald-zellige', label: 'Emerald Zellige Pool', tone: 'dark', base: '#0c6b4f', grout: '#cfe3d3', caustic: '#d4ffe8', repeat: 384 },
  { id: 'champagne-caustics', label: 'Champagne Stone & Golden Caustics', tone: 'light', base: '#dcc9a6', grout: '#b39c74', caustic: '#ffe7a3', repeat: 560 },
  { id: 'midnight-indigo', label: 'Midnight Indigo & Seafoam', tone: 'dark', base: '#1f256a', grout: '#6fb8ac', caustic: '#8ff5da', repeat: 384 },
  { id: 'amber-bronze', label: 'Warm Amber & Bronze Mosaic', tone: 'dark', base: '#8a4f16', grout: '#3b240e', caustic: '#ffd27a', repeat: 400 },
  { id: 'obsidian-gloss', label: 'Obsidian Gloss Mosaic', tone: 'dark', base: '#111318', grout: '#050506', caustic: '#c9d8f2', repeat: 400 },
] as const satisfies readonly BackdropPreset[]

/** 'theme' keeps the website theme's own background. It is also the fallback before the SQL has run. */
export type BackdropPresetId = (typeof BACKDROP_PRESETS)[number]['id'] | 'theme'

export const SPEED = { min: 0.25, max: 2, step: 0.05, fallback: 1 }
export const REFLECTION = { min: 0, max: 100, step: 1, fallback: 75 }
export const BAG_SCALE = { min: 1, max: 1.2, step: 0.01, fallback: 1.08 }

export interface VisualSettings {
  backdropPresetId: BackdropPresetId
  motionSpeed: number
  reflectionIntensity: number
  bagDesignId: BagDesignId
  dropPhysicsEnabled: boolean
  bagScale: number
}

export interface VisualColumns {
  backdrop_preset?: string | null
  motion_speed?: number | string | null
  reflection_intensity?: number | string | null
  bag_design?: string | null
  drop_physics?: boolean | null
  bag_scale?: number | string | null
}

export const backdropPreset = (id: unknown) => BACKDROP_PRESETS.find((p) => p.id === id)

function within(value: unknown, range: { min: number; max: number; fallback: number }) {
  const n = value === null || value === undefined || value === '' ? NaN : Number(value)
  return Number.isFinite(n) ? Math.min(range.max, Math.max(range.min, n)) : range.fallback
}

/** Never throws: missing columns and bad values become safe defaults. */
export function toVisualSettings(row: VisualColumns): VisualSettings {
  return {
    backdropPresetId: backdropPreset(row.backdrop_preset)?.id ?? 'theme',
    motionSpeed: within(row.motion_speed, SPEED),
    reflectionIntensity: Math.round(within(row.reflection_intensity, REFLECTION)),
    bagDesignId: toBagDesign(row.bag_design).id,
    dropPhysicsEnabled: row.drop_physics ?? true,
    bagScale: within(row.bag_scale, BAG_SCALE),
  }
}

export function toVisualColumns(v: VisualSettings) {
  return {
    backdrop_preset: v.backdropPresetId,
    motion_speed: v.motionSpeed,
    reflection_intensity: v.reflectionIntensity,
    bag_design: v.bagDesignId,
    drop_physics: v.dropPhysicsEnabled,
    bag_scale: v.bagScale,
  }
}
