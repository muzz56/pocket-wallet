import { useMemo } from 'react'
import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { createRng } from '@/lib/rng'

/**
 * A QR-looking pattern drawn from a seeded RNG, used for the café's counter
 * code. It is deliberately NOT scannable.
 */
export function FakeQr({ seed, label, size = 150 }: { seed: number; label: string; size?: number }) {
  const d = useMemo(() => {
    const N = 25
    const rng = createRng(seed)
    const finder = (x: number, y: number) => {
      for (const [ox, oy] of [
        [0, 0],
        [N - 7, 0],
        [0, N - 7],
      ]) {
        if (x >= ox && x < ox + 7 && y >= oy && y < oy + 7) {
          const dx = x - ox
          const dy = y - oy
          return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) ? 1 : 0
        }
        if (x >= ox - 1 && x <= ox + 7 && y >= oy - 1 && y <= oy + 7) return 0
      }
      return -1
    }
    let out = ''
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const f = finder(x, y)
        if (f === -1 ? rng.chance(0.48) : f === 1) out += `M${x} ${y}h1v1h-1z`
      }
    return out
  }, [seed])
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ backgroundColor: '#fff', borderRadius: 12, padding: 8 }}>
      <Svg width={size} height={size} viewBox="0 0 25 25">
        <Path d={d} fill="#0b0a1f" />
      </Svg>
    </View>
  )
}
