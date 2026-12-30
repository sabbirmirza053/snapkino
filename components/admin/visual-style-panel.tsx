'use client'

import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { SubmitButton } from '@/components/admin/action-form'
import { PoolScene } from '@/components/store/backdrop'
import { BagScene } from '@/components/store/bag-scene'
import { BAG_DESIGNS } from '@/lib/bag-designs'
import { THEMES } from '@/lib/themes'
import { BACKDROP_PRESETS, BAG_SCALE, REFLECTION, SPEED, backdropPreset, type VisualSettings } from '@/lib/visual-presets'

const cardClass = 'relative flex cursor-pointer flex-col gap-1.5 rounded-xl border-2 p-1.5 text-xs font-semibold leading-tight has-checked:border-primary has-focus-visible:ring-2'
const tick = <Check aria-hidden className="absolute right-2.5 top-2.5 z-10 hidden size-5 rounded-full bg-primary p-1 text-primary-foreground peer-checked:block" />
const switchClass = 'relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-zinc-300 transition-colors before:absolute before:left-0.5 before:top-0.5 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-primary checked:before:translate-x-5'

interface Props {
  saved: VisualSettings
  fold: boolean
  bagName: string
  theme: string
  garments: string[]
  /** The other colour and rail fields, shown under the controls. */
  children: React.ReactNode
}

export function VisualStylePanel({ saved, fold, bagName, theme, garments, children }: Props) {
  const [v, setV] = useState(saved)
  const [folding, setFolding] = useState(fold)
  const [name, setName] = useState(bagName)
  const [themeCode, setThemeCode] = useState(theme)
  const [run, setRun] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const set = <K extends keyof VisualSettings>(key: K, value: VisualSettings[K]) => {
    setV((old) => ({ ...old, [key]: value }))
    // Bag changes replay the drop so their effect can be seen.
    if (key === 'bagDesignId' || key === 'dropPhysicsEnabled' || key === 'bagScale') setRun((n) => n + 1)
  }

  // Follow the bag name and theme fields that live elsewhere in the same form.
  useEffect(() => {
    const form = root.current?.closest('form')
    if (!form) return
    const sync = () => {
      const data = new FormData(form)
      setName(String(data.get('bag_name') || data.get('store_name') || 'SnapKino'))
      setThemeCode(String(data.get('default_theme') || theme))
    }
    form.addEventListener('input', sync)
    return () => form.removeEventListener('input', sync)
  }, [theme])

  function discard() {
    setV(saved)
    setFolding(fold)
    setThemeCode(theme)
    // The remaining fields are plain inputs: put each back to what was saved.
    root.current?.querySelectorAll<HTMLInputElement>('[data-plain] input[name]').forEach((i) => { i.checked = i.defaultChecked })
  }

  const slider = (label: string, field: 'motionSpeed' | 'reflectionIntensity' | 'bagScale', input: string, range: { min: number; max: number; step: number }, shown: string) => (
    <label className="flex flex-col gap-1 text-sm font-medium">
      <span className="flex justify-between">{label}<output className="tabular-nums text-muted-foreground">{shown}</output></span>
      <input type="range" name={input} min={range.min} max={range.max} step={range.step} value={v[field]} onChange={(e) => set(field, Number(e.target.value))} className="accent-primary" />
    </label>
  )

  return (
    <div ref={root} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">3D Moving Backdrop</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {BACKDROP_PRESETS.map((p) => (
              <label key={p.id} className={cardClass}>
                <input type="radio" name="backdrop_preset" value={p.id} checked={v.backdropPresetId === p.id} onChange={() => set('backdropPresetId', p.id)} className="peer sr-only" />
                {tick}
                <span aria-hidden className="h-20 rounded-lg bg-cover" style={{ backgroundColor: p.base, backgroundImage: `url('/images/backdrops/${p.id}.webp')`, backgroundSize: '160px' }} />
                {p.label}
              </label>
            ))}
          </div>
          <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm">
            <input type="radio" name="backdrop_preset" value="theme" checked={v.backdropPresetId === 'theme'} onChange={() => set('backdropPresetId', 'theme')} className="accent-primary" />
            Use the website theme’s background instead
          </label>
        </fieldset>

        {slider('Animation motion speed', 'motionSpeed', 'motion_speed', SPEED, `${v.motionSpeed.toFixed(2)}x`)}
        {slider('Water reflection intensity', 'reflectionIntensity', 'reflection_intensity', REFLECTION, `${v.reflectionIntensity}%`)}

        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">Shopping Bag Design</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {BAG_DESIGNS.map((d) => (
              <label key={d.id} className={cardClass}>
                <input type="radio" name="bag_design" value={d.id} checked={v.bagDesignId === d.id} onChange={() => set('bagDesignId', d.id)} className="peer sr-only" />
                {tick}
                <span aria-hidden className="mx-auto block w-full max-w-24"><BagScene design={d.id} name={name} /></span>
                <span>{d.label}<span className="block font-normal text-muted-foreground">{d.edition}</span></span>
                <span className="mt-auto text-[10px] font-normal text-muted-foreground">{d.material}, {d.handleLabel.toLowerCase()}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 text-sm font-medium">
            Drop physics animation (bounce)
            <input type="checkbox" role="switch" name="drop_physics" checked={v.dropPhysicsEnabled} onChange={(e) => set('dropPhysicsEnabled', e.target.checked)} className={switchClass} />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 text-sm font-medium">
            Fold-into-bag animation
            <input type="checkbox" role="switch" name="fold_bag" checked={folding} onChange={(e) => { setFolding(e.target.checked); setRun((n) => n + 1) }} className={switchClass} />
          </label>
        </div>
        <div className={v.dropPhysicsEnabled ? '' : 'opacity-50'}>
          {slider('Bag scaling effect (needs bounce on)', 'bagScale', 'bag_scale', BAG_SCALE, `${v.bagScale.toFixed(2)}x`)}
        </div>

        <div data-plain className="flex flex-col gap-4">{children}</div>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton>Save changes</SubmitButton>
          <button type="button" onClick={discard} className="rounded-lg border px-4 py-2 text-sm font-semibold hover:border-primary">Discard</button>
          <span className="text-xs text-muted-foreground">Save applies to all store settings on this page.</span>
        </div>
      </div>

      <Preview v={v} name={name} fold={folding} themeCode={themeCode} garments={garments} run={run} onReplay={() => setRun((n) => n + 1)} />
    </div>
  )
}

function Preview({ v, name, fold, themeCode, garments, run, onReplay }: { v: VisualSettings; name: string; fold: boolean; themeCode: string; garments: string[]; run: number; onReplay: () => void }) {
  const dark = backdropPreset(v.backdropPresetId)?.tone !== 'light'
  const themeColor = THEMES.find((t) => t.code === themeCode)?.swatch

  return (
    <div className="flex flex-col items-center gap-2 self-start lg:sticky lg:top-4">
      <p className="text-sm font-semibold">Live storefront preview</p>
      <div className="relative h-[34rem] w-64 overflow-hidden rounded-[2.5rem] border-8 border-zinc-900 shadow-xl" style={{ background: themeColor }}>
        <PoolScene preset={v.backdropPresetId} speed={v.motionSpeed} intensity={v.reflectionIntensity} />
        <div className="relative flex h-full flex-col">
          <div className="m-2 flex items-center justify-between rounded-full bg-white/85 py-1 pl-3 pr-1 text-xs font-bold text-black">
            <span className="truncate">{name}</span>
            <span aria-hidden className="block w-9 shrink-0"><BagScene design={v.bagDesignId} name="" /></span>
          </div>
          <div className="relative mt-6 flex justify-center px-2">
            <div aria-hidden className="absolute inset-x-3 top-0 h-1.5 rounded-full bg-gradient-to-b from-white to-zinc-500 shadow" />
            {garments.slice(0, 3).map((src, i) => (
              <img key={src + i} src={src} alt="" className={i === 1 ? 'z-10 h-40 w-28 object-contain object-top drop-shadow-xl' : 'h-36 w-14 object-cover object-top brightness-90 drop-shadow-lg'} />
            ))}
          </div>
          <div className="mt-auto flex flex-col items-center pb-3">
            <div aria-hidden className="w-44">
              <BagScene key={`${run}-${fold}`} design={v.bagDesignId} name={name} garment={garments[1] ?? garments[0]} fold={fold} physics={v.dropPhysicsEnabled} scale={v.bagScale} live />
            </div>
            <button type="button" onClick={onReplay} className={dark ? 'rounded-full bg-white px-4 py-2 text-xs font-semibold text-black' : 'rounded-full bg-black px-4 py-2 text-xs font-semibold text-white'}>
              Add to bag
            </button>
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Not saved until you press Save changes.</p>
    </div>
  )
}
