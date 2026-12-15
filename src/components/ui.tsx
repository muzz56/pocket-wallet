import { router, usePathname } from 'expo-router'
import type { ReactNode } from 'react'
import {
  ActivityIndicator,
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
import { COIN } from '@/mock/market'
import type { AssetSymbol } from '@/mock/types'
import { C, R, S, T } from '@/theme'
import { useAccent } from './accent'
import { Icon, type IconName } from './Icon'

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
  const palette: Record<BtnVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: a.accent, fg: '#fff' },
    secondary: { bg: C.surface2, fg: C.text, border: C.lineStrong },
    ghost: { bg: 'transparent', fg: a.accentText },
    danger: { bg: '#e11d48', fg: '#fff' },
    success: { bg: '#10b981', fg: '#052e1e' },
  }
  const p = palette[variant]
  const off = disabled || busy
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: off ? C.surface3 : p.bg, borderColor: p.border ?? 'transparent', opacity: pressed ? 0.85 : hovered && !off ? 0.93 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={p.fg} /> : icon ? <Icon name={icon} size={small ? 15 : 18} color={off ? C.subtle : p.fg} /> : null}
      <Text style={[styles.btnText, small && { fontSize: 13 }, { color: off ? C.subtle : p.fg }]}>{label}</Text>
    </Pressable>
  )
}

export function IconBtn({ icon, label, onPress, color = C.text, size = 20, style }: { icon: IconName; label: string; onPress: () => void; color?: string; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: C.surface2 }, style]}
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
      {({ pressed }) => (
        <>
          <View style={[styles.tileIcon, pressed && { backgroundColor: C.surface3 }]}>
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
    <View style={[styles.card, style]}>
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
  const content = <View style={[padded && { paddingHorizontal: S.lg }, { paddingBottom: S.xxl, gap: S.lg }, style]}>{children}</View>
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
      {right ?? <View style={{ width: 36 }} />}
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
      style={[styles.chip, small && { paddingVertical: 5, paddingHorizontal: 10 }, selected ? { borderColor: a.accentHi, backgroundColor: a.accentSoft } : null]}
    >
      {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
      <Text style={[styles.chipText, selected && { color: C.text }]}>{label}</Text>
    </Pressable>
  )
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const a = useAccent()
  return (
    <View style={styles.segment} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            style={[styles.segmentItem, on && { backgroundColor: a.accent }]}
          >
            <Text style={[styles.segmentText, on && { color: '#fff' }]}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function Toggle({ value, onChange, label, hint }: { value: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const a = useAccent()
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <Text style={T.body}>{label}</Text>
        {hint ? <Text style={[T.small, { marginTop: 2 }]}>{hint}</Text> : null}
      </View>
      <View style={[styles.track, value && { backgroundColor: a.accentHi }]}>
        <View style={[styles.knob, value && { transform: [{ translateX: 18 }] }]} />
      </View>
    </Pressable>
  )
}

/* ---------------------------------------------------------- decorations */

export function DemoBanner() {
  return (
    <View style={styles.banner} accessibilityRole="text" accessibilityLabel="Demo. Simulated prices. No real trading or funds.">
      <View style={styles.bannerDot} />
      <Text style={styles.bannerText}>DEMO · simulated prices · no real trading or funds</Text>
    </View>
  )
}

export function DemoBadge() {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>● DEMO MONEY</Text>
    </View>
  )
}

const AVATAR_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#a855f7', '#06b6d4', '#84cc16']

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
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.36 }}>{initials(name)}</Text>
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
      <Text style={{ color, fontWeight: '800', fontSize: size * 0.38 }}>{label}</Text>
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
    muted: ['rgba(255,255,255,0.08)', C.textDim],
  } as const
  const [bg, fg] = map[tone]
  return (
    <View style={{ backgroundColor: bg, borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: 11, fontWeight: '700' }}>{text}</Text>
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
  btn: { minHeight: 48, borderRadius: R.lg, paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm, borderWidth: 1 },
  btnSmall: { minHeight: 34, borderRadius: R.md, paddingHorizontal: S.md },
  btnText: { fontSize: 15, fontWeight: '700' },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tile: { alignItems: 'center', gap: 6, flex: 1, minWidth: 56 },
  tileIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { color: C.textDim, fontSize: 12, fontWeight: '600' },
  card: { backgroundColor: C.surface, borderRadius: R.xl, borderWidth: 1, borderColor: C.line, padding: S.lg },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: S.md, gap: S.sm, flexWrap: 'wrap' },
  header: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.sm, paddingBottom: S.sm, backgroundColor: C.app },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.pill, paddingVertical: 7, paddingHorizontal: 12 },
  chipText: { color: C.muted, fontSize: 13, fontWeight: '600' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  segment: { flexDirection: 'row', backgroundColor: C.bg, borderRadius: R.md, padding: 3 },
  segmentItem: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: R.sm },
  segmentText: { color: C.muted, fontWeight: '700', fontSize: 13 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md },
  track: { width: 42, height: 24, borderRadius: 12, backgroundColor: C.surface3, padding: 3 },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
  banner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: 'rgba(252,211,77,0.1)', borderBottomWidth: 1, borderColor: 'rgba(252,211,77,0.25)', paddingVertical: 5, paddingHorizontal: S.md },
  bannerDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.warn },
  bannerText: { color: '#fde68a', fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  badge: { borderWidth: 1, borderColor: 'rgba(252,211,77,0.4)', backgroundColor: 'rgba(252,211,77,0.1)', borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: '#fde68a', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: S.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: C.lineStrong, borderRadius: R.lg, padding: S.lg },
})
