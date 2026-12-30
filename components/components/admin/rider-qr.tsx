import { encodeQr } from '@/lib/qr'

export function RiderQr({ url }: { url: string }) {
  const grid = encodeQr(url)
  const size = grid.length + 8 // 4 blank modules on each side, required for scanning
  const path = grid.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('')
  return (
    <div className="flex break-inside-avoid items-center justify-center gap-3 pt-3">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        shapeRendering="crispEdges"
        role="img"
        aria-label="QR code to message the customer on WhatsApp"
        style={{ width: '38mm', height: '38mm', flexShrink: 0 }}
      >
        <rect width={size} height={size} fill="#fff" />
        <path d={path} fill="#000" />
      </svg>
      <p>
        <strong>Rider: scan to WhatsApp the customer</strong>
        <br />
        Then press Send.
      </p>
    </div>
  )
}
