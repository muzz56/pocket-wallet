import { router, usePathname } from 'expo-router'
import { useId, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg'
import { COIN } from '@/mock/market'
import type { AssetSymbol } from '@/mock/types'
import { C, DEMO_ACCENT, font, R, S, T, tabular } from '@/theme'
import { useAccent } from './accent'
import { ds, useScreenFade } from './tactile'
import { Icon, svgHidden, type IconName } from './Icon'
import { PocketMark } from './PocketMark'

type PressState = { pressed: boolean; hovered?: boolean; focused?: boolean }
const isWeb = Platform.OS === 'web'

/* ------------------------------------------------------------------ text */

export function Txt({ style, variant = 'body', ...rest }: TextProps & { variant?: keyof typeof T }) {
  return <Text {...rest} style={[T[variant], style]} />
}

/* --------------------------------------------------------------- buttons */

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'

export function Btn({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  busy,
  style,
  small,
  accessibilityLabel,
}: {
  label: string
  onPress?: () => void
  variant?: BtnVariant
  icon?: IconName
  disabled?: boolean
  busy?: boolean
  style?: StyleProp<ViewStyle>
  small?: boolean
  accessibilityLabel?: string
}) {
  const a = useAccent()
  const palette: Record<BtnVariant, { bg: string; fg: string; border?: string; hover: string }> = {
    primary: { bg: a.accent, fg: a.onAccent, hover: a.accentPress },
    success: { bg: a.accent, fg: a.onAccent, hover: a.accentPress },
    secondary: { bg: C.surface2, fg: C.text, border: C.lineStrong, hover: C.surface3 },
    ghost: { bg: 'transparent', fg: a.accentText, hover: a.accentSoft },
    danger: { bg: C.danger, fg: C.onDanger, hover: C.dangerPress },
  }
  const p = palette[variant]
  const off = disabled || busy
  // The lip under the button (web): accent, neutral or danger; ghost buttons sit flat.
  const lip = off || variant === 'ghost' ? null : variant === 'secondary' ? 'neutral' : variant === 'danger' ? 'danger' : a === DEMO_ACCENT ? 'demo' : 'primary'
  return (
    <Pressable
      {...(lip ? ds({ press: lip }) : {})}
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      hitSlop={small ? 4 : 0}
      {...(small ? hitArea : {})}
      style={({ pressed, hovered }: PressState) => [
        styles.btn,
        small && styles.btnSmall,
        {
          backgroundColor: off ? C.surface2 : hovered || pressed ? p.hover : p.bg,
          borderColor: off ? C.line : (p.border ?? 'transparent'),
          ...(isWeb ? null : { transform: [{ scale: pressed && !off ? 0.98 : 1 }] }),
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={p.fg} /> : icon ? <Icon name={icon} size={small ? 16 : 18} color={off ? C.subtle : p.fg} strokeWidth={2} /> : null}
      <Text style={[styles.btnText, small && styles.btnTextSmall, { color: off ? C.subtle : p.fg }]}>{label}</Text>
    </Pressable>
  )
}

export function IconBtn({ icon, label, onPress, color = C.text, size = 20, style }: { icon: IconName; label: string; onPress: () => void; color?: string; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed, hovered }: PressState) => [styles.iconBtn, (hovered || pressed) && { backgroundColor: C.surface2 }, style]}
    >
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  )
}

/** Round action button with a caption (Buy / Sell / Send …). */
export function ActionTile({ icon, label, onPress, busy }: { icon: IconName; label: string; onPress: () => void; busy?: boolean }) {
  const a = useAccent()
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={label} style={styles.tile}>
      {({ pressed, hovered }: PressState) => (
        <>
          <View {...ds({ press: 'round', depth: 'raised' })} style={[styles.tileIcon, (pressed || hovered) && { borderColor: C.lineStrong }, !isWeb && pressed && { transform: [{ translateY: 2 }] }]}>
            {busy ? <ActivityIndicator color={a.accentText} /> : <Icon name={icon} size={20} color={a.accentText} />}
          </View>
          <Text style={styles.tileLabel}>{label}</Text>
        </>
      )}
    </Pressable>
  )
}

/* ------------------------------------------------------------ containers */

export function Card({ children, style, title, action }: { children: ReactNode; style?: StyleProp<ViewStyle>; title?: string; action?: ReactNode }) {
  return (
    <View {...ds({ depth: 'raised' })} style={[styles.card, style]}>
      {(title || action) && (
        <View style={styles.cardHead}>
          {title ? (
            <Text style={T.h2} accessibilityRole="header">
              {title}
            </Text>
          ) : (
            <View />
          )}
          {action}
        </View>
      )}
      {children}
    </View>
  )
}

export function Row({ children, style, gap = S.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
}

/** Scrollable screen body with safe-area padding. */
export function Screen({ children, scroll = true, padded = true, style }: { children: ReactNode; scroll?: boolean; padded?: boolean; style?: StyleProp<ViewStyle> }) {
  const fade = useScreenFade()
  const content = <View {...fade} style={[padded && { paddingHorizontal: S.lg }, { paddingBottom: S.xxl, gap: S.lg }, style]}>{children}</View>
  if (!scroll) return <View style={{ flex: 1, backgroundColor: C.app }}>{content}</View>
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.app }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      {content}
    </ScrollView>
  )
}

/** Header for pushed screens: back button + title. */
export function ScreenHeader({ title, right, onBack }: { title: string; right?: ReactNode; onBack?: () => void }) {
  const path = usePathname()
  const home = path.startsWith('/demo') ? '/demo' : '/'
  return (
    <View style={[styles.header, { paddingTop: S.sm }]}>
      <IconBtn icon="back" label="Back" onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace(home)))} />
      <Text style={[T.h2, { flex: 1 }]} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
      {right ?? <View style={{ width: 44 }} />}
    </View>
  )
}

/* ------------------------------------------------------------- controls */

export function Chip({ label, selected, onPress, color, small }: { label: string; selected: boolean; onPress: () => void; color?: string; small?: boolean }) {
  const a = useAccent()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      hitSlop={small ? 6 : 2}
      {...hitArea}
      style={({ hovered }: PressState) => [
        styles.chip,
        small && { minHeight: 32, paddingHorizontal: 12 },
        hovered && !selected && { backgroundColor: C.surface2 },
        selected ? { borderColor: a.accentHi, backgroundColor: a.accentSoft } : null,
      ]}
    >
      {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
      <Text style={[styles.chipText, selected && { color: a.accentText }]}>{label}</Text>
    </Pressable>
  )
}

/**
 * Segmented control: a quiet track with the selected option raised, so it reads as a
 * filter rather than a call to action. Sizes to its content unless `stretch`.
 */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  label,
  stretch,
}: {
  options: { value: V; label: string }[]
  value: V
  onChange: (v: V) => void
  label: string
  stretch?: boolean
}) {
  return (
    <View style={[styles.segment, stretch ? { alignSelf: 'stretch' } : { alignSelf: 'flex-start' }]} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            hitSlop={{ top: 4, bottom: 4 }}
            {...hitArea}
            style={({ hovered }: PressState) => [styles.segmentItem, stretch && { flex: 1 }, on ? styles.segmentOn : hovered && { backgroundColor: C.surface3 }]}
          >
            <Text style={[styles.segmentText, on && { color: C.text }]}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function Toggle({ value, onChange, label, hint }: { value: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const a = useAccent()
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} aria-checked={value} accessibilityLabel={label} style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <Text style={T.h3}>{label}</Text>
        {hint ? <Text style={[T.small, { marginTop: 2 }]}>{hint}</Text> : null}
      </View>
      <View style={[styles.track, value && { backgroundColor: a.accent }]}>
        <View {...ds({ knob: '' })} style={[styles.knob, { transform: [{ translateX: value ? 18 : 0 }] }]} />
      </View>
    </Pressable>
  )
}

/* ---------------------------------------------------------- simulation */

const HAZARD = '#E0A43A'

/** Diagonal hazard stripes, drawn in SVG so they match on every platform. */
export function Stripes({ height, opacity = 1 }: { height: number; opacity?: number }) {
  const id = `stripes${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <Svg width="100%" height={height} style={StyleSheet.absoluteFill} {...svgHidden}>
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" width={14} height={14} patternTransform="rotate(-45)">
          <Rect width={14} height={14} fill="#16120A" />
          <Line x1={0} y1={0} x2={0} y2={14} stroke={HAZARD} strokeWidth={14} strokeOpacity={opacity} />
        </Pattern>
      </Defs>
      <Rect width="100%" height={height} fill={`url(#${id})`} />
    </Svg>
  )
}

/** The striped band that marks every demo screen as a simulation with play money. */
export function DemoBanner({ compact }: { compact?: boolean }) {
  const h = compact ? 26 : 30
  return (
    <View style={[styles.band, { height: h }]} accessibilityRole="text" accessibilityLabel="Simulation. Fictional coins and money. No real trading or funds.">
      <Stripes height={h} opacity={0.9} />
      <View style={styles.bandLabel}>
        <Text style={styles.bandText} numberOfLines={1}>
          SIMULATION
        </Text>
        <Text style={styles.bandSub} numberOfLines={1}>
          {compact ? 'play money' : 'fictional coins & money · no real funds'}
        </Text>
      </View>
    </View>
  )
}

/** Props that pin a subtree to the dark palette on the web (the demo is always dark). */
export const darkScope: object = Platform.OS === 'web' ? { dataSet: { theme: 'dark' } } : {}
/** Web: grows a compact control's tap area to 44px tall with an invisible ::after (see webTheme), without changing how it looks. */
export const hitArea: object = Platform.OS === 'web' ? { dataSet: { hit: '' } } : {}

/** The way into the demo from the tracker: a dark, striped card so it never reads as part of your real portfolio. */
export function DemoEntry({ onPress, style }: { onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      {...darkScope}
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel="Simulation: Wallet & merchant demo. Fictional coins and play money. Nothing there touches your portfolio."
      style={({ hovered, pressed }: PressState) => [styles.demoEntry, (hovered || pressed) && { borderColor: 'rgba(224,164,58,0.7)' }, style]}
    >
      <View style={{ height: 8, overflow: 'hidden' }}>
        <Stripes height={8} opacity={0.9} />
      </View>
      <View style={{ padding: S.md, gap: 4 }}>
        <Row gap={6}>
          <PocketMark size={16} fill={HAZARD} />
          <Text style={styles.bandText}>SIMULATION</Text>
        </Row>
        <Text style={[T.h3, { color: '#F3EBDD' }]}>Wallet & merchant demo</Text>
        <Text style={[T.tiny, { color: '#B9AE9A' }]}>Fictional coins and play money. Nothing there touches your portfolio.</Text>
      </View>
    </Pressable>
  )
}

export function DemoBadge() {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>PLAY MONEY</Text>
    </View>
  )
}

/* ---------------------------------------------------------- decorations */

const AVATAR_COLORS = ['#2F78C4', '#0E8F7E', '#B86E14', '#B4426F', '#4F7F22', '#23859C', '#A4553A', '#6E7A2A']

export function initials(name: string) {
  return name
    .replace(/[^A-Za-z ]/g, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
}

export function Avatar({ name, hue, size = 40 }: { name: string; hue?: number; size?: number }) {
  let h = hue ?? 0
  if (hue === undefined) for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: AVATAR_COLORS[h % AVATAR_COLORS.length], alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={[font('text', 600), { color: '#fff', fontSize: size * 0.36 }]}>{initials(name)}</Text>
    </View>
  )
}

export function CoinIcon({ symbol, size = 40 }: { symbol: AssetSymbol | 'USD'; size?: number }) {
  const color = symbol === 'USD' ? '#22c55e' : COIN[symbol].color
  const label = symbol === 'USD' ? '$' : symbol === 'PUSD' ? 'p$' : symbol[0]
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + '33', borderWidth: 1.5, borderColor: color, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={[font('display', 800), { color, fontSize: size * 0.38 }]}>{label}</Text>
    </View>
  )
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: C.lineStrong }, style]} />
}

export function Pill({ text, tone }: { text: string; tone: 'up' | 'down' | 'warn' | 'info' | 'muted' }) {
  const map = {
    up: [C.upSoft, C.up],
    down: [C.downSoft, C.down],
    warn: [C.warnSoft, C.warn],
    info: [C.infoSoft, C.info],
    muted: [C.surface3, C.textDim],
  } as const
  const [bg, fg] = map[tone]
  return (
    <View style={{ backgroundColor: bg, borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={[font('text', 600), { color: fg, fontSize: 12 }]}>{text}</Text>
    </View>
  )
}

export function Empty({ text }: { text: string }) {
  return (
    <View style={styles.empty}>
      <Icon name="info" size={16} color={C.muted} />
      <Text style={[T.small, { flex: 1 }]}>{text}</Text>
    </View>
  )
}

export function Pressy(props: PressableProps & { style?: StyleProp<ViewStyle> }) {
  const { style, ...rest } = props
  return <Pressable {...rest} style={({ pressed }) => [style, pressed && { opacity: 0.75 }]} />
}

export const textStyles = StyleSheet.create({ up: { color: C.up } as TextStyle, down: { color: C.down } as TextStyle })

const styles = StyleSheet.create({
  btn: { minHeight: 52, borderRadius: R.lg - 2, paddingHorizontal: S.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm, borderWidth: 1 },
  btnSmall: { minHeight: 38, borderRadius: R.md, paddingHorizontal: S.md + 2 },
  btnText: { ...font('text', 700), fontSize: 15, letterSpacing: 0.1 },
  btnTextSmall: { fontSize: 13 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  tile: { alignItems: 'center', gap: S.sm, flex: 1, minWidth: 60 },
  tileIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { ...font('text', 600), color: C.textDim, fontSize: 12 },
  card: { backgroundColor: C.surface, borderRadius: R.xl, borderWidth: 1, borderColor: C.line, padding: S.lg },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: S.md, gap: S.sm, flexWrap: 'wrap' },
  header: { flexDirection: 'row', alignItems: 'center', gap: S.xs, paddingHorizontal: S.xs, paddingBottom: S.sm, backgroundColor: C.app },
  chip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 44, gap: 6, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.pill, minHeight: 36, paddingHorizontal: 14 },
  chipText: { ...font('text', 500), color: C.muted, fontSize: 13 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  segment: { flexDirection: 'row', backgroundColor: C.surface2, borderRadius: R.sm + 2, padding: 3, borderWidth: 1, borderColor: C.line },
  segmentItem: { minHeight: 30, minWidth: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: R.sm - 1 },
  segmentOn: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong },
  segmentText: { ...font('text', 600), color: C.muted, fontSize: 13, ...tabular },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, minHeight: 44 },
  track: { width: 42, height: 24, borderRadius: 12, backgroundColor: C.surface3, padding: 3 },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
  band: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  bandLabel: { flexDirection: 'row', alignItems: 'baseline', gap: 6, backgroundColor: '#16120A', borderRadius: R.xs, paddingHorizontal: 10, paddingVertical: 2 },
  bandText: { ...font('text', 700), color: HAZARD, fontSize: 11, letterSpacing: 1.2 },
  bandSub: { ...font('text', 500), color: '#E8D3A8', fontSize: 11 },
  badge: { borderWidth: 1, borderColor: 'rgba(224,164,58,0.5)', backgroundColor: 'rgba(224,164,58,0.12)', borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { ...font('text', 700), color: '#F5CD82', fontSize: 10, letterSpacing: 0.8 },
  demoEntry: { backgroundColor: '#14110B', borderRadius: R.lg, borderWidth: 1, borderColor: 'rgba(224,164,58,0.35)', overflow: 'hidden' },
  empty: { flexDirection: 'row', alignItems: 'center', gap: S.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: C.lineStrong, borderRadius: R.md, padding: S.lg },
})
