'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { toast } from 'sonner'
import { getLatestOrder } from '@/lib/admin/latest-order'
import { formatBDT } from '@/lib/format'

export function OrderAlert() {
  const router = useRouter()
  const audio = useRef<AudioContext | null>(null)
  const lastId = useRef<string | null | undefined>(undefined)
  const [on, setOn] = useState(false)

  function beep() {
    const ctx = audio.current
    if (!ctx) return
    ctx.resume()
    for (const [delay, freq] of [[0, 880], [0.25, 1175], [0.5, 880], [0.75, 1175]]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = freq
      gain.gain.value = 0.3
      osc.connect(gain).connect(ctx.destination)
      osc.start(ctx.currentTime + delay)
      osc.stop(ctx.currentTime + delay + 0.2)
    }
  }

  useEffect(() => {
    async function check() {
      const res = await getLatestOrder().catch(() => null)
      if (!res) return
      const id = res.order?.id ?? null
      if (lastId.current !== undefined && id && id !== lastId.current) {
        beep()
        toast.success(`New order ${res.order!.order_number}: ${formatBDT(Number(res.order!.total))}, ${res.order!.phone}`, { duration: 60000 })
        router.refresh()
      }
      lastId.current = id
    }
    check()
    const timer = setInterval(check, 15000)
    return () => clearInterval(timer)
  }, [router])

  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        if (on) {
          audio.current?.close()
          audio.current = null
        } else {
          audio.current = new AudioContext()
          beep()
        }
        setOn(!on)
      }}
      className="no-print fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-semibold shadow-lg"
    >
      {on ? <Bell className="size-4" aria-hidden /> : <BellOff className="size-4" aria-hidden />}
      {on ? 'Order sound on' : 'Turn on order sound'}
    </button>
  )
}
