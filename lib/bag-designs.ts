/** The four shopping bag designs. The admin picks one; every customer sees it drop. */
export type BagDesignId = 'kraft-gold' | 'navy-rose-gold' | 'canvas-heritage' | 'terracotta-black'

export interface BagDesign {
  id: BagDesignId
  label: string
  edition: string
  material: string
  handleLabel: string
  weave: 'paper' | 'matte' | 'canvas'
  handle: 'twisted' | 'ribbon' | 'strap' | 'cord'
  colors: { face: string; light: string; side: string; inside: string; handle: string; accent: string; accent2: string }
  /** Logo finish: gradient stops top-left to bottom-right, plus the pressed edge under the letters. */
  logo: { stops: string[]; edge: string }
}

export const BAG_DESIGNS: readonly BagDesign[] = [
  {
    id: 'kraft-gold',
    label: 'Luxury Eco-Kraft',
    edition: 'Gold Foil Edition',
    material: 'Natural kraft paper',
    handleLabel: 'Twisted black cord',
    weave: 'paper',
    handle: 'twisted',
    colors: { face: '#b98a57', light: '#cda26d', side: '#93693d', inside: '#765230', handle: '#17130f', accent: '#c79a3b', accent2: '#4a3218' },
    logo: { stops: ['#7a5416', '#f3d67e', '#a87922', '#fff0b4', '#8a621c'], edge: '#4a3210' },
  },
  {
    id: 'navy-rose-gold',
    label: 'Midnight Navy',
    edition: 'Rose Gold Matte Edition',
    material: 'Soft matte navy board',
    handleLabel: 'Black ribbon',
    weave: 'matte',
    handle: 'ribbon',
    colors: { face: '#18243f', light: '#25365c', side: '#0f1830', inside: '#090f20', handle: '#101013', accent: '#d29a89', accent2: '#2d416d' },
    logo: { stops: ['#9b5a4c', '#f6cabb', '#c58472', '#ffe4da', '#a4655a'], edge: '#050a16' },
  },
  {
    id: 'canvas-heritage',
    label: 'Heritage Cotton Tote',
    edition: 'Canvas Edition',
    material: 'Heavy cotton canvas',
    handleLabel: 'Stitched fabric straps',
    weave: 'canvas',
    handle: 'strap',
    colors: { face: '#e3d7bd', light: '#eee6d3', side: '#c6b799', inside: '#9c8d70', handle: '#cfbd96', accent: '#2f5339', accent2: '#b4542f' },
    logo: { stops: ['#1f3d29', '#2f5339', '#27472f'], edge: '#f7f1e2' },
  },
  {
    id: 'terracotta-black',
    label: 'Terracotta & Black',
    edition: 'Heritage Geometric Edition',
    material: 'Matte terracotta paper',
    handleLabel: 'Black cord',
    weave: 'paper',
    handle: 'cord',
    colors: { face: '#b65835', light: '#c96b45', side: '#8f3f27', inside: '#6c2e1d', handle: '#131010', accent: '#161110', accent2: '#e8b48f' },
    logo: { stops: ['#4a4341', '#0b0807', '#000000', '#2b2523', '#050303'], edge: '#e79d78' },
  },
]

export const DEFAULT_BAG_DESIGN: BagDesignId = 'kraft-gold'

/** Safe for a missing column, an empty value or an unknown id. */
export function toBagDesign(value: unknown): BagDesign {
  return BAG_DESIGNS.find((d) => d.id === value) ?? BAG_DESIGNS[0]
}

export type BagLayerName = 'back' | 'front'
export const bagImage = (id: BagDesignId, layer: BagLayerName) => `/images/bags/${id}-${layer}.webp`
