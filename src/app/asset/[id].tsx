import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AreaChart } from '@/components/charts'
import { Icon } from '@/components/Icon'
import { Btn, Card, Row, Segmented } from '@/components/ui'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { AlertRow } from '@/tracker/AlertRow'
import { convert, summarise } from '@/tracker/calc'
import { useChartQuery, useSearchQuery } from '@/tracker/cgApi'
import { money, pct, qty } from '@/tracker/format'
import { toggleWatch } from '@/tracker/portfolioSlice'
import type { ChartDays, CoinRef, Lot } from '@/tracker/types'
import { Attribution, CoinLogo, Delta, NetBanner, Skeleton, SubPage, toRef, UpdatedAt, useCoinMarket, useDisplay } from '@/tracker/ui'
import { C, font, R, S, T, tabular } from '@/theme'

const RANGES: { value: string; label: string; days: ChartDays }[] = [
  { value: '1D', label: '1D', days: 1 },
  { value: '1W', label: '1W', days: 7 },
  { value: '1M', label: '1M', days: 30 },
  { value: '1Y', label: '1Y', days: 365 },
]

export default function Asset() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const dispatch = useAppDispatch()
  const d = useDisplay()
  const market = useCoinMarket(id)
  const lots = useAppSelector((s) => s.portfolio.lots)
  const myLots = useMemo(() => lots.filter((l) => l.coin.id === id), [lots, id])
  const known = useAppSelector((s) => s.portfolio.watchlist.find((w) => w.id === id) ?? s.portfolio.lots.find((l) => l.coin.id === id)?.coin ?? s.portfolio.alerts.find((a) => a.coin.id === id)?.coin)
  const watched = useAppSelector((s) => s.portfolio.watchlist.some((w) => w.id === id))
  const alerts = useAppSelector((s) => s.portfolio.alerts).filter((a) => a.coin.id === id)
  // Coins opened from search before any price loads: fall back to the search cache for a name.
  const searchHit = useSearchQuery(id, { skip: !!market || !!known }).data?.find((c) => c.id === id)
  const coin: CoinRef | undefined = market ? toRef(market) : known ?? (searchHit ? toRef(searchHit) : undefined)

  const [range, setRange] = useState('1W')
  const days = RANGES.find((r) => r.value === range)!.days
  const chart = useChartQuery({ id, days }, { skip: !id })
  const [scrub, setScrub] = useState<number | null>(null)

  const holding = useMemo(() => {
    if (!myLots.length || !market) return null
    return summarise(myLots, new Map([[id, market]]), d.cur, d.fx).holdings[0] ?? null
  }, [myLots, market, id, d.cur, d.fx])

  const points = useMemo(() => (chart.data?.data ?? []).map(([t, p]) => ({ t, v: d.fromUsd(p) })), [chart.data, d.fx, d.cur]) // eslint-disable-line react-hooks/exhaustive-deps
  const price = market ? d.fromUsd(market.current_price) : null
  const shown = scrub !== null && points[scrub] ? points[scrub] : null
  const first = points[0]?.v
  const last = points[points.length - 1]?.v
  const rangeChange = first && last ? ((last - first) / first) * 100 : null
  const label = (t: number) =>
    new Date(t).toLocaleString('en-US', days === 1 ? { hour: 'numeric', minute: '2-digit' } : days === 365 ? { month: 'short', day: 'numeric', year: '2-digit' } : { month: 'short', day: 'numeric', hour: days === 7 ? 'numeric' : undefined })
  const tick = (t: number) =>
    new Date(t).toLocaleString('en-US', days === 1 ? { hour: 'numeric', minute: '2-digit' } : days === 365 ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' })
  const priceFmt = (v: number) => d.fmt(v, { price: true, always: true })

  if (!id) return null
  const title = coin ? `${coin.name} (${coin.symbol.toUpperCase()})` : id

  return (
    <SubPage
      title={title}
      maxWidth={900}
      right={
        coin ? (
          <IconBtnStar watched={watched} name={coin.name} onPress={() => dispatch(toggleWatch(coin))} />
        ) : undefined
      }
    >
      <NetBanner at={chart.data?.at ?? null} stale={chart.data?.stale} />

      <Card style={{ gap: S.lg }}>
        <Row gap={S.md} style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
          {coin ? <CoinLogo coin={coin} size={44} /> : null}
          <View style={{ flex: 1, gap: 4, minWidth: 200 }}>
            <Text style={T.label}>{shown ? label(shown.t) : market?.market_cap_rank ? `Price · rank #${market.market_cap_rank}` : 'Price'}</Text>
            {shown || price !== null ? (
              <Text style={[T.hero, { fontSize: 34, lineHeight: 40 }]} accessibilityLiveRegion="polite">
                {shown ? priceFmt(shown.v) : priceFmt(price as number)}
              </Text>
            ) : (
              <Skeleton w={200} h={34} r={R.sm} />
            )}
            <Row gap={S.md} style={{ flexWrap: 'wrap' }}>
              <Row gap={4}>
                <Delta v={market?.price_change_percentage_24h}>{pct(market?.price_change_percentage_24h)}</Delta>
                <Text style={T.tiny}>24h</Text>
              </Row>
              {rangeChange !== null && range !== '1D' ? (
                <Row gap={4}>
                  <Delta v={rangeChange}>{pct(rangeChange)}</Delta>
                  <Text style={T.tiny}>{range}</Text>
                </Row>
              ) : null}
            </Row>
          </View>
          <Segmented label="Chart range" value={range} onChange={setRange} options={RANGES} />
        </Row>
        {points.length > 1 ? (
          <AreaChart
            values={points.map((p) => p.v)}
            height={220}
            axes
            zeroBase={false}
            color={C.accentHi}
            format={priceFmt}
            axisFormat={(v) => d.fmt(v, { compact: true, price: true, always: true })}
            label={(i) => label(points[i].t)}
            xTick={(i) => tick(points[i].t)}
            onScrub={setScrub}
            accessibilityLabel={`${coin?.name ?? id} price over ${range}: from ${priceFmt(first ?? 0)} to ${priceFmt(last ?? 0)}.`}
          />
        ) : (
          <View style={styles.chartEmpty} aria-busy={chart.isFetching}>
            {chart.isFetching ? <Skeleton w="100%" h={180} r={R.md} style={{ opacity: 0.35 }} /> : null}
            <Text style={[T.small, { position: 'absolute' }]}>{chart.isFetching ? 'Loading chart' : chart.error ? ((chart.error as { message?: string }).message ?? 'Chart unavailable') : 'No chart data for this range'}</Text>
          </View>
        )}
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <UpdatedAt at={chart.data?.at ?? null} />
          <Attribution />
        </Row>
      </Card>

      <View style={styles.cols}>
        <Card title="Your position" style={styles.col}>
          {holding ? (
            <>
              <View style={styles.grid}>
                <Stat label="Holding" value={d.hide ? '••••' : qty(holding.qty, coin?.symbol)} />
                <Stat label="Value" value={d.fmt(holding.value)} />
                <Stat label="Cost basis" value={d.fmt(holding.cost)} />
                <Stat label="Avg buy price" value={d.fmt(holding.avgPrice, { price: true, always: true })} />
                <Stat label="Profit / loss" value={d.fmt(holding.pnl, { sign: true })} tone={holding.pnl} />
                <Stat label="Return" value={pct(holding.pnlPct)} tone={holding.pnl} />
              </View>
              <Text style={[T.label, { marginTop: S.sm, color: C.textDim }]}>Lots</Text>
              {myLots.map((l) => (
                <LotRow key={l.id} lot={l} />
              ))}
            </>
          ) : myLots.length ? (
            <Text style={T.small}>Waiting for the price to value your {myLots.length} lot(s)…</Text>
          ) : (
            <Text style={T.small}>You don't hold {coin?.symbol.toUpperCase() ?? 'this coin'} yet. Add a purchase to track its value and profit.</Text>
          )}
          <Btn small icon="plus" label={myLots.length ? 'Add another lot' : 'Add a purchase'} onPress={() => router.push(`/lot?coin=${encodeURIComponent(id)}`)} style={{ alignSelf: 'flex-start' }} />
        </Card>

        <View style={[styles.col, { gap: S.lg }]}>
          <Card title="Market">
            <View style={styles.grid}>
              <Stat label="Market cap" value={market?.market_cap ? money(d.fromUsd(market.market_cap), d.cur, { compact: true }) : '—'} />
              <Stat label="24h volume" value={market?.total_volume ? money(d.fromUsd(market.total_volume), d.cur, { compact: true }) : '—'} />
              <Stat label="24h high" value={market?.high_24h ? priceFmt(d.fromUsd(market.high_24h)) : '—'} />
              <Stat label="24h low" value={market?.low_24h ? priceFmt(d.fromUsd(market.low_24h)) : '—'} />
              <Stat label="All-time high" value={market?.ath ? priceFmt(d.fromUsd(market.ath)) : '—'} />
              <Stat label="Circulating" value={market?.circulating_supply ? qty(Math.round(market.circulating_supply)) : '—'} />
            </View>
          </Card>

          <Card
            title="Alerts"
            action={<Btn small variant="ghost" icon="plus" label="New" accessibilityLabel={`New price alert for ${coin?.name ?? id}`} onPress={() => router.push(`/alert?coin=${encodeURIComponent(id)}`)} />}
          >
            {alerts.length ? alerts.map((a) => <AlertRow key={a.id} alert={a} />) : <Text style={T.small}>No alerts for this coin.</Text>}
          </Card>
        </View>
      </View>
    </SubPage>
  )
}

function IconBtnStar({ watched, name, onPress }: { watched: boolean; name: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: watched }}
      accessibilityLabel={watched ? `Remove ${name} from watchlist` : `Add ${name} to watchlist`}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.star, hovered && { backgroundColor: C.surface2 }]}
    >
      <Icon name="star" size={20} color={watched ? C.warn : C.muted} fill={watched ? C.warn : 'none'} />
    </Pressable>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: number | null }) {
  return (
    <View style={styles.stat}>
      <Text style={T.tiny}>{label}</Text>
      {tone !== undefined ? (
        <Delta v={tone} size={15}>
          {value}
        </Delta>
      ) : (
        <Text style={[styles.statValue, tabular]}>{value}</Text>
      )}
    </View>
  )
}

function LotRow({ lot }: { lot: Lot }) {
  const d = useDisplay()
  const cost = convert(lot.price, lot.currency, d.cur, d.fx)
  return (
    <Pressable
      onPress={() => router.push(`/lot?id=${lot.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Lot bought ${lot.date}: ${d.hide ? 'amount hidden' : qty(lot.amount, lot.coin.symbol)} at ${money(lot.price, lot.currency, { price: true })}. Edit`}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.lot, (pressed || hovered) && { backgroundColor: C.surface2 }]}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.body, tabular]} numberOfLines={1}>
          {d.hide ? '••••' : qty(lot.amount, lot.coin.symbol)} @ {money(lot.price, lot.currency, { price: true })}
        </Text>
        <Text style={T.tiny} numberOfLines={1}>
          {lot.date}
          {lot.fee ? ` · fee ${money(lot.fee, lot.currency)}` : ''}
          {lot.currency !== d.cur ? ` · ≈ ${d.fmt(cost, { price: true, always: true })}` : ''}
          {lot.note ? ` · ${lot.note}` : ''}
        </Text>
      </View>
      <Icon name="edit" size={16} color={C.subtle} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chartEmpty: { height: 220, alignItems: 'center', justifyContent: 'center' },
  cols: { flexDirection: 'row', flexWrap: 'wrap', gap: S.lg },
  col: { flexGrow: 1, flexBasis: 320, minWidth: 0, gap: S.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: S.md },
  stat: { width: '50%', gap: 2, paddingRight: S.sm },
  statValue: { ...font('text', 600), color: C.text, fontSize: 15, lineHeight: 20, ...tabular },
  lot: { flexDirection: 'row', alignItems: 'center', gap: S.sm, minHeight: 52, paddingVertical: 8, paddingHorizontal: S.sm, borderRadius: R.md },
  star: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
})
