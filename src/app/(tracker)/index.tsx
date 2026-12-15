import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { shallowEqual } from 'react-redux'
import { AreaChart, Donut, Sparkline } from '@/components/charts'
import { Icon } from '@/components/Icon'
import { Btn, Card, IconBtn, Row, Segmented } from '@/components/ui'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { performance, sparkSeries, summarise, type Holding } from '@/tracker/calc'
import { cgApi } from '@/tracker/cgApi'
import { pct, qty } from '@/tracker/format'
import { loadSample, toggleHideBalances } from '@/tracker/portfolioSlice'
import { SAMPLE_IDS, samplePortfolio } from '@/tracker/sample'
import type { ChartDays, Lot, Market } from '@/tracker/types'
import { CoinLogo, Disclaimer, NetBanner, Page, PageTitle, Tone, TrackerLogo, UpdatedAt, useDisplay, useTrackedMarkets } from '@/tracker/ui'
import { pushToast } from '@/features/ui/uiSlice'
import { C, R, S, T, tabular } from '@/theme'

/** Categorical slots in fixed order (validated for colour-blind separation on this surface). */
const SLOTS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef']
const OTHER = '#64748b'

export default function Portfolio() {
  const dispatch = useAppDispatch()
  const lots = useAppSelector((s) => s.portfolio.lots)
  const markets = useTrackedMarkets()
  const d = useDisplay()
  const [width, setWidth] = useState(0)
  const sum = useMemo(() => summarise(lots, markets.map, d.cur, d.fx), [lots, markets.map, d.cur, d.fx])

  if (!lots.length) return <EmptyState />

  const twoCol = width >= 900
  return (
    <Page maxWidth={1180}>
      <PageTitle
        title="Portfolio"
        sub={`${sum.holdings.length} coin${sum.holdings.length === 1 ? '' : 's'} · ${lots.length} lot${lots.length === 1 ? '' : 's'}`}
        right={
          <Row gap={S.xs}>
            <IconBtn icon="eye" label={d.hide ? 'Show balances' : 'Hide balances'} onPress={() => dispatch(toggleHideBalances())} />
            <Btn small icon="plus" label="Add" onPress={() => router.push('/lot')} />
          </Row>
        }
      />
      <NetBanner at={markets.at} stale={markets.stale} />
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: twoCol ? 'row' : 'column', gap: S.lg, alignItems: 'flex-start' }}>
        <View style={{ flex: twoCol ? 1.35 : undefined, width: twoCol ? undefined : '100%', gap: S.lg, minWidth: 0 }}>
          <Summary sum={sum} at={markets.at} />
          <PerformanceCard lots={lots} markets={markets.map} />
          <Allocation holdings={sum.holdings} total={sum.value} />
        </View>
        <View style={{ flex: twoCol ? 1 : undefined, width: twoCol ? undefined : '100%', gap: S.lg, minWidth: 0 }}>
          <Holdings holdings={sum.holdings} loading={markets.isLoading} />
          <Disclaimer />
        </View>
      </View>
    </Page>
  )
}

/* -------------------------------------------------------------------- summary */

function Summary({ sum, at }: { sum: ReturnType<typeof summarise>; at: number | null }) {
  const d = useDisplay()
  return (
    <View style={styles.hero}>
      <Text style={styles.heroLabel}>Total value</Text>
      <Text style={[styles.heroValue, tabular]} aria-live="polite" accessibilityLabel={`Total value ${d.fmt(sum.value)}`}>
        {d.fmt(sum.value)}
      </Text>
      <Row style={{ flexWrap: 'wrap' }} gap={S.sm}>
        <Tone v={sum.change24h} style={[styles.heroChange, tabular]}>
          {d.fmt(sum.change24h, { sign: true })} ({pct(sum.change24hPct)})
        </Tone>
        <Text style={T.small}>24h</Text>
      </Row>
      <View style={styles.statRow}>
        <Stat label="Profit / loss">
          <Tone v={sum.pnl} style={[styles.statValue, tabular]}>
            {d.fmt(sum.pnl, { sign: true })}
          </Tone>
          <Tone v={sum.pnlPct} style={[T.small, tabular]}>
            {pct(sum.pnlPct)}
          </Tone>
        </Stat>
        <Stat label="Cost basis">
          <Text style={[styles.statValue, tabular]}>{d.fmt(sum.cost)}</Text>
          <Text style={[T.small]}>incl. fees</Text>
        </Stat>
      </View>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', marginTop: S.md }}>
        <UpdatedAt at={at} />
        {!d.fxLive && d.cur !== 'usd' ? <Text style={T.tiny}>Approximate exchange rate</Text> : null}
        {sum.missing > 0 ? <Text style={[T.tiny, { color: C.warn }]}>{sum.missing} price(s) still loading</Text> : null}
      </Row>
    </View>
  )
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={T.label}>{label}</Text>
      {children}
    </View>
  )
}

/* ---------------------------------------------------------------- performance */

type PerfRange = '1D' | '1W' | '1M' | '1Y'
const RANGE_DAYS: Record<PerfRange, ChartDays> = { '1D': 1, '1W': 7, '1M': 30, '1Y': 365 }

function PerformanceCard({ lots, markets }: { lots: Lot[]; markets: Map<string, Market> }) {
  const dispatch = useAppDispatch()
  const d = useDisplay()
  const [range, setRange] = useState<PerfRange>('1W')
  const ids = useMemo(() => [...new Set(lots.map((l) => l.coin.id))].sort(), [lots])
  const days = RANGE_DAYS[range]
  const remote = days >= 30

  // 1D and 1W come free from the 7-day sparklines; 1M and 1Y need one request per coin.
  useEffect(() => {
    if (!remote) return
    const subs = ids.map((id) => dispatch(cgApi.endpoints.chart.initiate({ id, days })))
    return () => subs.forEach((s) => s.unsubscribe())
  }, [remote, ids, days, dispatch])
  const charts = useAppSelector((s) => (remote ? ids.map((id) => cgApi.endpoints.chart.select({ id, days })(s)) : []), shallowEqual)

  const series = useMemo(() => {
    const m = new Map<string, [number, number][]>()
    if (remote) {
      charts.forEach((c, i) => {
        if (c.data?.data.length) m.set(ids[i], c.data.data)
      })
    } else {
      for (const id of ids) {
        const mk = markets.get(id)
        if (!mk) continue
        const s = sparkSeries(mk)
        m.set(id, range === '1D' ? s.slice(-25) : s)
      }
    }
    return m
  }, [remote, charts, ids, markets, range])

  const points = useMemo(() => performance(lots, series).map((p) => ({ t: p.t, v: d.fromUsd(p.v) })), [lots, series, d])
  const loaded = remote ? charts.filter((c) => c.data).length : series.size
  const values = points.map((p) => p.v)
  const first = values.find((v) => v > 0) ?? 0
  const last = values[values.length - 1] ?? 0
  const change = last - first
  const label = (t: number) =>
    new Date(t).toLocaleString('en-US', range === '1D' ? { hour: 'numeric', minute: '2-digit' } : range === '1Y' ? { month: 'short', day: 'numeric', year: '2-digit' } : { month: 'short', day: 'numeric' })

  return (
    <Card title="Performance" action={<View style={{ width: 200 }}><Segmented label="Performance range" value={range} onChange={setRange} options={(['1D', '1W', '1M', '1Y'] as const).map((r) => ({ value: r, label: r }))} /></View>}>
      {points.length > 1 ? (
        <>
          <Row gap={S.sm} style={{ marginBottom: S.sm, flexWrap: 'wrap' }}>
            <Tone v={change} style={[T.h2, tabular]}>
              {d.fmt(change, { sign: true })}
            </Tone>
            <Tone v={change} style={[T.small, tabular]}>
              {first ? pct((change / first) * 100) : ''}
            </Tone>
            <Text style={T.small}>over {range === '1D' ? 'the last day' : range === '1W' ? 'the last week' : range === '1M' ? 'the last month' : 'the last year'}</Text>
          </Row>
          {d.hide ? (
            <View style={[styles.hiddenChart]}>
              <Icon name="eye" size={18} color={C.subtle} />
              <Text style={T.small}>Chart hidden in privacy mode</Text>
            </View>
          ) : (
            <AreaChart
              values={values}
              height={200}
              axes
              color={C.accentHi}
              format={(v) => d.fmt(v)}
              axisFormat={(v) => d.fmt(v, { compact: true })}
              label={(i) => label(points[i].t)}
              xTick={(i) => label(points[i].t)}
              accessibilityLabel={`Portfolio value over ${range}, from ${d.fmt(first)} to ${d.fmt(last)}.`}
            />
          )}
        </>
      ) : (
        <View style={styles.chartEmpty}>
          <Text style={T.small}>{remote ? `Loading price history… ${loaded} of ${ids.length} coins` : 'Waiting for prices…'}</Text>
        </View>
      )}
      <Text style={[T.tiny, { marginTop: S.sm }]}>
        {remote && loaded < ids.length
          ? `Loading ${ids.length - loaded} more coin${ids.length - loaded === 1 ? '' : 's'}. The free CoinGecko API allows a few requests a minute.`
          : 'Value of the lots you held at each point in time. Past prices from CoinGecko.'}
      </Text>
    </Card>
  )
}

/* ----------------------------------------------------------------- allocation */

function Allocation({ holdings, total }: { holdings: Holding[]; total: number }) {
  const d = useDisplay()
  // Colour follows the coin (order added), never its rank; past 7 coins the rest fold into Other.
  const slices = useMemo(() => {
    const priced = holdings.filter((h) => (h.value ?? 0) > 0)
    const main = priced.slice(0, SLOTS.length)
    const rest = priced.slice(SLOTS.length)
    const out = main.map((h, i) => ({ key: h.coin.id, label: h.coin.symbol.toUpperCase(), name: h.coin.name, value: h.value ?? 0, color: SLOTS[i] }))
    const other = rest.reduce((s, h) => s + (h.value ?? 0), 0)
    if (other > 0) out.push({ key: 'other', label: 'Other', name: `${rest.length} more`, value: other, color: OTHER })
    return out
  }, [holdings])
  if (!slices.length || total <= 0) return null
  const sorted = [...slices].sort((a, b) => b.value - a.value)
  return (
    <Card title="Allocation">
      <Row gap={S.xl} style={{ flexWrap: 'wrap' }}>
        <Donut
          slices={slices}
          size={140}
          thickness={18}
          center={
            <View style={{ alignItems: 'center' }}>
              <Text style={[T.h2, tabular]}>{slices.length}</Text>
              <Text style={T.tiny}>coins</Text>
            </View>
          }
        />
        <View style={{ flex: 1, minWidth: 180, gap: 8 }} accessibilityRole="list">
          {sorted.map((s) => (
            <View key={s.key} style={styles.legendRow} role="listitem" accessibilityLabel={`${s.name}, ${((s.value / total) * 100).toFixed(1)} percent`}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: s.color }} />
              <Text style={[T.body, { flex: 1 }]} numberOfLines={1}>
                {s.label} <Text style={T.small}>{s.name}</Text>
              </Text>
              <Text style={[T.small, tabular]}>{d.hide ? '' : d.fmt(s.value, { compact: true })}</Text>
              <Text style={[T.body, tabular, { width: 56, textAlign: 'right', fontWeight: '600' }]}>{((s.value / total) * 100).toFixed(1)}%</Text>
            </View>
          ))}
        </View>
      </Row>
    </Card>
  )
}

/* ------------------------------------------------------------------- holdings */

function Holdings({ holdings, loading }: { holdings: Holding[]; loading: boolean }) {
  // Sparklines only where there's room; on a phone the 24h change matters more.
  const roomy = useWindowDimensions().width >= 420
  const d = useDisplay()
  const markets = useTrackedMarkets()
  const sorted = [...holdings].sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
  return (
    <Card title="Holdings" action={<Text style={T.tiny}>value · P/L</Text>}>
      {sorted.map((h) => {
        const m = markets.map.get(h.coin.id)
        const spark = m?.sparkline_in_7d?.price
        return (
          <Pressable
            key={h.coin.id}
            onPress={() => router.push(`/asset/${h.coin.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${h.coin.name}: ${d.hide ? 'value hidden' : `${qty(h.qty, h.coin.symbol)}, worth ${d.fmt(h.value)}`}, profit or loss ${pct(h.pnlPct)}, 24 hours ${pct(h.change24hPct)}`}
            style={({ pressed }) => [styles.holding, pressed && { backgroundColor: C.surface2 }]}
          >
            <CoinLogo coin={h.coin} size={36} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.coinName} numberOfLines={1}>
                {h.coin.name}
              </Text>
              <Text style={[T.small, tabular]} numberOfLines={1}>
                {d.hide ? h.coin.symbol.toUpperCase() : qty(h.qty, h.coin.symbol)} · <Tone v={h.change24hPct}>{pct(h.change24hPct)}</Tone>
              </Text>
            </View>
            {spark && spark.length > 1 && roomy ? <Sparkline values={spark.slice(-48)} color={(h.change24hPct ?? 0) >= 0 ? C.up : C.down} width={52} height={24} /> : null}
            <View style={{ alignItems: 'flex-end', minWidth: 92 }}>
              <Text style={[styles.coinValue, tabular]}>{h.value === null ? (loading ? '…' : '—') : d.fmt(h.value)}</Text>
              <Tone v={h.pnl} style={[T.small, tabular]}>
                {h.pnlPct === null ? '—' : pct(h.pnlPct)}
              </Tone>
            </View>
          </Pressable>
        )
      })}
    </Card>
  )
}

/* ---------------------------------------------------------------- empty state */

function EmptyState() {
  const dispatch = useAppDispatch()
  const [busy, setBusy] = useState(false)

  async function trySample() {
    setBusy(true)
    const ids = [...SAMPLE_IDS].sort()
    const sub = dispatch(cgApi.endpoints.markets.initiate(ids))
    const res = await Promise.race([sub.unwrap().catch(() => undefined), new Promise<undefined>((r) => setTimeout(() => r(undefined), 6000))])
    sub.unsubscribe()
    dispatch(loadSample(samplePortfolio(res?.data)))
    dispatch(pushToast({ tone: 'info', text: 'Sample portfolio loaded: real coins, made-up purchases. Delete it any time in Settings.' }))
    setBusy(false)
  }

  return (
    <Page maxWidth={640}>
      <View style={styles.empty}>
        <TrackerLogo size={56} />
        <Text style={[T.hero, { textAlign: 'center', fontSize: 30 }]} accessibilityRole="header" aria-level={1}>
          Track your crypto, privately
        </Text>
        <Text style={[T.body, { textAlign: 'center', color: C.textDim, lineHeight: 22 }]}>
          Add what you hold and Pocket shows its live value, profit and loss, allocation and price history. No account, and nothing leaves your device.
        </Text>
        <View style={{ gap: S.sm, alignSelf: 'stretch', marginTop: S.md }}>
          <Btn label="Add your first coin" icon="plus" onPress={() => router.push('/lot')} />
          <Btn label="Try with sample portfolio" icon="bolt" variant="secondary" busy={busy} onPress={trySample} />
          <Btn label="Import from CSV" icon="paste" variant="ghost" onPress={() => router.push('/csv')} />
        </View>
      </View>
      <View style={styles.features}>
        {(
          [
            ['activity', 'Live prices', 'From CoinGecko, cached so it works offline'],
            ['wallet', 'Profit & loss', 'Multiple buys per coin, with fees'],
            ['bell', 'Price alerts', 'Above or below a price, with notifications'],
            ['shield', 'On this device', 'Stored locally; export to CSV any time'],
          ] as const
        ).map(([icon, title, sub]) => (
          <View key={title} style={styles.feature}>
            <Icon name={icon} size={20} color={C.accentText} />
            <View style={{ flex: 1 }}>
              <Text style={[T.body, { fontWeight: '600' }]}>{title}</Text>
              <Text style={T.small}>{sub}</Text>
            </View>
          </View>
        ))}
      </View>
      <Disclaimer />
    </Page>
  )
}

const styles = StyleSheet.create({
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  hero: { backgroundColor: C.surface, borderRadius: R.xl, borderWidth: 1, borderColor: 'rgba(34,211,238,0.25)', padding: S.xl, gap: 4 },
  heroLabel: { color: C.accentText, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  heroValue: { color: C.text, fontSize: 38, fontWeight: '700', letterSpacing: -0.6 },
  heroChange: { fontSize: 15 },
  statRow: { flexDirection: 'row', gap: S.lg, marginTop: S.lg, paddingTop: S.lg, borderTopWidth: 1, borderTopColor: C.line },
  statValue: { color: C.text, fontSize: 18, fontWeight: '700' },
  chartEmpty: { height: 200, alignItems: 'center', justifyContent: 'center' },
  hiddenChart: { height: 120, alignItems: 'center', justifyContent: 'center', gap: S.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: C.lineStrong, borderRadius: R.md },
  holding: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10, paddingHorizontal: S.xs, borderRadius: R.md },
  coinName: { color: C.text, fontSize: 15, fontWeight: '600' },
  coinValue: { color: C.text, fontSize: 15, fontWeight: '600' },
  empty: { alignItems: 'center', gap: S.md, paddingTop: S.xl },
  features: { gap: S.sm, backgroundColor: C.surface, borderRadius: R.xl, borderWidth: 1, borderColor: C.line, padding: S.lg },
  feature: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 6 },
})
