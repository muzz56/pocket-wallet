import { useMemo } from 'react'
import { createRng } from '../lib/rng'

/**
 * A QR-looking pattern drawn from a seeded RNG. It is deliberately NOT a real,
 * scannable code: this demo never encodes anything a phone could act on.
 */
export function FakeQr({ seed, label, className = 'h-40 w-40' }: { seed: number; label: string; className?: string }) {
  const path = useMemo(() => {
    const N = 25
    const rng = createRng(seed)
    const finder = (x: number, y: number) => {
      const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7
      for (const [ox, oy] of [
        [0, 0],
        [N - 7, 0],
        [0, N - 7],
      ]) {
        if (inBox(ox, oy)) {
          const dx = x - ox
          const dy = y - oy
          const ring = dx === 0 || dx === 6 || dy === 0 || dy === 6
          const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4
          return ring || core ? 1 : 0
        }
        if (x >= ox - 1 && x <= ox + 7 && y >= oy - 1 && y <= oy + 7) return 0
      }
      return -1
    }
    let d = ''
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const f = finder(x, y)
        const on = f === -1 ? rng.chance(0.48) : f === 1
        if (on) d += `M${x} ${y}h1v1h-1z`
      }
    }
    return d
  }, [seed])

  return (
    <svg viewBox="-2 -2 29 29" role="img" aria-label={label} className={`rounded-xl bg-white ${className}`} shapeRendering="crispEdges">
      <path d={path} fill="#0b0a1f" />
    </svg>
  )
}
