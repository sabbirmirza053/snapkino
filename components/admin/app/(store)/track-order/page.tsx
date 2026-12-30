import type { Metadata } from 'next'
import { TrackOrderForm } from '@/components/store/track-order-form'

export const metadata: Metadata = { title: 'Track your order', description: 'Track your SnapKino order with your Order ID and phone number.' }

export default async function TrackOrderPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">Track your order</h1>
      <p className="mt-2 text-muted-foreground">Enter the Order ID from your receipt and the phone number you used at checkout.</p>
      <TrackOrderForm initialOrder={order?.slice(0, 20) ?? ''} />
    </div>
  )
}
