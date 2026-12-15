import Svg, { Path } from 'react-native-svg'
import { C } from '@/theme'
import { svgHidden } from './Icon'

/**
 * Pocket's mark: a pocket with a stitched hem and a rising line inside it. Drawn on a
 * 32 grid so it stays crisp at favicon size. `fill` swaps the colour (ochre in the demo).
 */
export function PocketMark({ size = 28, fill = C.accentHi, ink = '#08120D' }: { size?: number; fill?: string; ink?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" {...svgHidden}>
      <Path d="M7 5h18a2.5 2.5 0 0 1 2.5 2.5V16c0 6.35-5.15 11.5-11.5 11.5S4.5 22.35 4.5 16V7.5A2.5 2.5 0 0 1 7 5z" fill={fill} />
      <Path d="M4.5 10.5h23" stroke={ink} strokeOpacity={0.3} strokeWidth={1.4} strokeDasharray="2 2" />
      <Path d="M10 19.5l4-4 3 2.5 5-5.5" stroke={ink} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}
