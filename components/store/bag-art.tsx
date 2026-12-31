/**
 * Vector artwork for one bag layer. scripts/render-bags.tsx turns it into the textured
 * images in public/images/bags; the storefront draws it directly if an image fails to load.
 * All layers share a 600 x 760 canvas so they line up exactly.
 */
import type { BagDesign, BagLayerName } from '@/lib/bag-designs'

export const BAG_VIEWBOX = '0 0 600 760'

const PAPER_FRONT = 'M80 306 L470 306 L458 700 L96 700 Z'
const CANVAS_FRONT = 'M80 306 Q275 316 470 306 Q480 500 460 684 Q456 704 432 705 Q275 716 122 705 Q100 704 96 686 Q72 500 80 306 Z'
const SIDE = 'M470 306 L497 286 L522 240 L508 652 L458 700 Z'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

export function BagArt({ design, layer, uid, textured = false }: { design: BagDesign; layer: BagLayerName; uid: string; textured?: boolean }) {
  const { colors: c, weave } = design
  const id = (name: string) => `${uid}-${name}`
  const url = (name: string) => `url(#${id(name)})`
  const canvas = weave === 'canvas'
  const front = canvas ? CANVAS_FRONT : PAPER_FRONT

  /** Paper fibre or cloth weave, clipped to the shape it covers. */
  const surface = (d: string) => (
    <>
      {canvas && <path d={d} fill={url('weave')} />}
      {textured && (
        <>
          <path d={d} filter={url('dark')} opacity={weave === 'matte' ? 0.16 : 0.32} />
          <path d={d} filter={url('light')} opacity={weave === 'matte' ? 0.07 : 0.2} />
        </>
      )}
    </>
  )

  return (
    <svg viewBox={BAG_VIEWBOX} width="600" height="760" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={id('face')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.light} />
          <stop offset="0.45" stopColor={c.face} />
          <stop offset="1" stopColor={c.side} />
        </linearGradient>
        <linearGradient id={id('inside')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.side} />
          <stop offset="1" stopColor={c.inside} />
        </linearGradient>
        <linearGradient id={id('sheen')} x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0.12" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.32" stopColor="#fff" stopOpacity={weave === 'matte' ? 0.09 : 0.16} />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('floor')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.24" />
        </linearGradient>
        <pattern id={id('weave')} width="7" height="7" patternUnits="userSpaceOnUse">
          <rect x="0" y="0" width="3.4" height="7" fill="#fff" opacity="0.2" />
          <rect x="0" y="0" width="7" height="3.4" fill="#5c4a28" opacity="0.14" />
          <rect x="3.6" y="3.6" width="3" height="3" fill="#5c4a28" opacity="0.1" />
        </pattern>
        {textured &&
          ([['dark', '0', 7], ['light', '1', 29]] as const).map(([name, tone, seed]) => (
            <filter key={name} id={id(name)} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency={weave === 'paper' ? '0.55 0.75' : '0.8'} numOctaves="3" seed={seed} />
              <feColorMatrix values={`0 0 0 0 ${tone}  0 0 0 0 ${tone}  0 0 0 0 ${tone}  4.5 0 0 0 -2`} />
              <feComposite in2="SourceAlpha" operator="in" />
            </filter>
          ))}
      </defs>

      {layer === 'back' ? (
        <>
          <path d="M134 240 L522 240 L514 420 L134 420 Z" fill={url('inside')} />
          {surface('M134 240 L522 240 L514 420 L134 420 Z')}
          {/* left wall, folding inwards */}
          <path d="M80 306 L134 240 L134 420 L84 420 Z" fill={c.inside} />
          <path d="M80 306 L108 300 L134 240" fill="none" stroke="#000" strokeOpacity="0.25" strokeWidth="2" />
          <path d="M134 241 L522 241" stroke={c.light} strokeWidth="3" />
          <path d="M134 252 L520 252" stroke="#000" strokeOpacity="0.18" strokeWidth="2" />
          <Handle design={design} from={254} to={400} y={268} lift={84} />
        </>
      ) : (
        <>
          <path d={SIDE} fill={c.side} />
          {surface(SIDE)}
          <path d="M497 286 L488 612 L458 700 M488 612 L508 652" fill="none" stroke="#000" strokeOpacity="0.28" strokeWidth="2" />
          <path d="M499 288 L490 610" stroke="#fff" strokeOpacity="0.14" strokeWidth="2" />

          <path d={front} fill={url('face')} />
          {surface(front)}
          <path d={front} fill={url('sheen')} />
          <path d={front} fill={url('floor')} />

          <Border design={design} />

          {/* folded top hem and the lit front lip */}
          <path d={canvas ? 'M80 306 Q275 316 470 306 L470 338 Q275 348 80 338 Z' : 'M80 306 L470 306 L469 336 L81 336 Z'} fill="#fff" opacity="0.07" />
          <path d={canvas ? 'M81 338 Q275 348 470 338' : 'M81 336 L469 336'} fill="none" stroke="#000" strokeOpacity="0.2" strokeWidth="2" />
          <path d={canvas ? 'M80 307 Q275 317 470 307' : 'M80 307 L470 307'} fill="none" stroke={c.light} strokeWidth="4" />
          {canvas ? (
            <path d="M84 330 Q275 340 466 330 M100 690 Q275 702 456 688" fill="none" stroke="#8a7650" strokeWidth="2" strokeDasharray="7 5" />
          ) : (
            <path d="M96 676 L458 676" stroke="#000" strokeOpacity="0.16" strokeWidth="2" />
          )}

          <Handle design={design} from={200} to={350} y={336} lift={112} front />
        </>
      )}
    </svg>
  )
}

function Handle({ design, from, to, y, lift, front = false }: { design: BagDesign; from: number; to: number; y: number; lift: number; front?: boolean }) {
  const { handle, colors: c } = design
  const d = `M${from} ${y} C${from - 6} ${lift} ${to + 6} ${lift} ${to} ${y}`
  const line = (stroke: string, width: number, extra: React.SVGProps<SVGPathElement> = {}) => (
    <path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" {...extra} />
  )
  const shadow = front && <path d={d} transform="translate(9 11)" fill="none" stroke="#000" strokeOpacity="0.2" strokeWidth={handle === 'strap' || handle === 'ribbon' ? 24 : 11} />

  if (handle === 'strap') {
    return (
      <g>
        {shadow}
        {front && [from, to].map((x) => <rect key={x} x={x - 15} y={y - 4} width="30" height="88" rx="3" fill={c.handle} stroke="#8a7650" strokeWidth="1.5" />)}
        {line('#8a7650', 29)}
        {line(c.handle, 26)}
        {line(c.accent, 19, { strokeDasharray: '7 6', strokeLinecap: 'butt' })}
        {line(c.handle, 15)}
        {front &&
          [from, to].map((x) => (
            <path key={x} d={`M${x - 10} ${y + 44}h20v32h-20z M${x - 10} ${y + 44}l20 32 M${x + 10} ${y + 44}l-20 32`} fill="none" stroke={c.accent} strokeWidth="2" strokeDasharray="5 3" />
          ))}
      </g>
    )
  }

  const eyelets =
    front &&
    [from, to].map((x) => (
      <g key={x}>
        <circle cx={x} cy={y} r="11" fill={c.accent} opacity="0.95" />
        <circle cx={x} cy={y} r="6" fill="#0a0806" />
      </g>
    ))

  if (handle === 'ribbon') {
    return (
      <g>
        {shadow}
        {eyelets}
        {line('#000', 22, { strokeLinecap: 'butt' })}
        {line(c.handle, 19, { strokeLinecap: 'butt' })}
        {line('#fff', 7, { strokeOpacity: 0.1, strokeLinecap: 'butt' })}
        {line('#fff', 1.5, { strokeOpacity: 0.28, transform: 'translate(0 -7)' })}
      </g>
    )
  }

  return (
    <g>
      {shadow}
      {eyelets}
      {line('#000', 12)}
      {line(c.handle, 10)}
      {handle === 'twisted'
        ? line('#6f6052', 7, { strokeDasharray: '2.5 4.5', strokeLinecap: 'butt' })
        : line('#fff', 2.5, { strokeOpacity: 0.35, transform: 'translate(-2 -3)' })}
    </g>
  )
}

function Border({ design }: { design: BagDesign }) {
  const { id, colors: c } = design

  if (id === 'kraft-gold') {
    return (
      <g>
        <path d="M95 626 H460 M95 668 H459" stroke={c.accent} strokeWidth="2.5" />
        {range(14).map((i) => (
          <g key={i} transform={`translate(${108 + i * 26} 647)`}>
            <path d="M0 -13 L11 0 L0 13 L-11 0 Z" fill="none" stroke={c.accent} strokeWidth="2.5" />
            <path d="M0 -4 L4 0 L0 4 L-4 0 Z" fill={c.accent2} />
          </g>
        ))}
      </g>
    )
  }

  if (id === 'navy-rose-gold') {
    // Embossed: the same shapes twice, a shadow below and a highlight above.
    const band = range(9).map((i) => `M${100 + i * 40} 652 l20 -34 l20 34 z M${120 + i * 40} 618 l10 17 l10 -17`).join(' ')
    return (
      <g fill="none" strokeWidth="3">
        <path d={band} stroke="#000" strokeOpacity="0.55" transform="translate(1.5 2.5)" />
        <path d={band} stroke={c.accent2} />
        <path d="M95 606 H460 M95 664 H459" stroke={c.accent} strokeWidth="2" />
      </g>
    )
  }

  if (id === 'canvas-heritage') {
    return (
      <g>
        <path d="M88 590 Q275 601 466 590 M90 668 Q275 681 462 668" fill="none" stroke={c.accent} strokeWidth="7" />
        <path d="M89 602 Q275 613 465 602 M90 656 Q275 669 463 656" fill="none" stroke={c.accent2} strokeWidth="3" />
        {range(10).map((i) => {
          const x = 114 + i * 35
          const y = 629 + 9 * Math.sin((Math.PI * (x - 90)) / 375)
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <path d="M0 -19 L15 0 L0 19 L-15 0 Z" fill={i % 2 ? c.accent : c.accent2} />
              <path d="M0 -8 L6 0 L0 8 L-6 0 Z" fill={c.light} />
              <path d="M17 -10 l5 10 l-5 10" fill="none" stroke={i % 2 ? c.accent2 : c.accent} strokeWidth="3" />
            </g>
          )
        })}
      </g>
    )
  }

  return (
    <g fill={c.accent}>
      <path d="M95 588 H461 V595 H95 Z M94 666 H459 V674 H94 Z" />
      {range(9).map((i) => (
        <g key={i} transform={`translate(${95 + i * 40.5} 600)`}>
          <path d="M0 0 H40 L20 30 Z" />
          <path d="M0 62 L20 34 L40 62 Z" />
          <path d="M20 7 l7 8 l-7 8 l-7 -8 z" fill={c.accent2} />
        </g>
      ))}
      <path d="M81 352 H469" stroke={c.accent} strokeWidth="4" strokeDasharray="14 7" />
    </g>
  )
}
