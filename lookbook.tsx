import { ArrowUpRight } from 'lucide-react'
import type { LookbookItem } from '@/lib/types'
import { cn } from '@/lib/utils'

export function Lookbook({ items }: { items: LookbookItem[] }) {
  if (items.length === 0) return null
  return (
    <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:justify-center">
      {items.map((item) => {
        const content = (
          <>
            {/* The photo keeps one portrait shape; the text sits below so it does not cover it. */}
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-card">
              <img
                src={item.image_url || '/placeholder.svg'}
                alt={item.title}
                className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="glass flex flex-1 items-start justify-between gap-3 rounded-xl p-3">
              <div>
                <h3 className="font-display text-lg font-bold leading-tight">{item.title}</h3>
                {item.subtitle && <p className="text-sm text-foreground/75">{item.subtitle}</p>}
              </div>
              {item.link_url && <ArrowUpRight className="size-5 shrink-0" aria-hidden />}
            </div>
          </>
        )
        const className = cn('group flex w-full flex-col gap-2', 'md:w-[calc((100%-2rem)/3)]')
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
