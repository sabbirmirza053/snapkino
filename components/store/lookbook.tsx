import { ArrowUpRight } from 'lucide-react'
import type { LookbookItem } from '@/lib/types'

export function Lookbook({ items }: { items: LookbookItem[] }) {
  if (items.length === 0) return null
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
      {items.map((item) => {
        const content = (
          <>
            <img
              src={item.image_url || '/placeholder.svg'}
              alt={item.title}
              className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[var(--overlay-tint)] via-transparent to-transparent" />
            <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3 p-2 text-white">
              <div>
                <h3 className="font-display text-lg font-bold leading-tight">{item.title}</h3>
                {item.subtitle && <p className="text-sm text-white/85">{item.subtitle}</p>}
              </div>
              {item.link_url && <ArrowUpRight className="size-5 shrink-0" aria-hidden />}
            </div>
          </>
        )
        const className = 'group relative block aspect-[3/4] overflow-hidden rounded-3xl bg-card'
        return item.link_url ? (
          <a key={item.id} href={item.link_url} className={className}>
            {content}
          </a>
        ) : (
          <div key={item.id} className={className}>
            {content}
          </div>
        )
      })}
    </div>
  )
}
