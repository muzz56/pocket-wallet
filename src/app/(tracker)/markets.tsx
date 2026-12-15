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
import { CoinLogo, CoinSearch, Disclaimer, NetBanner, Page, PageTitle, Tone, toRef, UpdatedAt, useDisplay, useTrackedMarkets } from '@/tracker/ui'
import { C, R, S, T, tabular } from '@/theme'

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
          <Card>
            {watchlist.length === 0 ? (
              <Empty text="Your watchlist is empty. Search for a coin, or star one in Top 50." />
            ) : (
              watchlist.map((w) => <MarketRow key={w.id} coin={w} market={tracked.map.get(w.id)} />)
            )}
          </Card>
          <UpdatedAt at={tracked.at} />
        </>
      ) : (
        <>
          <NetBanner at={top.data?.at ?? null} stale={top.data?.stale} />
          <Card>
            {top.isLoading ? <Text style={[T.small, { padding: S.md }]}>Loading the top 50…</Text> : null}
            {top.error && !top.data ? <Text style={[T.small, { padding: S.md, color: C.warn }]}>{(top.error as { message?: string }).message}</Text> : null}
            {top.data?.data.map((m) => <MarketRow key={m.id} coin={toRef(m)} market={m} rank={m.market_cap_rank} />)}
          </Card>
          <UpdatedAt at={top.data?.at ?? null} />
        </>
      )}
      <Disclaimer />
    </Page>
  )
}

function MarketRow({ coin, market, rank }: { coin: CoinRef; market?: Market; rank?: number | null }) {
  const dispatch = useAppDispatch()
  const d = useDisplay()
  const watched = useAppSelector((s) => s.portfolio.watchlist.some((w) => w.id === coin.id))
  const ch = market?.price_change_percentage_24h ?? null
  const spark = market?.sparkline_in_7d?.price
  const roomy = useWindowDimensions().width >= 420
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.push(`/asset/${coin.id}`)}
        accessibilityRole="button"
        accessibilityLabel={`${coin.name}, ${market ? d.fmt(d.fromUsd(market.current_price), { price: true, always: true }) : 'price loading'}, ${pct(ch)} in 24 hours`}
        style={({ pressed }) => [styles.main, pressed && { backgroundColor: C.surface2 }]}
      >
        {rank ? <Text style={[T.tiny, tabular, { width: 20, textAlign: 'right' }]}>{rank}</Text> : null}
        <CoinLogo coin={coin} size={32} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.name} numberOfLines={1}>
            {coin.name}
          </Text>
          <Text style={T.tiny}>{coin.symbol.toUpperCase()}</Text>
        </View>
        {spark && spark.length > 1 && roomy ? <Sparkline values={spark} color={(ch ?? 0) >= 0 ? C.up : C.down} width={60} height={24} /> : null}
        <View style={{ alignItems: 'flex-end', minWidth: 84 }}>
          <Text style={[styles.price, tabular]}>{market ? d.fmt(d.fromUsd(market.current_price), { price: true, always: true }) : '…'}</Text>
          <Tone v={ch} style={[T.small, tabular]}>
            {pct(ch)}
          </Tone>
        </View>
      </Pressable>
      <Pressable
        onPress={() => dispatch(toggleWatch(coin))}
        accessibilityRole="button"
        accessibilityState={{ selected: watched }}
        accessibilityLabel={watched ? `Remove ${coin.name} from watchlist` : `Add ${coin.name} to watchlist`}
        hitSlop={6}
        style={styles.star}
      >
        <Icon name="star" size={18} color={watched ? C.warn : C.subtle} fill={watched ? C.warn : 'none'} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10, paddingHorizontal: S.xs, borderRadius: R.md, minWidth: 0 },
  name: { color: C.text, fontSize: 15, fontWeight: '600' },
  price: { color: C.text, fontSize: 14, fontWeight: '600' },
  star: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
})
