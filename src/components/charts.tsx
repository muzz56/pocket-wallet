import { useMemo, useState } from 'react'
import { svgHidden } from '@/components/Icon'
import { Platform, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native'
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg'
import { C, tabular } from '@/theme'

/** SVG text does not inherit the page font on the web. */
const SVG_FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' : undefined

/* ------------------------------------------------------------- sparkline */

export function Sparkline({ values, color, width = 72, height = 28 }: { values: number[]; color: string; width?: number; height?: number }) {
  const d = useMemo(() => {
    if (values.length < 2) return ''
    // Downsample long series so the path stays light.
    const step = Math.max(1, Math.floor(values.length / 48))
    const pts = values.filter((_, i) => i % step === 0 || i === values.length - 1)
    const min = Math.min(...pts)
    const max = Math.max(...pts)
    const span = max - min || 1
    return pts.map((v, i) => `${i ? 'L' : 'M'}${((i / (pts.length - 1)) * width).toFixed(1)} ${(2 + (1 - (v - min) / span) * (height - 4)).toFixed(1)}`).join('')
  }, [values, width, height])
  return (
    <Svg width={width} height={height} {...svgHidden}>
      <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

/* ------------------------------------------------------------ area chart */

export interface AreaChartProps {
  values: number[]
  height?: number
  color?: string
  /** Text for the tooltip of point i. */
  label: (i: number) => string
  format: (v: number) => string
  /** Show a y axis with three ticks and x labels at a few points. */
  axes?: boolean
  xTick?: (i: number) => string
  /** Formatter for y-axis ticks (defaults to format). */
  axisFormat?: (v: number) => string
  accessibilityLabel: string
  onScrub?: (i: number | null) => void
  /** With axes, start the y axis at zero (totals). Off for prices, where the range matters. */
  zeroBase?: boolean
}

/**
 * Hand-rolled SVG area chart. Drag (or hover on the web) to scrub: a crosshair
 * and tooltip follow the nearest point.
 */
export function AreaChart({ values, height = 200, color = C.accentHi, label, format, axes = false, xTick, axisFormat, accessibilityLabel, onScrub, zeroBase = true }: AreaChartProps) {
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState<number | null>(null)
  const padL = axes ? 64 : 0
  const padB = axes ? 22 : 0
  const padT = 10
  const plotW = Math.max(0, width - padL - 4)
  const plotH = height - padB - padT

  const geom = useMemo(() => {
    if (values.length < 2 || plotW <= 0) return null
    let min = Math.min(...values)
    let max = Math.max(...values)
    if (axes && zeroBase) min = Math.min(0, min)
    if (max === min) max = min + 1
    const pad = axes && zeroBase ? 0 : (max - min) * 0.08
    min -= pad
    max += pad
    const x = (i: number) => padL + (i / (values.length - 1)) * plotW
    const y = (v: number) => padT + (1 - (v - min) / (max - min)) * plotH
    let line = ''
    values.forEach((v, i) => (line += `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`))
    const area = `${line}L${x(values.length - 1).toFixed(1)} ${padT + plotH}L${padL} ${padT + plotH}Z`
    const ticks = axes ? [min, (min + max) / 2, max] : []
    return { x, y, line, area, ticks, min, max }
  }, [values, plotW, plotH, padL, axes, zeroBase])

  const pick = (locX: number) => {
    if (!geom || values.length < 2) return
    const i = Math.round(((locX - padL) / plotW) * (values.length - 1))
    const clamped = Math.max(0, Math.min(values.length - 1, i))
    setActive(clamped)
    onScrub?.(clamped)
  }
  const clear = () => {
    setActive(null)
    onScrub?.(null)
  }

  const responder = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => true,
    onResponderGrant: (e: GestureResponderEvent) => pick(e.nativeEvent.locationX),
    onResponderMove: (e: GestureResponderEvent) => pick(e.nativeEvent.locationX),
    onResponderRelease: clear,
    onResponderTerminate: clear,
  }
  const hover =
    Platform.OS === 'web'
      ? {
          onPointerMove: (e: { nativeEvent: { offsetX?: number; locationX?: number } }) => pick(e.nativeEvent.offsetX ?? e.nativeEvent.locationX ?? 0),
          onPointerLeave: clear,
        }
      : {}

  const tip = active !== null && geom ? { x: geom.x(active), y: geom.y(values[active]) } : null
  const tipLeft = tip ? Math.min(Math.max(tip.x - 70, 0), Math.max(0, width - 140)) : 0
  const gradId = useMemo(() => `g${Math.random().toString(36).slice(2, 8)}`, [])

  return (
    <View
      style={{ height }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      {...responder}
      {...(hover as object)}
    >
      {geom && width > 0 && (
        <Svg width={width} height={height} pointerEvents="none">
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.4} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {geom.ticks.map((t, i) => (
            <G key={i}>
              <Line x1={padL} x2={width - 4} y1={geom.y(t)} y2={geom.y(t)} stroke="rgba(255,255,255,0.07)" />
              <SvgText x={padL - 8} y={geom.y(t) + 4} fill={C.muted} fontSize={11} fontFamily={SVG_FONT} textAnchor="end">
                {(axisFormat ?? format)(t)}
              </SvgText>
            </G>
          ))}
          {axes && xTick
            ? (width < 520 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((f) => {
                const i = Math.round(f * (values.length - 1))
                return (
                  <SvgText key={f} x={geom.x(i)} y={height - 6} fill={C.muted} fontSize={11} fontFamily={SVG_FONT} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}>
                    {xTick(i)}
                  </SvgText>
                )
              })
            : null}
          <Path d={geom.area} fill={`url(#${gradId})`} />
          <Path d={geom.line} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" />
          {tip && (
            <G>
              <Line x1={tip.x} x2={tip.x} y1={padT} y2={padT + plotH} stroke="#c7d2fe" strokeDasharray="3 3" />
              <Circle cx={tip.x} cy={tip.y} r={5} fill="#e0e7ff" stroke={C.bg} strokeWidth={2} />
            </G>
          )}
        </Svg>
      )}
      {tip && active !== null && (
        <View pointerEvents="none" style={[styles.tip, { left: tipLeft }]}>
          <Text style={[styles.tipValue, tabular]}>{format(values[active])}</Text>
          <Text style={styles.tipLabel}>{label(active)}</Text>
        </View>
      )}
    </View>
  )
}

/* ----------------------------------------------------------------- donut */

export function Donut({ slices, size = 132, thickness = 16, center }: { slices: { key: string; value: number; color: string }[]; size?: number; thickness?: number; center?: React.ReactNode }) {
  const total = slices.reduce((s, x) => s + x.value, 0)
  const r = size / 2 - thickness / 2
  const cx = size / 2
  const gap = 0.025
  let angle = -Math.PI / 2
  const arcs = slices
    .filter((s) => s.value > 0)
    .map((s) => {
      const sweep = (s.value / total) * Math.PI * 2
      const a0 = angle + (sweep > gap * 2 ? gap : 0)
      const a1 = angle + sweep - (sweep > gap * 2 ? gap : 0)
      angle += sweep
      const large = a1 - a0 > Math.PI ? 1 : 0
      const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cx + r * Math.sin(a)).toFixed(2)}`
      return { key: s.key, color: s.color, d: `M${p(a0)}A${r} ${r} 0 ${large} 1 ${p(a1)}` }
    })
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} {...svgHidden}>
        {arcs.map((a) => (
          <Path key={a.key} d={a.d} stroke={a.color} strokeWidth={thickness} fill="none" strokeLinecap="butt" />
        ))}
      </Svg>
      {center ? <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{center}</View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  tip: { position: 'absolute', top: 0, width: 140, backgroundColor: 'rgba(7,6,26,0.92)', borderColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 },
  tipValue: { color: '#e0e7ff', fontWeight: '700', fontSize: 13 },
  tipLabel: { color: C.muted, fontSize: 11, marginTop: 1 },
})
