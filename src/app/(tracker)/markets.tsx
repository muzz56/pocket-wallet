import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { Sparkline } from '@/components/charts'
import { Icon } from '@/components/Icon'
import { Card, Empty, Segmented } from '@/components/ui'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { useTopMarketsQuery } from '@/tracker/cgApi'
import { pct } from '@/tracker/format'
import { toggleWatch } from '@/tracker/portfolioSlice'
import type { CoinRef, Market } from '@/tracker/types'
import { CoinLogo, CoinSearch, Delta, Disclaimer, NetBanner, Page, PageTitle, Skeleton, toRef, UpdatedAt, useDisplay, useTrackedMarkets } from '@/tracker/ui'
import { C, R, S, T, tabular } from '@/theme'

const LIST_CARD = { paddingHorizontal: S.sm, paddingVertical: S.xs }

export default function Markets() {
  const watchlist = useAppSelector((s) => s.portfolio.watchlist)
  const [tab, setTab] = useState<'watch' | 'top'>(watchlist.length ? 'watch' : 'top')
  const tracked = useTrackedMarkets()
  const top = useTopMarketsQuery(undefined, { skip: tab !== 'top', pollingInterval: 5 * 60_000, skipPollingIfUnfocused: true })

  return (
    <Page>
      <PageTitle title="Markets" sub="Live prices from CoinGecko" />
      <CoinSearch onPick={(c) => router.push(`/asset/${c.id}`)} />
      <Segmented
        label="Market list"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'watch', label: `Watchlist${watchlist.length ? ` (${watchlist.length})` : ''}` },
          { value: 'top', label: 'Top 50' },
        ]}
      />
      {tab === 'watch' ? (
        <>
          <NetBanner at={tracked.at} stale={tracked.stale} />
          {watchlist.length === 0 ? (
            <Empty text="Nothing on your watchlist yet. Search for a coin above, or star one in Top 50." />
          ) : (
            <Card style={LIST_CARD}>
              {watchlist.map((w, i) => (
                <MarketRow key={w.id} coin={w} market={tracked.map.get(w.id)} first={i === 0} />
              ))}
            </Card>
          )}
          <UpdatedAt at={tracked.at} />
        </>
      ) : (
        <>
          <NetBanner at={top.data?.at ?? null} stale={top.data?.stale} />
          <Card style={LIST_CARD}>
            {top.isLoading ? Array.from({ length: 8 }, (_, i) => <RowSkeleton key={i} first={i === 0} />) : null}
            {top.error && !top.data ? <Text style={[T.small, { padding: S.md, color: C.warn }]}>{(top.error as { message?: string }).message}</Text> : null}
            {top.data?.data.map((m, i) => <MarketRow key={m.id} coin={toRef(m)} market={m} rank={m.market_cap_rank} first={i === 0} />)}
          </Card>
          <UpdatedAt at={top.data?.at ?? null} />
        </>
      )}
      <Disclaimer />
    </Page>
  )
}

function RowSkeleton({ first }: { first: boolean }) {
  return (
    <View style={[styles.row, styles.main, !first && styles.divider]}>
      <Skeleton w={32} h={32} r={16} />
      <View style={{ flex: 1, gap: 6 }}>
        <Skeleton w={110} h={13} />
        <Skeleton w={40} h={10} />
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Skeleton w={76} h={13} />
        <Skeleton w={48} h={10} />
      </View>
    </View>
  )
}

function MarketRow({ coin, market, rank, first }: { coin: CoinRef; market?: Market; rank?: number | null; first?: boolean }) {
  const dispatch = useAppDispatch()
  const d = useDisplay()
  const watched = useAppSelector((s) => s.portfolio.watchlist.some((w) => w.id === coin.id))
  const ch = market?.price_change_percentage_24h ?? null
  const spark = market?.sparkline_in_7d?.price
  const roomy = useWindowDimensions().width >= 420
  return (
    <View style={[styles.row, !first && styles.divider]}>
      <Pressable
        onPress={() => router.push(`/asset/${coin.id}`)}
        accessibilityRole="button"
        accessibilityLabel={`${coin.name}, ${market ? d.fmt(d.fromUsd(market.current_price), { price: true, always: true }) : 'price loading'}, ${pct(ch)} in 24 hours`}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.main, (pressed || hovered) && { backgroundColor: C.surface2 }]}
      >
        {rank ? <Text style={[T.tiny, tabular, { width: 20, textAlign: 'right' }]}>{rank}</Text> : null}
        <CoinLogo coin={coin} size={32} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={T.h3} numberOfLines={1}>
            {coin.name}
          </Text>
          <Text style={T.tiny}>{coin.symbol.toUpperCase()}</Text>
        </View>
        {spark && spark.length > 1 && roomy ? <Sparkline values={spark} color={(ch ?? 0) >= 0 ? C.up : C.down} width={60} height={24} /> : null}
        <View style={{ alignItems: 'flex-end', minWidth: 88, gap: 2 }}>
          {market ? <Text style={T.bodyStrong}>{d.fmt(d.fromUsd(market.current_price), { price: true, always: true })}</Text> : <Skeleton w={72} h={14} />}
          <Delta v={ch} size={12}>
            {pct(ch)}
          </Delta>
        </View>
      </Pressable>
      <Pressable
        onPress={() => dispatch(toggleWatch(coin))}
        accessibilityRole="button"
        accessibilityState={{ selected: watched }}
        accessibilityLabel={watched ? `Remove ${coin.name} from watchlist` : `Add ${coin.name} to watchlist`}
        style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.star, hovered && { backgroundColor: C.surface2 }]}
      >
        <Icon name="star" size={18} color={watched ? C.warn : C.subtle} fill={watched ? C.warn : 'none'} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 60, paddingVertical: 10, paddingHorizontal: S.sm, borderRadius: R.md, minWidth: 0 },
  divider: { borderTopWidth: 1, borderTopColor: C.line },
  star: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
})
