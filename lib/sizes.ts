// Sizes are free text per product: S, XXL, 42, FREE SIZE, etc.
export const DEFAULT_SIZES = ['S', 'M', 'L', 'XL']
export const GUIDE_SIZES = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL']
export const MAX_SIZE_LENGTH = 12
export const MAX_SIZES = 20

const SIZE_PATTERN = /^[\p{L}\p{M}\p{N} ./+-]+$/u
const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'XXXXL', 'XXXXXL']
const ALIASES: Record<string, string> = { '2XL': 'XXL', '3XL': 'XXXL', '4XL': 'XXXXL', '5XL': 'XXXXXL' }

export const cleanSize = (value: string) => value.trim().replace(/\s+/g, ' ').toUpperCase()

export const isValidSize = (value: string) => value.length > 0 && value.length <= MAX_SIZE_LENGTH && SIZE_PATTERN.test(value)

/** Letter sizes first (S, M, L, XL, XXL...), then numbers (39, 40, 41...), then anything else. */
export function compareSizes(a: string, b: string) {
  const rank = (s: string): [number, number] => {
    const letter = LETTERS.indexOf(ALIASES[s] ?? s)
    if (letter >= 0) return [0, letter]
    const n = parseFloat(s)
    return Number.isNaN(n) ? [2, 0] : [1, n]
  }
  const [ga, va] = rank(a)
  const [gb, vb] = rank(b)
  return ga - gb || va - vb || a.localeCompare(b)
}
