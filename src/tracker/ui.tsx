import { createSelector } from '@reduxjs/toolkit'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { Icon, svgHidden } from '@/components/Icon'
import { ScreenHeader } from '@/components/ui'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppSelector, useNow } from '@/store/hooks'
import type { RootState } from '@/store'
import { C, R, S, T } from '@/theme'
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

export function useFx() {
  const { data } = useFxQuery(undefined, { pollingInterval: 6 * 60 * 60 * 1000 })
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
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.app }}
      contentContainerStyle={{ padding: S.lg, paddingTop: S.lg + insets.top, paddingBottom: S.xxl + 8 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: '100%', maxWidth, alignSelf: 'center', gap: S.lg }}>
        {children}
      </View>
    </ScrollView>
  )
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

export function TrackerLogo({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" {...svgHidden}>
      <Defs>
        <LinearGradient id="tlogo" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#22d3ee" />
          <Stop offset="1" stopColor="#0e7490" />
        </LinearGradient>
      </Defs>
      <Rect width={64} height={64} rx={16} fill="url(#tlogo)" />
      <Path d="M22 48V16h13a10 10 0 0 1 0 20H22" stroke="#fff" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

/** Coin logo from CoinGecko, with a lettered fallback while it loads or if it fails. */
export function CoinLogo({ coin, size = 36 }: { coin: Pick<CoinRef, 'symbol' | 'image'>; size?: number }) {
  const [failed, setFailed] = useState(false)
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
      <Text style={{ color: C.text, fontWeight: '700', fontSize: size * 0.34 }}>{coin.symbol.slice(0, 3).toUpperCase()}</Text>
    </View>
  )
}

export function Tone({ v, children, style }: { v: number | null | undefined; children: ReactNode; style?: StyleProp<TextStyle> }) {
  const color = v === null || v === undefined || v === 0 ? C.muted : v > 0 ? C.up : C.down
  return <Text style={[{ color, fontWeight: '600' }, style]}>{children}</Text>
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
  const c = tone === 'warn' ? { bg: C.warnSoft, border: 'rgba(252,211,77,0.3)', fg: '#fde68a' } : { bg: C.infoSoft, border: 'rgba(125,211,252,0.3)', fg: '#bae6fd' }
  return (
    <View style={[styles.banner, { backgroundColor: c.bg, borderColor: c.border }]} accessibilityRole="alert">
      <Icon name={icon} size={16} color={c.fg} />
      <Text style={{ color: c.fg, fontSize: 13, flex: 1, lineHeight: 18 }}>{children}</Text>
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
      accessibilityLabel="Powered by CoinGecko (opens coingecko.com)"
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 }, style]}
      {...(Platform.OS === 'web' ? { href: 'https://www.coingecko.com/en/api', hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } : {})}
    >
      <Text style={styles.attr}>
        Powered by <Text style={{ color: '#8dc63f', fontWeight: '700' }}>CoinGecko</Text>
      </Text>
    </Pressable>
  )
}

export function Disclaimer() {
  return (
    <View style={{ gap: 6, alignItems: 'center' }}>
      <Row2>
        <Icon name="shield" size={13} color={C.subtle} />
        <Text style={T.tiny}>Your data stays on this device. No account.</Text>
      </Row2>
      <Text style={[T.tiny, { textAlign: 'center' }]}>Not financial advice. Tracking only; no trading, wallets or funds.</Text>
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
  const term = useDebounced(q.trim(), 600)
  const { data, isFetching, error } = useSearchQuery(term, { skip: term.length < 2 })
  return (
    <View style={{ gap: S.sm }}>
      <View style={styles.searchBox}>
        <Icon name="search" size={18} color={C.subtle} />
        <TextInput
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
          <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8}>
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
              accessibilityLabel={`${c.name} (${c.symbol})`}
              style={({ pressed }) => [styles.result, pressed && { backgroundColor: C.surface2 }]}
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
  attr: { color: C.muted, fontSize: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.md, paddingHorizontal: S.md },
  searchInput: { flex: 1, color: C.text, fontSize: 15, paddingVertical: 12 },
  results: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: R.md, overflow: 'hidden' },
  result: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10, paddingHorizontal: S.md },
})
