import { createSelector } from '@reduxjs/toolkit'
import { createElement, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { Icon } from '@/components/Icon'
import { PocketMark } from '@/components/PocketMark'
import { useScreenFade } from '@/components/tactile'
import { hitArea, ScreenHeader } from '@/components/ui'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppSelector, useIsWideWeb, useNow } from '@/store/hooks'
import type { RootState } from '@/store'
import { C, font, R, S, T, tabular } from '@/theme'
import { FALLBACK_FX } from './calc'
import { cooldownLeft } from './cg'
import { cgApi, useFxQuery, useMarketsQuery, useSearchQuery } from './cgApi'
import { ago, MASK, money } from './format'
import { trackedIds } from './portfolioSlice'
import type { CoinRef, Currency, Market, SearchCoin } from './types'

/* ------------------------------------------------------------------ data hooks */

const selectTrackedIds = createSelector(
  [(s: RootState) => s.portfolio.lots, (s: RootState) => s.portfolio.watchlist, (s: RootState) => s.portfolio.alerts],
  (lots, watchlist, alerts) => trackedIds({ lots, watchlist, alerts }),
)

/** Live prices for every coin in the portfolio, watchlist and alerts: one request, refreshed every 2 minutes while visible. */
export function useTrackedMarkets() {
  const ids = useAppSelector(selectTrackedIds)
  const q = useMarketsQuery(ids, { skip: ids.length === 0, pollingInterval: 120_000, skipPollingIfUnfocused: true })
  const map = useMemo(() => new Map((q.data?.data ?? []).map((m) => [m.id, m])), [q.data])
  return { ids, map, at: q.data?.at ?? null, stale: q.data?.stale ?? false, isLoading: q.isLoading, error: q.error, refetch: q.refetch }
}

/** Market data for one coin: from the tracked set or the top-50 cache, else its own request. */
export function useCoinMarket(id: string) {
  const tracked = useTrackedMarkets()
  const fromTop = useAppSelector((s) => cgApi.endpoints.topMarkets.select()(s).data?.data.find((m) => m.id === id))
  const found = tracked.map.get(id) ?? fromTop
  const own = useMarketsQuery([id], { skip: !!found || !id })
  return found ?? own.data?.data[0]
}

const selectNeedsFx = (s: RootState) =>
  s.portfolio.prefs.currency !== 'usd' || s.portfolio.lots.some((l) => l.currency !== 'usd') || s.portfolio.alerts.some((a) => a.currency !== 'usd')

/** Exchange rates, fetched only when something is not in US dollars (`also`: a currency a form is using). */
export function useFx(also?: Currency) {
  const needed = useAppSelector(selectNeedsFx) || (!!also && also !== 'usd')
  const { data } = useFxQuery(undefined, { pollingInterval: 6 * 60 * 60 * 1000, skip: !needed })
  return { fx: data ?? FALLBACK_FX, live: !!data }
}

/** Display currency, privacy mode and a formatter that respects both. */
export function useDisplay() {
  const cur = useAppSelector((s) => s.portfolio.prefs.currency)
  const hide = useAppSelector((s) => s.portfolio.prefs.hideBalances)
  const { fx, live } = useFx()
  const fmt = (v: number | null | undefined, opts: { sign?: boolean; compact?: boolean; price?: boolean; always?: boolean } = {}) =>
    v === null || v === undefined ? '—' : hide && !opts.always ? MASK : money(v, cur, opts)
  /** Convert a USD figure from CoinGecko into the display currency. */
  const fromUsd = (v: number) => v * fx[cur]
  return { cur, hide, fx, fxLive: live, fmt, fromUsd }
}

/* ------------------------------------------------------------------ layout bits */

export function Page({ children, maxWidth = 760 }: { children: ReactNode; maxWidth?: number }) {
  const insets = useSafeAreaInsets()
  const fade = useScreenFade()
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.app }}
      contentContainerStyle={{ padding: S.lg, paddingTop: S.lg + insets.top, paddingBottom: S.xxl + 8 }}
      keyboardShouldPersistTaps="handled"
    >
      <View {...fade} style={{ width: '100%', maxWidth, alignSelf: 'center', gap: S.lg }}>
        {children}
      </View>
    </ScrollView>
  )
}

/**
 * Width of a Page's column, worked out from the window so the first render
 * already has the right layout (measuring with onLayout made it jump).
 */
export function usePageWidth(maxWidth: number) {
  const { width } = useWindowDimensions()
  const wide = useIsWideWeb()
  return Math.min(maxWidth, width - (wide ? 256 : 0) - S.lg * 2)
}

/** A pushed screen (coin, lot, alert, CSV): back button and title above the page column. */
export function SubPage({ title, right, children, maxWidth = 760 }: { title: string; right?: ReactNode; children: ReactNode; maxWidth?: number }) {
  return (
    <Page maxWidth={maxWidth}>
      <View style={{ marginHorizontal: -S.sm, marginTop: -S.md, marginBottom: -S.sm }}>
        <ScreenHeader title={title} right={right} />
      </View>
      {children}
    </Page>
  )
}

export function PageTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
      <View style={{ flex: 1 }}>
        <Text style={T.h1} accessibilityRole="header" aria-level={1}>
          {title}
        </Text>
        {sub ? <Text style={[T.small, { marginTop: 2 }]}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  )
}

export { PocketMark }

/** Mark plus wordmark. */
export function Wordmark({ size = 28, fill, sub }: { size?: number; fill?: string; sub?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }} accessible accessibilityLabel={sub ? `Pocket ${sub}` : 'Pocket'}>
      <PocketMark size={size} fill={fill} />
      <View>
        <Text style={{ ...font('display', 800), color: C.text, fontSize: size * 0.68, letterSpacing: -0.5, lineHeight: size * 0.8 }}>Pocket</Text>
        {sub ? <Text style={[T.tiny, { marginTop: 1 }]}>{sub}</Text> : null}
      </View>
    </View>
  )
}

/** @deprecated use PocketMark */
export const TrackerLogo = PocketMark

/** Coin logo from CoinGecko, with a lettered fallback while it loads or if it fails. */
export function CoinLogo({ coin, size = 36 }: { coin: Pick<CoinRef, 'symbol' | 'image'>; size?: number }) {
  const [failed, setFailed] = useState(false)
  if (coin.image && !failed && Platform.OS === 'web')
    // A plain <img>: fixed size, lazy, decoded off the main thread, and the
    // 50px CoinGecko rendition when it is tiny; larger logos keep the sharp 250px one.
    return createElement('img', {
      src: size <= 24 ? coin.image.replace('/large/', '/small/') : coin.image,
      width: size,
      height: size,
      alt: '',
      loading: 'lazy',
      decoding: 'async',
      onError: () => setFailed(true),
      style: { width: size, height: size, borderRadius: size / 2, backgroundColor: C.surface2, objectFit: 'contain', display: 'block', flexShrink: 0 },
    })
  if (coin.image && !failed)
    return (
      <Image
        source={{ uri: coin.image }}
        onError={() => setFailed(true)}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.surface2 }}
        accessibilityIgnoresInvertColors
        alt=""
      />
    )
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.surface3, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ color: C.text, ...font('text', 700), fontSize: size * 0.32 }}>{coin.symbol.slice(0, 3).toUpperCase()}</Text>
    </View>
  )
}

const toneOf = (v: number | null | undefined) => (v === null || v === undefined || v === 0 || !Number.isFinite(v) ? 'flat' : v > 0 ? 'up' : 'down')

/** Coloured, signed text. The sign (+/−) is part of the text, so colour is never the only cue. */
export function Tone({ v, children, style }: { v: number | null | undefined; children: ReactNode; style?: StyleProp<TextStyle> }) {
  const t = toneOf(v)
  const color = t === 'flat' ? C.muted : t === 'up' ? C.up : C.down
  return <Text style={[{ color, ...font('text', 600), ...tabular }, style]}>{children}</Text>
}

/**
 * A gain or loss: arrow, signed figure and colour together, so it reads the same for
 * colour-blind users and in greyscale. `pill` adds a soft tinted background.
 */
export function Delta({ v, children, size = 13, pill, style }: { v: number | null | undefined; children: ReactNode; size?: number; pill?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = toneOf(v)
  const color = t === 'flat' ? C.muted : t === 'up' ? C.up : C.down
  const bg = t === 'flat' ? C.surface2 : t === 'up' ? C.upSoft : C.downSoft
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 2 }, pill && { backgroundColor: bg, borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3 }, style]}>
      {t !== 'flat' ? <Icon name={t === 'up' ? 'arrowUpRight' : 'arrowDownRight'} size={size + 2} color={color} strokeWidth={2.25} /> : null}
      <Text style={{ color, ...font('text', 600), fontSize: size, lineHeight: size + 5, ...tabular }}>{children}</Text>
    </View>
  )
}

/** Loading placeholder shaped like the content it stands in for. */
export function Skeleton({ w, h = 14, r = R.xs, style }: { w: number | `${number}%`; h?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width: w, height: h, borderRadius: r, backgroundColor: C.surface3, opacity: 0.7 }, style]} />
}

/** Offline / rate-limited / last-updated line. */
export function NetBanner({ at, stale }: { at: number | null; stale?: boolean }) {
  const net = useAppSelector((s) => s.net)
  const now = useNow(5000)
  const when = at ?? net.lastOk
  if (net.status === 'offline')
    return (
      <Banner tone="warn" icon="alert">
        You're offline. {when ? `Showing prices from ${ago(when, now)}.` : 'Prices will load when you reconnect.'}
      </Banner>
    )
  if (net.status === 'limited') {
    const secs = Math.ceil(Math.max(cooldownLeft(), (net.retryAt ?? 0) - now) / 1000)
    return (
      <Banner tone="warn" icon="clock">
        CoinGecko's free rate limit was reached. {when ? `Showing cached prices from ${ago(when, now)}. ` : ''}
        {secs > 0 ? `Retrying in about ${secs}s.` : 'Retrying now.'}
      </Banner>
    )
  }
  if (stale && when)
    return (
      <Banner tone="warn" icon="clock">
        Showing cached prices from {ago(when, now)}.
      </Banner>
    )
  return null
}

export function Banner({ tone, icon, children }: { tone: 'warn' | 'info'; icon: 'alert' | 'clock' | 'info' | 'shield'; children: ReactNode }) {
  const c = tone === 'warn' ? { bg: C.warnSoft, border: C.warnLine, fg: C.warn } : { bg: C.infoSoft, border: C.infoLine, fg: C.info }
  return (
    <View style={[styles.banner, { backgroundColor: c.bg, borderColor: c.border }]} accessibilityRole={tone === 'warn' ? 'alert' : undefined}>
      <Icon name={icon} size={16} color={c.fg} />
      <Text style={[T.small, { color: C.text, flex: 1 }]}>{children}</Text>
    </View>
  )
}

export function UpdatedAt({ at }: { at: number | null }) {
  const now = useNow(10_000)
  return <Text style={T.tiny}>{at ? `Prices updated ${ago(at, now)}` : 'Loading prices…'}</Text>
}

const open = (url: string) => {
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener,noreferrer')
  else Linking.openURL(url).catch(() => undefined)
}

/** CoinGecko attribution, required by their API terms, placed next to the data. */
export function Attribution({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={() => open('https://www.coingecko.com/en/api')}
      accessibilityRole="link"
      accessibilityLabel="Prices by CoinGecko (opens coingecko.com)"
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }, style]}
      {...hitArea}
      {...(Platform.OS === 'web' ? { href: 'https://www.coingecko.com/en/api', hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } : {})}
    >
      <Text style={styles.attr}>
        Prices by <Text style={{ color: C.textDim, ...font('text', 600) }}>CoinGecko</Text>
      </Text>
    </Pressable>
  )
}

export function Disclaimer() {
  return (
    <View style={{ gap: 6, paddingTop: S.md, borderTopWidth: 1, borderTopColor: C.line }}>
      <Row2>
        <Icon name="shieldCheck" size={14} color={C.subtle} />
        <Text style={T.tiny}>Stored on this device only. No account, no tracking.</Text>
      </Row2>
      <Text style={T.tiny}>Not financial advice. Pocket tracks prices; it can't trade or hold funds.</Text>
      <Attribution />
    </View>
  )
}

function Row2({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{children}</View>
}

/* ------------------------------------------------------------------ coin search */

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Search every coin CoinGecko lists. Debounced, cached for a day, so typing costs few requests. */
export function CoinSearch({ onPick, autoFocus, placeholder = 'Search coins (e.g. bitcoin, SOL)' }: { onPick: (c: SearchCoin) => void; autoFocus?: boolean; placeholder?: string }) {
  const [q, setQ] = useState('')
  const [focused, setFocused] = useState(false)
  const term = useDebounced(q.trim(), 600)
  const { data, isFetching, error } = useSearchQuery(term, { skip: term.length < 2 })
  return (
    <View style={{ gap: S.sm }}>
      <View style={[styles.searchBox, focused && { borderColor: C.accentHi }]}>
        <Icon name="search" size={18} color={focused ? C.accentText : C.subtle} />
        <TextInput
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          value={q}
          onChangeText={setQ}
          placeholder={placeholder}
          placeholderTextColor={C.subtle}
          autoFocus={autoFocus}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Search coins"
          style={styles.searchInput}
        />
        {q ? (
          <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={12} style={{ padding: 4 }}>
            <Icon name="close" size={16} color={C.subtle} />
          </Pressable>
        ) : null}
      </View>
      {term.length >= 2 && (
        <View style={styles.results} aria-live="polite">
          {isFetching && !data ? <Text style={[T.small, { padding: S.md }]}>Searching…</Text> : null}
          {error ? <Text style={[T.small, { padding: S.md, color: C.warn }]}>{(error as { message?: string }).message ?? 'Search failed'}</Text> : null}
          {data && data.length === 0 ? <Text style={[T.small, { padding: S.md }]}>No coins match “{term}”.</Text> : null}
          {data?.slice(0, 12).map((c) => (
            <Pressable
              key={c.id}
              onPress={() => onPick(c)}
              accessibilityRole="button"
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.result, (pressed || hovered) && { backgroundColor: C.surface2 }]}
            >
              <CoinLogo coin={{ symbol: c.symbol, image: c.thumb }} size={28} />
              <View style={{ flex: 1 }}>
                <Text style={T.body} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={T.tiny}>
                  {c.symbol.toUpperCase()}
                  {c.market_cap_rank ? ` · #${c.market_cap_rank}` : ''}
                </Text>
              </View>
              <Icon name="plus" size={16} color={C.subtle} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  )
}

export const toRef = (c: SearchCoin | Market | CoinRef): CoinRef => ({
  id: c.id,
  symbol: c.symbol.toLowerCase(),
  name: c.name,
  image: 'image' in c ? c.image : 'large' in c ? c.large : undefined,
})

export function currencyLabel(c: Currency) {
  return c.toUpperCase()
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: S.sm, borderWidth: 1, borderRadius: R.md, paddingVertical: 10, paddingHorizontal: S.md },
  attr: { ...T.tiny, color: C.subtle },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.md, paddingHorizontal: S.md },
  searchInput: { ...T.body, flex: 1, paddingVertical: 12, minHeight: 46, outlineStyle: 'none' } as unknown as TextStyle,
  results: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: R.md, overflow: 'hidden' },
  result: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10, paddingHorizontal: S.md, minHeight: 52 },
})
