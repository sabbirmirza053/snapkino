'use client'

import Link from 'next/link'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { lineKey, useCart, MAX_PER_LINE } from '@/components/store/cart-context'
import { FreeDeliveryBar } from '@/components/store/free-delivery-bar'
import { formatBDT } from '@/lib/format'

export function BagDrawer({ freeThreshold }: { freeThreshold: number }) {
  const { lines, isOpen, setOpen, subtotal, updateQuantity, remove } = useCart()

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b p-5">
          <SheetTitle className="font-display text-xl font-bold">Your Bag</SheetTitle>
          <SheetDescription>
            {lines.length === 0 ? 'Nothing hanging here yet.' : `${lines.length} item${lines.length > 1 ? 's' : ''} ready to go`}
          </SheetDescription>
        </SheetHeader>

        {lines.length > 0 && (
          <div className="border-b px-5 py-4">
            <FreeDeliveryBar subtotal={subtotal} threshold={freeThreshold} />
          </div>
        )}

        <ul className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          {lines.map((l) => {
            const key = lineKey(l)
            return (
              <li key={key} className="flex gap-3">
                <img src={l.image || '/placeholder.svg'} alt="" className="size-20 shrink-0 rounded-xl bg-secondary object-cover" />
                <div className="flex flex-1 flex-col gap-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold leading-tight">{l.name}</p>
                    <button type="button" onClick={() => remove(key)} aria-label={`Remove ${l.name}`} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Size {l.size}
                    {l.color && ` · ${l.color}`}
                  </p>
                  <div className="mt-auto flex items-center justify-between">
                    <div className="flex items-center rounded-full border">
                      <button type="button" aria-label="Decrease" disabled={l.quantity <= 1} onClick={() => updateQuantity(key, l.quantity - 1)} className="p-1.5 disabled:opacity-40">
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm">{l.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase"
                        disabled={l.quantity >= Math.min(l.maxStock, MAX_PER_LINE)}
                        onClick={() => updateQuantity(key, l.quantity + 1)}
                        className="p-1.5 disabled:opacity-40"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold">{formatBDT(l.price * l.quantity)}</span>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>

        <div className="flex flex-col gap-3 border-t p-5">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="text-lg font-bold">{formatBDT(subtotal)}</span>
          </div>
          {lines.length > 0 ? (
            <Link
              href="/checkout"
              onClick={() => setOpen(false)}
              className="rounded-full bg-primary px-5 py-3 text-center font-semibold text-primary-foreground hover:opacity-90"
            >
              Checkout
            </Link>
          ) : (
            <button type="button" onClick={() => setOpen(false)} className="rounded-full border px-5 py-3 font-semibold">
              Keep browsing
            </button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
