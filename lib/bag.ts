export const BAG_COLORS = [
  ['#5C0F24', 'Bordeaux'], ['#141416', 'Obsidian Noir'], ['#3B231A', 'Espresso Roast'], ['#10233C', 'Midnight Navy'],
  ['#16382B', 'Forest Pine'], ['#D8C7B2', 'Champagne Sand'], ['#EFECE6', 'Ivory Stone'], ['#373B42', 'Slate Charcoal'],
  ['#3E1D47', 'Royal Plum'], ['#A44A32', 'Terracotta Clay'], ['#555E3B', 'Olive Moss'], ['#8E162B', 'Crimson Velvet'],
] as const

export function toBagColor(value: unknown): string {
  return BAG_COLORS.find(([hex]) => hex === value)?.[0] ?? BAG_COLORS[0][0]
}

/** CSS variables for every tone of the bag, derived from one color. */
export function bagTones(value: unknown) {
  const hex = toBagColor(value)
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.25
  const mix = (other: string, pct: number) => `color-mix(in srgb, ${hex} ${pct}%, ${other})`
  return {
    '--bag': hex,
    '--bag-hi': mix('white', light ? 55 : 78),
    '--bag-side': mix('black', light ? 82 : 72),
    '--bag-deep': mix('black', light ? 62 : 45),
    '--bag-ink': light ? '#17120f' : '#fbf6ee',
  } as Record<`--${string}`, string>
}
