import { useMemo, useState } from 'react'
import { svgHidden } from '@/components/Icon'
import { Platform, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native'
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg'
import { C, font, R, T, tabular } from '@/theme'

/** SVG text doesn't inherit the page font, so name it. */
const SVG_FONT = Platform.OS === 'web' ? '"IBM Plex Sans", system-ui, sans-serif' : 'IBMPlexSans_400Regular'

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
      <Path d={d} stroke={color} strokeWidth={1.75} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

/* ------------------------------------------------------------ axis maths */

/** A round step (1, 2, 2.5 or 5 × 10ⁿ) giving about `target` intervals over `span`. */
function niceStep(span: number, target: number) {
  const raw = span / Math.max(1, target)
  const mag = 10 ** Math.floor(Math.log10(raw))
  const n = raw / mag
  const f = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10
  return f * mag
}

/** Round-number ticks covering [min, max]. */
export function niceTicks(min: number, max: number, target = 4) {
  if (max === min) max = min + (Math.abs(min) || 1) * 0.02
  const step = niceStep(max - min, target)
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toPrecision(12)))
  return { lo, hi, ticks }
}

/* ------------------------------------------------------------ area chart */

export interface AreaChartProps {
  values: number[]
  height?: number
  color?: string
  /** Text for the tooltip of point i. */
  label: (i: number) => string
  format: (v: number) => string
  /** Show a y axis with round-number ticks and x labels at a few points. */
  axes?: boolean
  xTick?: (i: number) => string
  /** Formatter for y-axis ticks (defaults to format). */
  axisFormat?: (v: number) => string
  accessibilityLabel: string
  onScrub?: (i: number | null) => void
  /** With axes, start the y axis at zero. Off by default: the range is what matters for prices and balances. */
  zeroBase?: boolean
}

/**
 * Hand-rolled SVG area chart. Drag, hover (web) or use the arrow keys when focused to
 * read a point: a crosshair and tooltip follow it.
 */
export function AreaChart({ values, height = 200, color = C.accentHi, label, format, axes = false, xTick, axisFormat, accessibilityLabel, onScrub, zeroBase = false }: AreaChartProps) {
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState<number | null>(null)

  const scale = useMemo(() => {
    if (values.length < 2) return null
    let min = Math.min(...values)
    const max = Math.max(...values)
    if (zeroBase) min = Math.min(0, min)
    if (!axes) {
      const pad = (max - min || 1) * 0.08
      return { lo: min - pad, hi: max + pad, ticks: [] as number[] }
    }
    return niceTicks(min, max, height < 180 ? 3 : 4)
  }, [values, axes, zeroBase, height])

  const fmtAxis = axisFormat ?? format
  const tickLabels = scale?.ticks.map((t) => fmtAxis(t)) ?? []
  const padL = axes ? Math.ceil(Math.max(...tickLabels.map((s) => s.length), 3) * 6.6) + 12 : 0
  const padB = axes ? 24 : 0
  const padT = axes ? 8 : 6
  const padR = 6
  const plotW = Math.max(0, width - padL - padR)
  const plotH = height - padB - padT

  const geom = useMemo(() => {
    if (!scale || plotW <= 0) return null
    const { lo, hi } = scale
    const x = (i: number) => padL + (i / (values.length - 1)) * plotW
    const y = (v: number) => padT + (1 - (v - lo) / (hi - lo || 1)) * plotH
    let line = ''
    values.forEach((v, i) => (line += `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`))
    const area = `${line}L${x(values.length - 1).toFixed(1)} ${padT + plotH}L${padL} ${padT + plotH}Z`
    return { x, y, line, area }
  }, [scale, values, plotW, plotH, padL, padT])

  const set = (i: number | null) => {
    if (i === active) return // pointer moves within the same point: skip a page re-render
    setActive(i)
    onScrub?.(i)
  }
  const pick = (locX: number) => {
    if (!geom || values.length < 2) return
    const i = Math.round(((locX - padL) / plotW) * (values.length - 1))
    set(Math.max(0, Math.min(values.length - 1, i)))
  }

  const responder = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => true,
    onResponderGrant: (e: GestureResponderEvent) => pick(e.nativeEvent.locationX),
    onResponderMove: (e: GestureResponderEvent) => pick(e.nativeEvent.locationX),
    onResponderRelease: () => set(null),
    onResponderTerminate: () => set(null),
  }
  const web =
    Platform.OS === 'web'
      ? {
          onPointerMove: (e: { nativeEvent: { offsetX?: number; locationX?: number } }) => pick(e.nativeEvent.offsetX ?? e.nativeEvent.locationX ?? 0),
          onPointerLeave: () => set(null),
          focusable: true,
          onKeyDown: (e: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
            const k = e.nativeEvent.key
            const n = values.length
            if (k === 'ArrowLeft' || k === 'ArrowRight') {
              e.preventDefault?.()
              const step = Math.max(1, Math.round(n / 40))
              const cur = active ?? n - 1
              set(Math.max(0, Math.min(n - 1, cur + (k === 'ArrowRight' ? step : -step))))
            } else if (k === 'Home') set(0)
            else if (k === 'End') set(n - 1)
            else if (k === 'Escape') set(null)
          },
          onBlur: () => set(null),
        }
      : {}

  const last = values.length - 1
  const tip = active !== null && geom ? { x: geom.x(active), y: geom.y(values[active]) } : null
  const TIP_W = 150
  const tipLeft = tip ? Math.min(Math.max(tip.x - TIP_W / 2, 0), Math.max(0, width - TIP_W)) : 0
  const gradId = useMemo(() => `g${Math.random().toString(36).slice(2, 8)}`, [])
  const xCount = width < 420 ? 3 : width < 700 ? 4 : 5

  return (
    <View
      style={{ height }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={Platform.OS === 'web' ? 'Use the left and right arrow keys to read values.' : 'Drag to read values.'}
      {...responder}
      {...(web as object)}
    >
      {geom && scale && width > 0 && (
        <Svg width={width} height={height} pointerEvents="none" {...svgHidden}>
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.22} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {scale.ticks.map((t, i) => (
            <G key={t}>
              <Line x1={padL} x2={width - padR} y1={geom.y(t)} y2={geom.y(t)} stroke={i === 0 ? C.lineStrong : C.grid} strokeWidth={1} />
              <SvgText x={padL - 10} y={geom.y(t) + 4} fill={C.subtle} fontSize={11} fontFamily={SVG_FONT} textAnchor="end">
                {tickLabels[i]}
              </SvgText>
            </G>
          ))}
          {axes && xTick
            ? Array.from({ length: xCount }, (_, k) => k / (xCount - 1)).map((f) => {
                const i = Math.round(f * last)
                return (
                  <SvgText key={f} x={geom.x(i)} y={height - 6} fill={C.subtle} fontSize={11} fontFamily={SVG_FONT} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}>
                    {xTick(i)}
                  </SvgText>
                )
              })
            : null}
          <Path d={geom.area} fill={`url(#${gradId})`} />
          <Path d={geom.line} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {!tip ? <Circle cx={geom.x(last)} cy={geom.y(values[last])} r={4} fill={color} stroke={C.surface} strokeWidth={2} /> : null}
          {tip && (
            <G>
              <Line x1={tip.x} x2={tip.x} y1={padT} y2={padT + plotH} stroke={C.muted} strokeOpacity={0.6} strokeWidth={1} />
              <Circle cx={tip.x} cy={tip.y} r={5} fill={color} stroke={C.surface} strokeWidth={2} />
            </G>
          )}
        </Svg>
      )}
      {tip && active !== null && (
        <View pointerEvents="none" style={[styles.tip, { left: tipLeft, width: TIP_W }]}>
          <Text style={styles.tipValue} numberOfLines={1}>
            {format(values[active])}
          </Text>
          <Text style={styles.tipLabel} numberOfLines={1}>
            {label(active)}
          </Text>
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
  // A 2px gap between slices, measured along the ring.
  const gap = 1 / r
  let angle = -Math.PI / 2
  const shown = slices.filter((s) => s.value > 0)
  const arcs = shown.map((s) => {
    const sweep = (s.value / total) * Math.PI * 2
    const g = shown.length > 1 && sweep > gap * 3 ? gap : 0
    const a0 = angle + g
    const a1 = angle + sweep - g
    angle += sweep
    const large = a1 - a0 > Math.PI ? 1 : 0
    const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cx + r * Math.sin(a)).toFixed(2)}`
    // A lone full ring needs two arcs; an SVG arc can't start and end at the same point.
    const d = shown.length === 1 ? `M${p(-Math.PI / 2)}A${r} ${r} 0 1 1 ${p(Math.PI / 2)}A${r} ${r} 0 1 1 ${p(-Math.PI / 2)}` : `M${p(a0)}A${r} ${r} 0 ${large} 1 ${p(a1)}`
    return { key: s.key, color: s.color, d }
  })
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} {...svgHidden}>
        <Circle cx={cx} cy={cx} r={r} stroke={C.surface2} strokeWidth={thickness} fill="none" />
        {arcs.map((a) => (
          <Path key={a.key} d={a.d} stroke={a.color} strokeWidth={thickness} fill="none" strokeLinecap="butt" />
        ))}
      </Svg>
      {center ? <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{center}</View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  tip: {
    position: 'absolute',
    top: -4,
    backgroundColor: C.tooltip,
    borderColor: C.lineStrong,
    borderWidth: 1,
    borderRadius: R.sm,
    paddingVertical: 6,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  tipValue: { ...font('text', 600), color: C.text, fontSize: 13, ...tabular },
  tipLabel: { ...T.tiny, marginTop: 1 },
})
