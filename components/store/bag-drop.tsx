'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import './bag-drop.css'

export function BagDrop({ name }: { name: string }) {
  const [drop, setDrop] = useState<{ id: number; image: string; dx: number; dy: number } | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function onAdd(e: Event) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const target = document.querySelector('[data-bag-target]')?.getBoundingClientRect()
      clearTimeout(timer)
      setDrop({
        id: Date.now(),
        image: (e as CustomEvent<string | null>).detail || '/placeholder.svg',
        dx: target ? target.left + target.width / 2 - window.innerWidth / 2 : 0,
        dy: target ? target.top + target.height / 2 - window.innerHeight / 2 : -window.innerHeight / 2,
      })
      timer = setTimeout(() => setDrop(null), 2300)
    }
    window.addEventListener('bag:add', onAdd)
    return () => {
      window.removeEventListener('bag:add', onAdd)
      clearTimeout(timer)
    }
  }, [])

  if (!drop) return null
  return (
    <div key={drop.id} aria-hidden className="bd" style={{ '--dx': `${drop.dx}px`, '--dy': `${drop.dy}px` } as CSSProperties}>
      <div className="bd-x">
        <div className="bd-y">
          <div className="bd-scale">
            <div className="bd-shadow" />
            <div className="bd-bag">
              <div className="bd-face bd-back" />
              <Handle className="bd-handle-back" />
              <div className="bd-face bd-left" />
              <div className="bd-face bd-right" />
              <div className="bd-face bd-bottom" />
              <img className="bd-item" src={drop.image} alt="" />
              <div className="bd-face bd-front">
                <span style={{ fontSize: Math.min(26, 240 / name.length), whiteSpace: 'nowrap' }}>{name}</span>
              </div>
              <Handle className="bd-handle-front" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Handle({ className }: { className: string }) {
  const d = 'M8 60 C8 -8 92 -8 92 60'
  return (
    <svg viewBox="0 0 100 64" className={`bd-handle ${className}`}>
      <path d={d} stroke="var(--bag-deep)" strokeWidth="7" />
      <path d={d} stroke="var(--bag-hi)" strokeWidth="5" strokeDasharray="3 5" />
    </svg>
  )
}
