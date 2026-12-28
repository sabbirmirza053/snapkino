import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getStoreSettings } from '@/lib/data'

const PAGES = {
  returns: { title: 'Return & Refund Policy', field: 'return_policy' },
  privacy: { title: 'Privacy Policy', field: 'privacy_policy' },
  terms: { title: 'Terms & Conditions', field: 'terms' },
} as const

type Slug = keyof typeof PAGES

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  return { title: PAGES[slug as Slug]?.title ?? 'Policy' }
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const page = PAGES[slug as Slug]
  if (!page) notFound()
  const settings = await getStoreSettings()
  const body = settings[page.field] || 'This policy has not been published yet.'
  return (
    <article className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight">{page.title}</h1>
      <div className="glass mt-6 flex flex-col gap-4 rounded-3xl border p-6 leading-relaxed">
        {body.split(/\n{2,}/).map((para, i) => (
          <p key={i} className="whitespace-pre-line">{para}</p>
        ))}
      </div>
    </article>
  )
}
