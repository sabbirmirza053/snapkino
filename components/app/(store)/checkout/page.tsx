import type { Metadata } from 'next'
import { CheckoutForm } from '@/components/store/checkout-form'
import { getCheckoutConfig, getStoreSettings } from '@/lib/data'

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function CheckoutPage() {
  const [settings, { zones, methods }] = await Promise.all([getStoreSettings(), getCheckoutConfig()])
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="mb-6 font-display text-3xl font-bold tracking-tight md:text-4xl">Checkout</h1>
      <CheckoutForm zones={zones} methods={methods} freeThreshold={settings.free_delivery_threshold} />
    </div>
  )
}
