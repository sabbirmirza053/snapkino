'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BagScene } from '@/components/store/bag-scene'
import { bagImage, type BagDesignId } from '@/lib/bag-designs'
import { cutout } from '@/lib/cutout'
import './bag-drop.css'

/** Loads and decodes an image, giving up after a moment so a slow network never blocks the drop. */
function ready(src: string) {
  const img = new Image()
  img.src = src
  return Promise.race([img.decode().catch(() => {}), new Promise((done) => setTimeout(done, 400))])
}

export function BagDrop({ design, name, fold = false, physics = true, scale = 1.08 }: { design: BagDesignId; name: string; fold?: boolean; physics?: boolean; scale?: number }) {
  const [drop, setDrop] = useState<{ id: number; image: string } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const latest = useRef(0)

  useEffect(() => {
    // Fetch the bag early so it is there on the first add.
    void ready(bagImage(design, 'back'))
    void ready(bagImage(design, 'front'))

    let timer: ReturnType<typeof setTimeout>
    async function onAdd(e: Event) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const id = ++latest.current
      const image = cutout((e as CustomEvent<string | null>).detail)
      await Promise.all([ready(image), ready(bagImage(design, 'back')), ready(bagImage(design, 'front'))])
      // A newer add, or leaving the page, replaces this one.
      if (id !== latest.current) return
      clearTimeout(timer)
      setDrop({ id, image })
      timer = setTimeout(() => setDrop(null), fold ? 2900 : 2400)
    }
    window.addEventListener('bag:add', onAdd)
    return () => {
      latest.current++
      window.removeEventListener('bag:add', onAdd)
      clearTimeout(timer)
    }
  }, [design, fold])

  // Aim the flight at the navbar bag button, measured once the stage is on screen.
  function aim(stage: HTMLDivElement | null) {
    const overlay = root.current
    const target = document.querySelector('[data-bag-target]')?.getBoundingClientRect()
    if (!stage || !overlay) return
    const dx = target ? target.left + target.width / 2 - overlay.clientWidth / 2 : 0
    // The bag sits a little below the middle of its stage.
    const from = overlay.clientHeight / 2 + stage.offsetHeight * 0.12
    const dy = target ? target.top + target.height / 2 - from : -from
    overlay.style.setProperty('--dx', `${dx}px`)
    overlay.style.setProperty('--dy', `${dy}px`)
  }

  if (!drop) return null
  return (
    <div key={drop.id} ref={root} aria-hidden className={fold ? 'bd bd-folding' : 'bd'} style={{ '--dx': '0px', '--dy': '-50vh' } as CSSProperties}>
      <div className="bd-x">
        <div className="bd-y">
          <div className="bd-scale" ref={aim}>
            <BagScene design={design} name={name} garment={drop.image} fold={fold} physics={physics} scale={scale} live />
          </div>
        </div>
      </div>
    </div>
  )
}
