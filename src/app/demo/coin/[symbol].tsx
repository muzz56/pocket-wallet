import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { AreaChart } from '@/components/charts'
import { TxRow } from '@/components/TxRow'
import { ActionTile, Card, CoinIcon, Empty, Row, Screen, ScreenHeader, Segmented, Toggle, Txt } from '@/components/ui'
import { formatAsset, formatPct, formatUsd } from '@/lib/crypto'
import { change24h, selectOpen24h, setAlert } from '@/features/market/marketSlice'
import { txTouches } from '@/features/crypto/activitySlice'
import { COIN, RANGES, type Range } from '@/mock/market'
import type { AssetSymbol } from '@/mock/types'
import { useGetCryptoTxsQuery, useGetHoldingsQuery } from '@/services/api'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { C, S, T, tabular } from '@/theme'

function labelFor(range: Range, at: number) {
  const d = new Date(at)
  if (range === '1D') return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  if (range === '1W') return d.toLocaleString('en-US', { weekday: 'short', hour: 'numeric' })
  if (range === '1M') return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

export default function CoinDetail() {
  const { symbol: raw } = useLocalSearchParams<{ symbol: string }>()
  const symbol = (String(raw).toUpperCase() as AssetSymbol) in COIN ? (String(raw).toUpperCase() as AssetSymbol) : 'NVA'
  const coin = COIN[symbol]
  const dispatch = useAppDispatch()
  const [range, setRange] = useState<Range>('1D')
  const [scrub, setScrub] = useState<number | null>(null)
  const series = useAppSelector((s) => s.market.history?.[symbol][range])
  const price = useAppSelector((s) => s.market.prices[symbol])
  const open = useAppSelector((s) => selectOpen24h(s)[symbol])
  const alertOn = useAppSelector((s) => !!s.market.alerts[symbol])
  const alertsGlobal = useAppSelector((s) => s.ui.priceAlerts)
  const { data: h } = useGetHoldingsQuery()
  const { data: txs } = useGetCryptoTxsQuery()
  const amount = h?.holdings[symbol] ?? 0
  const mine = useMemo(() => (txs ?? []).filter((t) => txTouches(t, symbol)).slice(0, 5), [txs, symbol])

  const values = series?.values ?? []
  const first = values[0] ?? price
  const shown = scrub !== null && values[scrub] !== undefined ? values[scrub] : price
  const rangeChange = ((shown - first) / first) * 100
  const hi = values.length ? Math.max(...values) : price
  const lo = values.length ? Math.min(...values) : price
  const up = rangeChange >= 0

  return (
    <View style={{ flex: 1, backgroundColor: C.app }}>
      <ScreenHeader title={`${coin.name} (${coin.ticker})`} />
      <Screen>
        <Row>
          <CoinIcon symbol={symbol} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={[T.hero, tabular]} aria-live="polite" accessibilityLabel={`${coin.name} price ${formatUsd(shown)}`}>
              {formatUsd(shown)}
            </Text>
            <Text style={[T.small, tabular]}>
              <Text style={{ color: up ? C.up : C.down, fontWeight: '700' }}>{formatPct(rangeChange)}</Text>
              {scrub !== null && series ? `  ·  ${labelFor(range, series.start + scrub * series.step)}` : `  ·  past ${range === '1D' ? 'day' : range === '1W' ? 'week' : range === '1M' ? 'month' : 'year'}`}
            </Text>
          </View>
        </Row>

        <Card style={{ paddingHorizontal: S.sm, paddingTop: S.md }}>
          {series ? (
            <AreaChart
              values={values}
              height={210}
              color={up ? C.up : C.down}
              format={(v) => formatUsd(v)}
              label={(i) => labelFor(range, series.start + i * series.step)}
              onScrub={setScrub}
              accessibilityLabel={`${coin.name} price chart, ${range}. From ${formatUsd(first)} to ${formatUsd(price)}, high ${formatUsd(hi)}, low ${formatUsd(lo)}. Simulated.`}
            />
          ) : null}
          <View style={{ marginTop: S.md, paddingHorizontal: S.xs }}>
            <Segmented label="Chart range" value={range} onChange={setRange} options={RANGES.map((r) => ({ value: r, label: r }))} />
          </View>
          <Row style={{ justifyContent: 'space-between', marginTop: S.md, paddingHorizontal: S.sm }}>
            <Stat label={`${range} high`} value={formatUsd(hi)} />
            <Stat label={`${range} low`} value={formatUsd(lo)} />
            <Stat label="24h" value={formatPct(change24h(price, open))} tone={price >= open ? C.up : C.down} />
          </Row>
        </Card>

        <Card title="Your balance">
          <Text style={[T.h1, tabular]}>{formatAsset(amount, symbol)}</Text>
          <Text style={[T.small, tabular]}>≈ {formatUsd(amount * price)}</Text>
          <Row style={{ justifyContent: 'space-between', marginTop: S.lg }}>
            <ActionTile icon="buy" label="Buy" onPress={() => router.push(`/demo/trade?mode=buy&asset=${symbol}`)} />
            <ActionTile icon="sell" label="Sell" onPress={() => router.push(`/demo/trade?mode=sell&asset=${symbol}`)} />
            <ActionTile icon="swap" label="Swap" onPress={() => router.push(`/demo/trade?mode=swap&asset=${symbol}`)} />
            <ActionTile icon="send" label="Send" onPress={() => router.push(`/demo/send?asset=${symbol}`)} />
            <ActionTile icon="request" label="Receive" onPress={() => router.push(`/demo/receive?asset=${symbol}`)} />
          </Row>
        </Card>

        <Card>
          <Toggle
            value={alertOn}
            onChange={(on) => dispatch(setAlert({ symbol, on }))}
            label="Price alert"
            hint={alertsGlobal ? `Toast me when ${coin.ticker} moves 2% from here.` : 'Alerts are off in Settings.'}
          />
        </Card>

        <Card title="Recent activity">
          {mine.length ? mine.map((t) => <TxRow key={t.id} tx={t} />) : <Empty text={`No ${coin.ticker} activity yet.`} />}
        </Card>
        <Txt variant="tiny">{coin.blurb} The price is a seeded random walk.</Txt>
      </Screen>
    </View>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View>
      <Text style={T.tiny}>{label}</Text>
      <Text style={[styles.stat, tabular, tone ? { color: tone } : null]}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({ stat: { color: C.text, fontSize: 14, fontWeight: '600', marginTop: 2 } })
