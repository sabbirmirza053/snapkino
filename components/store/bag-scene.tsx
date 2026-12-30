'use client'

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { BagArt, BAG_VIEWBOX } from '@/components/store/bag-art'
import { bagImage, toBagDesign, type BagDesign, type BagDesignId, type BagLayerName } from '@/lib/bag-designs'
import './bag-drop.css'

/**
 * The bag as a stack: ground shadow, back panel and back handle, garment, inner shade,
 * front panel and front handle, logo. `live` plays the drop; without a garment it is a still.
 */
export function BagScene({ design: designId, name, garment, fold = false, live = false, physics = true, scale = 1.08 }: { design: BagDesignId; name: string; garment?: string; fold?: boolean; live?: boolean; physics?: boolean; scale?: number }) {
  const design = toBagDesign(designId)
  return (
    <div className={`bags${live ? ' bags-live' : ''}${fold ? ' bags-folding' : ''}${physics ? '' : ' bags-flat'}`} style={{ '--pop': scale } as CSSProperties}>
      <div className="bags-ground" />
      <div className="bags-body">
        <Layer design={design} layer="back" />
        {garment && (
          <div className="bags-well">
            {fold ? (
              <div className="bags-item bags-fold">
                {['bags-mid-top', 'bags-mid-bottom', 'bags-flap-left', 'bags-flap-right'].map((part) => (
                  <img key={part} className={part} src={garment} alt="" />
                ))}
              </div>
            ) : (
              <img className="bags-item bags-fall" src={garment} alt="" />
            )}
          </div>
        )}
        {garment && <div className="bags-depth" />}
        <Layer design={design} layer="front" />
        <Logo design={design} name={name} />
      </div>
    </div>
  )
}

/** The rendered image, or the same artwork drawn as SVG when the image cannot load. */
function Layer({ design, layer }: { design: BagDesign; layer: BagLayerName }) {
  const uid = useId()
  const src = bagImage(design.id, layer)
  const [failed, setFailed] = useState<string | null>(null)
  const img = useRef<HTMLImageElement>(null)

  // An image can fail before React is listening (server-rendered thumbnails).
  useEffect(() => {
    if (img.current?.complete && !img.current.naturalWidth) setFailed(src)
  }, [src])

  return (
    <div className="bags-layer">
      {failed === src ? <BagArt design={design} layer={layer} uid={uid} /> : <img ref={img} src={src} alt="" onError={() => setFailed(src)} />}
    </div>
  )
}

/** Drawn live, so it follows the bag name set in the admin. */
function Logo({ design, name }: { design: BagDesign; name: string }) {
  const uid = useId()
  const size = Math.max(30, Math.min(66, 520 / Math.max(name.length, 1)))
  const long = name.length * size * 0.6 > 310
  const text = { x: 275, y: 478, textAnchor: 'middle' as const, fontSize: size, ...(long && { textLength: 320, lengthAdjust: 'spacingAndGlyphs' }) }

  return (
    <svg className="bags-layer bags-logo" viewBox={BAG_VIEWBOX}>
      <defs>
        <linearGradient id={uid} x1="0" y1="0" x2="1" y2="1">
          {design.logo.stops.map((color, i) => (
            <stop key={i} offset={i / (design.logo.stops.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <text {...text} dx="1.5" dy="2.5" fill={design.logo.edge}>{name}</text>
      <text {...text} fill={`url(#${uid})`}>{name}</text>
    </svg>
  )
}
