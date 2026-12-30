import { Truck } from 'lucide-react'
import { formatBDT } from '@/lib/format'

export function FreeDeliveryBar({ subtotal, threshold }: { subtotal: number; threshold: number }) {
  if (!threshold || threshold <= 0) return null
  const pct = Math.min(100, Math.round((subtotal / threshold) * 100))
  const remaining = Math.max(0, threshold - subtotal)
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-2 text-sm">
        <Truck className="size-4 text-primary" aria-hidden />
        {remaining > 0 ? (
          <span>
            Add <strong>{formatBDT(remaining)}</strong> more for free delivery
          </span>
        ) : (
          <strong className="text-success">You unlocked free delivery</strong>
        )}
      </p>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Progress toward free delivery"
        className="h-2 overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
