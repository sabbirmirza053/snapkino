// Rebuilds public/images/bags/*.webp after editing bag-art.tsx:  npx tsx scripts/render-bags.tsx
// Run `pnpm add -D tsx sharp` once first.
import { mkdirSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
// @ts-ignore -- only this script needs sharp
import sharp from 'sharp'
import { BagArt } from '../components/store/bag-art'
import { BAG_DESIGNS } from '../lib/bag-designs'

async function main() {
  mkdirSync('public/images/bags', { recursive: true })
  for (const design of BAG_DESIGNS) {
    for (const layer of ['back', 'front'] as const) {
      const svg = renderToStaticMarkup(createElement(BagArt, { design, layer, uid: 'bag', textured: true }))
      await sharp(Buffer.from(svg), { density: 144 }).webp({ quality: 86, alphaQuality: 95 }).toFile(`public/images/bags/${design.id}-${layer}.webp`)
    }
  }
}

main()
