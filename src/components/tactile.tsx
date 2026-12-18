/**
 * Pocket's tactile components: money that rolls, cards you can tilt, flip and swipe,
 * day-grouped lists whose new rows slide in, and the "sent" moment.
 *
 * On the web the motion is CSS (see TACTILE_CSS in lib/webTheme.ts) driven by dataSet
 * attributes, so React never re-renders per frame and only transform and opacity animate.
 * prefers-reduced-motion turns every duration to ~0. On iOS and Android the same
 * components render without the motion.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { useReducedMotion } from '@/store/hooks'
import { C, font, R, S, T, tabular } from '@/theme'
import { Icon } from './Icon'

const web = Platform.OS === 'web'
/** dataSet props on the web; nothing on device. */
export const ds = (data: Record<string, string>): object => (web ? { dataSet: data } : {})
type HostRef = React.ComponentRef<typeof View>
const hidden = { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const

/* ------------------------------------------------------------- rolling money */

const STRIP = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9'

/**
 * A formatted amount whose digits roll to their new value when it changes (tabular
 * figures, so nothing shifts sideways). Screen readers get the plain text.
 * `style` must set fontSize and lineHeight. `rollIn` rolls up from zero on mount.
 */
export function Rolling({ value, style, rollIn = false }: { value: string; style: StyleProp<TextStyle>; rollIn?: boolean }) {
  const flat = StyleSheet.flatten(style) ?? {}
  const lh = flat.lineHeight ?? Math.round((flat.fontSize ?? 16) * 1.2)
  const [start, setStart] = useState(rollIn && web ? value.replace(/\d/g, '0') : null)
  useEffect(() => {
    if (start === null) return
    // Two frames later, so the zeros have painted and the transition has something to run from.
    let id = requestAnimationFrame(() => (id = requestAnimationFrame(() => setStart(null))))
    return () => cancelAnimationFrame(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const chars = [...(start ?? value)]
  return (
    <View style={styles.rollRow}>
      <Text style={[style, styles.srOnly]}>{value}</Text>
      <View style={styles.rollRow} {...hidden}>
        {chars.map((ch, i) => {
          const fromRight = chars.length - 1 - i
          if (!/\d/.test(ch))
            return (
              <Text key={`c${fromRight}`} style={[style, { lineHeight: lh }]}>
                {ch}
              </Text>
            )
          return (
            <View key={`d${fromRight}`} style={{ height: lh, overflow: 'hidden' }}>
              <View {...ds({ roll: String(Math.min(fromRight, 8)) })} style={{ transform: [{ translateY: -Number(ch) * lh }] }}>
                <Text style={[style, { lineHeight: lh }]}>{STRIP}</Text>
              </View>
            </View>
          )
        })}
      </View>
    </View>
  )
}

/* ------------------------------------------------------------------- cards */

export type CardSkin = 'money' | 'bronze' | 'graphite'
const SKIN_BG: Record<CardSkin, string> = { money: '#0C3125', bronze: '#2C1F0B', graphite: '#1A1C1B' }
/** Payment-card proportions (ISO/IEC 7810 ID-1). */
export const CARD_RATIO = 1.586

/**
 * A physical-feeling card: lit gradient, soft shadow, a gentle 3D tilt that follows a fine
 * pointer (desktop only), and a spring flip to its back on tap or click. With reduced
 * motion it doesn't tilt and the faces crossfade instead of turning.
 */
export function TactileCard({
  skin,
  front,
  back,
  label,
  backLabel,
  style,
  onFlip,
}: {
  skin: CardSkin
  front: ReactNode
  back?: ReactNode
  /** Accessible name of the card button while the front shows (default: its text). */
  label?: string
  backLabel?: string
  style?: StyleProp<ViewStyle>
  onFlip?: (back: boolean) => void
}) {
  const [flipped, setFlipped] = useState(false)
  const reduced = useReducedMotion()
  const tiltRef = useRef<HostRef>(null)
  const bodyRef = useRef<HostRef>(null)
  const sheenRef = useRef<HostRef>(null)
  useTilt(tiltRef, bodyRef, sheenRef, !reduced)

  const turn = reduced || !web ? null : { transform: [{ rotateY: flipped ? '180deg' : '0deg' }] }
  const face = (isBack: boolean, children: ReactNode) => {
    const showing = isBack === flipped
    return (
      <View
        {...(showing ? {} : hidden)}
        style={[
          styles.face,
          { backgroundColor: SKIN_BG[skin] },
          isBack && !reduced && web ? { transform: [{ rotateY: '180deg' }] } : null,
          reduced || !web ? { opacity: showing ? 1 : 0 } : null,
        ]}
        {...ds({ card: skin, ...(reduced ? { faceFade: '' } : { face: '' }) })}
      >
        {children}
      </View>
    )
  }
  const body = (
    <View ref={bodyRef} {...ds({ tiltBody: '' })} style={styles.fill}>
      <View {...ds({ flip: '' })} style={[styles.fill, turn]}>
        {face(false, front)}
        {back ? face(true, back) : null}
      </View>
      <View style={styles.sheenClip} pointerEvents="none" {...hidden}>
        <View ref={sheenRef} {...ds({ sheen: '', sheenLayer: '' })} style={styles.sheen} />
      </View>
    </View>
  )
  return (
    <View ref={tiltRef} {...ds({ tilt: '' })} style={[{ aspectRatio: CARD_RATIO, width: '100%' }, style]}>
      {back ? (
        <Pressable
          onPress={() => {
            setFlipped((f) => !f)
            onFlip?.(!flipped)
          }}
          accessibilityRole="button"
          accessibilityLabel={flipped ? backLabel : label}
          accessibilityHint="Flips the card"
          style={styles.fill}
        >
          {body}
        </Pressable>
      ) : (
        body
      )}
    </View>
  )
}

/** Follow a fine pointer with a few degrees of tilt and a moving sheen; spring back on leave. */
function useTilt(outer: React.RefObject<HostRef | null>, body: React.RefObject<HostRef | null>, sheen: React.RefObject<HostRef | null>, enabled: boolean) {
  useEffect(() => {
    if (!web || !enabled || typeof window === 'undefined' || !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return
    const el = outer.current as unknown as HTMLElement | null
    const b = body.current as unknown as HTMLElement | null
    const sh = sheen.current as unknown as HTMLElement | null
    if (!el || !b) return
    let frame = 0
    let pending: { x: number; y: number } | null = null
    const apply = () => {
      frame = 0
      if (!pending) return
      const { x, y } = pending
      b.style.transform = `rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateZ(0)`
      if (sh) sh.style.transform = `translate(${(x * 30).toFixed(1)}%, ${(y * 30).toFixed(1)}%)`
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const r = el.getBoundingClientRect()
      pending = { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 }
      if (!frame) frame = requestAnimationFrame(apply)
    }
    const enter = () => {
      b.style.willChange = 'transform'
      b.style.transitionDuration = '180ms'
      if (sh) sh.style.transitionDuration = '180ms'
    }
    const leave = () => {
      pending = null
      b.style.transitionDuration = ''
      b.style.transform = ''
      if (sh) {
        sh.style.transitionDuration = ''
        sh.style.transform = ''
      }
    }
    const done = (e: TransitionEvent) => {
      if (e.target === b && !pending) b.style.willChange = ''
    }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointermove', move, { passive: true })
    el.addEventListener('pointerleave', leave)
    b.addEventListener('transitionend', done)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      b.removeEventListener('transitionend', done)
    }
  }, [outer, body, sheen, enabled])
}

/**
 * Cards in a stack you swipe through (scroll snapping, so it's the browser's own
 * gesture), with the next card peeking and dots to jump between them.
 */
export function CardStack({ cards }: { cards: { key: string; name: string; node: ReactNode }[] }) {
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState(0)
  const gap = S.md
  // Wide enough for two cards: show them side by side, no paging needed.
  const both = width >= 600 && cards.length === 2
  const slide = both ? (width - gap) / 2 : Math.max(0, width - 28)

  // Which card is in view: an IntersectionObserver on the web, momentum end on device.
  const host = useRef<HostRef>(null)
  useEffect(() => {
    if (!web || !width || typeof IntersectionObserver === 'undefined') return
    const root = (scroller.current as unknown as { getScrollableNode?: () => HTMLElement })?.getScrollableNode?.()
    const items = (host.current as unknown as HTMLElement | null)?.querySelectorAll('[data-slide]')
    if (!root || !items?.length) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.slide))
      },
      { root, threshold: 0.6 },
    )
    items.forEach((n) => io.observe(n))
    return () => io.disconnect()
  }, [width, cards.length])

  const go = (i: number) => {
    scroller.current?.scrollTo({ x: i * (slide + gap), animated: true })
    setActive(i)
  }

  // Until the first layout, hold the stack's final height (one card plus the dots), so nothing below it moves.
  if (!width)
    return (
      <View ref={host} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: S.sm }}>
        <View style={{ paddingRight: 28 }}>
          <View style={{ aspectRatio: CARD_RATIO }} />
        </View>
        <View style={styles.dotHit} />
      </View>
    )

  return (
    <View ref={host} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: S.sm }}>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        pagingEnabled={web}
        snapToInterval={web ? undefined : slide + gap}
        decelerationRate="fast"
        onMomentumScrollEnd={(e) => setActive(Math.round(e.nativeEvent.contentOffset.x / (slide + gap)))}
        contentContainerStyle={{ gap, paddingBottom: S.md }}
        style={{ marginBottom: -S.md }}
        accessibilityLabel="Your cards"
      >
        {cards.map((c, i) => (
          <View key={c.key} {...ds({ slide: String(i) })} style={{ width: slide }}>
            {c.node}
          </View>
        ))}
      </ScrollView>
      <View style={[styles.dots, both && { display: 'none' }]}>
        {cards.map((c, i) => (
          <Pressable key={c.key} onPress={() => go(i)} accessibilityRole="button" accessibilityLabel={`Show ${c.name}`} accessibilityState={{ selected: i === active }} aria-pressed={i === active} style={styles.dotHit}>
            <View style={[styles.dot, i === active && styles.dotOn]} />
          </Pressable>
        ))}
      </View>
    </View>
  )
}

/* ----------------------------------------------------------- grouped lists */

/** "Today", "Yesterday" or "Mon, Dec 15", for day headers. */
export function dayLabel(d: Date, now = new Date()) {
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((day(now) - day(d)) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) })
}

/** Group items (already newest first) by calendar day. */
export function groupByDay<T>(items: T[], when: (t: T) => string | number | Date) {
  const groups: { key: string; label: string; items: T[] }[] = []
  const now = new Date()
  for (const it of items) {
    const d = new Date(when(it))
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    const last = groups[groups.length - 1]
    if (last?.key === key) last.items.push(it)
    else groups.push({ key, label: dayLabel(d, now), items: [it] })
  }
  return groups
}

/**
 * A day header that sticks to the top of the scrolling list on the web. It's see-through
 * (so it sits on the card's lit gradient) until it's actually stuck, when it takes the
 * card's colour so rows slide under it. An IntersectionObserver flips a data attribute;
 * nothing re-renders.
 */
export function DayHeader({ label, right }: { label: string; right?: ReactNode }) {
  const sentinel = useRef<HostRef>(null)
  const header = useRef<HostRef>(null)
  useEffect(() => {
    const s = sentinel.current as unknown as HTMLElement | null
    const h = header.current as unknown as HTMLElement | null
    if (!web || !s || !h || typeof IntersectionObserver === 'undefined') return
    let root: HTMLElement | null = h.parentElement
    while (root && !/(auto|scroll)/.test(getComputedStyle(root).overflowY)) root = root.parentElement
    const io = new IntersectionObserver(
      ([e]) => {
        const stuck = !e.isIntersecting && !!e.rootBounds && e.boundingClientRect.top < e.rootBounds.top
        if (stuck) h.dataset.stuck = ''
        else delete h.dataset.stuck
      },
      { root, threshold: 0 },
    )
    io.observe(s)
    return () => io.disconnect()
  }, [])
  return (
    <>
      <View ref={sentinel} style={styles.sentinel} {...hidden} />
      <View ref={header} {...ds({ sticky: '' })} style={styles.dayHeader} accessibilityRole="header">
        <Text style={styles.dayText}>{label}</Text>
        {right}
      </View>
    </>
  )
}

/**
 * Ids that appeared after the first render, so only genuinely new rows slide in
 * (nothing animates on load or when filters change).
 */
export function useNewIds(ids: string[], resetKey?: unknown) {
  const seen = useRef<Set<string> | null>(null)
  const last = useRef(resetKey)
  const fresh = new Set<string>()
  if (seen.current === null || last.current !== resetKey) {
    seen.current = new Set(ids)
    last.current = resetKey
  } else for (const id of ids) if (!seen.current.has(id)) fresh.add(id)
  useEffect(() => {
    fresh.forEach((id) => seen.current?.add(id))
  })
  return fresh
}

/** Wrap a row so it slides in when it's new. */
export function EnterRow({ isNew, children }: { isNew: boolean; children: ReactNode }) {
  return <View {...(isNew ? ds({ enter: '' }) : {})}>{children}</View>
}

/* ---------------------------------------------------------- the sent moment */

/**
 * Pocket's signature moment, after money goes out: a check that springs in, two rings
 * and a burst of sparks, then the amount rolls up. Static with reduced motion.
 */
export function SentBurst({ amount, title, sub, color = C.up }: { amount: string; title: string; sub?: string; color?: string }) {
  const reduced = useReducedMotion()
  return (
    <View style={{ alignItems: 'center', gap: S.sm }} accessibilityRole="alert">
      <View style={styles.burst} {...hidden}>
        {!reduced && web ? (
          <>
            <View {...ds({ burstRing: '1' })} style={[styles.ring, { borderColor: color }]} />
            <View {...ds({ burstRing: '2' })} style={[styles.ring, { borderColor: color }]} />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <View key={i} style={styles.dotWrap}>
                <View {...ds({ burstDot: String(i) })} style={[styles.spark, { backgroundColor: color }]} />
              </View>
            ))}
          </>
        ) : null}
        <View {...ds({ burstCore: '' })} style={[styles.core, { borderColor: color }]}>
          <Icon name="check" size={36} color={color} strokeWidth={2.5} />
        </View>
      </View>
      <Rolling value={amount} style={styles.burstAmount} rollIn={!reduced} />
      <Text style={[T.h3, { textAlign: 'center' }]}>{title}</Text>
      {sub ? <Text style={[T.small, { textAlign: 'center' }]}>{sub}</Text> : null}
    </View>
  )
}

/** Fades a screen in when you move to it (not on the very first paint, so it never delays it). */
let firstScreen = true
export function useScreenFade(): object {
  const [fade] = useState(() => {
    const f = !firstScreen
    firstScreen = false
    return f
  })
  return fade ? ds({ fadein: '' }) : {}
}

const styles = StyleSheet.create({
  rollRow: { flexDirection: 'row', alignItems: 'flex-start' },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', left: 0, top: 0 },
  fill: { flex: 1, width: '100%', height: '100%' },
  face: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: R.xxl, padding: S.xl, justifyContent: 'space-between', overflow: 'hidden' },
  sheenClip: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: R.xxl, overflow: 'hidden' },
  sheen: { position: 'absolute', left: '-25%', top: '-25%', width: '150%', height: '150%', opacity: 0.9 },
  dots: { flexDirection: 'row', justifyContent: 'center' },
  dotHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.surface3 },
  dotOn: { width: 22, backgroundColor: C.textDim },
  sentinel: { height: 1, marginBottom: -1 },
  dayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: S.xs, paddingTop: S.md, paddingBottom: S.xs },
  dayText: { ...font('text', 600), color: C.muted, fontSize: 12, letterSpacing: 0.3, ...tabular },
  burst: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 2 },
  dotWrap: { position: 'absolute', width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  spark: { width: 7, height: 7, borderRadius: 4 },
  core: { width: 88, height: 88, borderRadius: 44, borderWidth: 2, backgroundColor: C.upSoft, alignItems: 'center', justifyContent: 'center' },
  burstAmount: { ...font('display', 700), color: C.text, fontSize: 36, lineHeight: 44, letterSpacing: -1, ...tabular },
})
