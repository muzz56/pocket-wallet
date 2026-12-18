import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { shallowEqual } from 'react-redux'
import { AreaChart, Donut, Sparkline } from '@/components/charts'
import { Icon, svgHidden } from '@/components/Icon'
import { PocketMark } from '@/components/PocketMark'
import { CARD_RATIO, Rolling, TactileCard } from '@/components/tactile'
import { Btn, Card, darkScope, IconBtn, Row, Segmented } from '@/components/ui'
import { useAppDispatch, useAppSelector, useIsWideWeb } from '@/store/hooks'
import { performance, sparkSeries, summarise, type Holding } from '@/tracker/calc'
import { cgApi } from '@/tracker/cgApi'
import { pct, qty } from '@/tracker/format'
import { loadSample, toggleHideBalances } from '@/tracker/portfolioSlice'
import { SAMPLE_IDS, samplePortfolio } from '@/tracker/sample'
import type { ChartDays, Lot, Market } from '@/tracker/types'
import { CoinLogo, Delta, Disclaimer, NetBanner, Page, PageTitle, Skeleton, UpdatedAt, useDisplay, usePageWidth, useTrackedMarkets, Wordmark } from '@/tracker/ui'
import { pushToast } from '@/features/ui/uiSlice'
import { C, font, R, S, T, tabular } from '@/theme'

/**
 * Categorical slots in fixed order. Validated for colour-blind separation (adjacent pairs,
 * last to first included) on the dark and light surfaces; the legend names every slice.
 */
const SLOTS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#b0607a']
const OTHER = '#64748b'

export default function Portfolio() {
  const dispatch = useAppDispatch()
  const lots = useAppSelector((s) => s.portfolio.lots)
  const markets = useTrackedMarkets()
  const d = useDisplay()
  const width = usePageWidth(1180)
  const wide = useIsWideWeb()
  const sum = useMemo(() => summarise(lots, markets.map, d.cur, d.fx), [lots, markets.map, d.cur, d.fx])

  if (!lots.length) return <EmptyState />

  const twoCol = width >= 900
  const actions = (
    <Row gap={S.xs}>
      <IconBtn icon={d.hide ? 'eyeOff' : 'eye'} label={d.hide ? 'Show balances' : 'Hide balances'} onPress={() => dispatch(toggleHideBalances())} color={C.muted} />
      <Btn small icon="plus" label="Add lot" onPress={() => router.push('/lot')} />
    </Row>
  )
  return (
    <Page maxWidth={1180}>
      {wide ? (
        <PageTitle title="Portfolio" sub={`${sum.holdings.length} coin${sum.holdings.length === 1 ? '' : 's'} · ${lots.length} lot${lots.length === 1 ? '' : 's'}`} right={actions} />
      ) : (
        <Row style={{ justifyContent: 'space-between' }}>
          <Wordmark size={26} />
          {actions}
        </Row>
      )}
      <NetBanner at={markets.at} stale={markets.stale} />
      <View style={{ flexDirection: twoCol ? 'row' : 'column', gap: S.lg, alignItems: 'flex-start' }}>
        <View style={{ flex: twoCol ? 1.35 : undefined, width: twoCol ? undefined : '100%', gap: S.lg, minWidth: 0 }}>
          <Summary sum={sum} lots={lots.length} at={markets.at} loading={markets.isLoading || (sum.missing > 0 && sum.value === 0)} />
          <PerformanceCard lots={lots} markets={markets.map} />
          <Allocation holdings={sum.holdings} total={sum.value} />
        </View>
        <View style={{ flex: twoCol ? 1 : undefined, width: twoCol ? undefined : '100%', gap: S.lg, minWidth: 0 }}>
          <Holdings holdings={sum.holdings} loading={markets.isLoading || (sum.missing > 0 && sum.value === 0)} />
          <Disclaimer />
        </View>
      </View>
    </Page>
  )
}

/* -------------------------------------------------------------------- summary */

function Summary({ sum, lots, at, loading }: { sum: ReturnType<typeof summarise>; lots: number; at: number | null; loading: boolean }) {
  const d = useDisplay()
  // Sized from the window, so the first paint already has the final layout (no shift).
  const pageW = usePageWidth(1180)
  const colW = pageW >= 900 ? ((pageW - S.lg) * 1.35) / 2.35 : pageW
  const side = colW >= 620
  const cardW = Math.min(side ? 360 : 440, colW)
  const value = d.fmt(sum.value)
  const valueSize = Math.max(26, Math.min(40, Math.floor((cardW - S.xl * 2) / (value.length * 0.62))))
  const layout = [styles.hero, side ? styles.heroSide : null]
  const card = { width: cardW, alignSelf: side ? undefined : ('center' as const) }

  if (loading)
    return (
      <View style={layout} role="status" accessibilityLabel="Loading prices" aria-busy>
        <View style={[card, { aspectRatio: CARD_RATIO, borderRadius: R.xxl, backgroundColor: C.surface2 }]} />
        <View style={[styles.stats, side && styles.statsSide]}>
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton w={80} h={11} />
            <Skeleton w={110} h={18} />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton w={70} h={11} />
            <Skeleton w={100} h={18} />
          </View>
        </View>
      </View>
    )

  const ranked = sum.holdings.filter((h) => h.value !== null)
  const largest = [...ranked].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0]
  const moving = sum.holdings.filter((h) => h.change24hPct !== null).sort((a, b) => (b.change24hPct ?? 0) - (a.change24hPct ?? 0))
  const best = moving[0]
  const worst = moving.length > 1 ? moving[moving.length - 1] : undefined
  const coins = `${sum.holdings.length} coin${sum.holdings.length === 1 ? '' : 's'} · ${lots} lot${lots === 1 ? '' : 's'}`

  const front = (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.cardLabel}>Total value</Text>
        <PocketMark size={24} fill="#6EE7B7" ink="#0C3125" />
      </Row>
      <View style={{ gap: S.sm }}>
        <Rolling value={value} style={[styles.cardValue, { fontSize: valueSize, lineHeight: Math.round(valueSize * 1.18) }]} />
        <Row style={{ flexWrap: 'wrap' }} gap={S.sm}>
          <Delta v={sum.change24h} pill size={13}>
            {d.fmt(sum.change24h, { sign: true })} · {pct(sum.change24hPct)}
          </Delta>
          <Text style={styles.cardSub}>last 24 hours</Text>
        </Row>
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.cardSub}>{coins}</Text>
        <Row gap={4}>
          <Icon name="flip" size={14} color="#B9D9CB" />
          <Text style={styles.cardSub}>Details</Text>
        </Row>
      </Row>
    </>
  )
  const back = (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.cardLabel}>At a glance</Text>
        <PocketMark size={24} fill="#6EE7B7" ink="#0C3125" />
      </Row>
      <View style={{ gap: S.sm }}>
        <Glance label="Largest holding" name={largest?.coin.name} value={largest && sum.value ? `${(((largest.value ?? 0) / sum.value) * 100).toFixed(0)}% of value` : undefined} />
        <Glance label="Best 24h" name={best?.coin.name} delta={best?.change24hPct} />
        <Glance label="Worst 24h" name={worst?.coin.name} delta={worst?.change24hPct} />
      </View>
      <Row style={{ justifyContent: 'flex-end' }} gap={4}>
        <Icon name="flip" size={14} color="#B9D9CB" />
        <Text style={styles.cardSub}>Flip back</Text>
      </Row>
    </>
  )

  return (
    <View style={layout}>
      <View style={card} {...darkScope}>
        <TactileCard skin="money" front={front} back={back} />
      </View>
      <View style={[styles.stats, side && styles.statsSide]}>
        <Stat label="Profit / loss">
          <Row gap={S.sm} style={{ flexWrap: 'wrap' }}>
            <Text style={styles.statValue}>{d.fmt(sum.pnl, { sign: true })}</Text>
            <Delta v={sum.pnlPct}>{pct(sum.pnlPct)}</Delta>
          </Row>
        </Stat>
        <Stat label="Cost basis">
          <Text style={styles.statValue}>{d.fmt(sum.cost)}</Text>
          <Text style={T.tiny}>including fees</Text>
        </Stat>
        <View style={{ gap: 4, flexBasis: '100%' }}>
          <UpdatedAt at={at} />
          {!d.fxLive && d.cur !== 'usd' ? <Text style={T.tiny}>Approximate exchange rate</Text> : null}
          {sum.missing > 0 ? <Text style={[T.tiny, { color: C.warn }]}>{sum.missing} price{sum.missing === 1 ? '' : 's'} still loading</Text> : null}
        </View>
      </View>
    </View>
  )
}

function Glance({ label, name, value, delta }: { label: string; name?: string; value?: string; delta?: number | null }) {
  return (
    <Row style={{ justifyContent: 'space-between' }} gap={S.sm}>
      <Text style={styles.cardSub}>{label}</Text>
      <Row gap={6} style={{ flexShrink: 1 }}>
        <Text style={styles.glanceName} numberOfLines={1}>
          {name ?? '—'}
        </Text>
        {value ? <Text style={styles.cardSub}>{value}</Text> : null}
        {delta !== undefined && delta !== null ? (
          <Delta v={delta} size={12}>
            {pct(delta)}
          </Delta>
        ) : null}
      </Row>
    </Row>
  )
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ flex: 1, gap: 4, minWidth: 140 }}>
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
    <Card title="Performance" action={<Segmented label="Performance range" value={range} onChange={setRange} options={(['1D', '1W', '1M', '1Y'] as const).map((r) => ({ value: r, label: r }))} />}>
      {points.length > 1 ? (
        <>
          <Row gap={S.sm} style={{ marginBottom: S.md, flexWrap: 'wrap' }}>
            <Delta v={change} size={15}>
              {d.fmt(change, { sign: true })}
              {first ? ` · ${pct((change / first) * 100)}` : ''}
            </Delta>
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
        <View style={styles.chartEmpty} role="status" accessibilityLabel="Loading chart" aria-busy>
          <Skeleton w={160} h={16} />
          <View style={{ flex: 1, justifyContent: 'flex-end', gap: 0 }}>
            <Skeleton w="100%" h={1} r={0} style={{ marginBottom: 40 }} />
            <Skeleton w="100%" h={1} r={0} style={{ marginBottom: 40 }} />
            <Skeleton w="100%" h={1} r={0} style={{ marginBottom: 24 }} />
          </View>
          <Text style={[T.tiny, { position: 'absolute', alignSelf: 'center', top: 64, backgroundColor: C.surface, paddingHorizontal: S.sm }]}>{remote ? `Loading price history · ${loaded} of ${ids.length} coins` : 'Waiting for prices'}</Text>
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
              <Text style={[T.h1, tabular]}>{slices.length}</Text>
              <Text style={T.tiny}>{slices.length === 1 ? 'coin' : 'coins'}</Text>
            </View>
          }
        />
        <View style={{ flex: 1, minWidth: 180, gap: 8 }} accessibilityRole="list">
          {sorted.map((s) => (
            <View key={s.key} style={styles.legendRow} role="listitem" accessibilityLabel={`${s.name}, ${((s.value / total) * 100).toFixed(1)} percent`}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: s.color }} />
              <Text style={[T.h3, { flex: 1 }]} numberOfLines={1}>
                {s.label} <Text style={[T.small, { color: C.subtle }]}>{s.name}</Text>
              </Text>
              <Text style={[T.small, tabular]}>{d.hide ? '' : d.fmt(s.value, { compact: true })}</Text>
              <Text style={[T.bodyStrong, { width: 60, textAlign: 'right' }]}>{((s.value / total) * 100).toFixed(1)}%</Text>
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
    <Card title="Holdings" action={<Text style={T.tiny}>Value · profit / loss</Text>} style={{ paddingHorizontal: S.sm, paddingBottom: S.sm }}>
      <View style={{ marginTop: -S.xs }}>
        {sorted.map((h, i) => {
          const m = markets.map.get(h.coin.id)
          const spark = m?.sparkline_in_7d?.price
          return (
            <Pressable
              key={h.coin.id}
              onPress={() => router.push(`/asset/${h.coin.id}`)}
              accessibilityRole="button"
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.holding, i > 0 && styles.holdingDivider, (pressed || hovered) && { backgroundColor: C.surface2 }]}
            >
              <CoinLogo coin={h.coin} size={36} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={T.h3} numberOfLines={1}>
                  {h.coin.name}
                </Text>
                <Row gap={6}>
                  <Text style={[T.small, tabular]} numberOfLines={1}>
                    {d.hide ? h.coin.symbol.toUpperCase() : qty(h.qty, h.coin.symbol)}
                  </Text>
                  {h.change24hPct !== null ? (
                    <Delta v={h.change24hPct} size={12}>
                      {pct(h.change24hPct)}
                    </Delta>
                  ) : null}
                </Row>
              </View>
              {spark && spark.length > 1 && roomy ? <Sparkline values={spark.slice(-48)} color={(h.change24hPct ?? 0) >= 0 ? C.up : C.down} width={56} height={24} /> : null}
              <View style={{ alignItems: 'flex-end', minWidth: 96, gap: 2 }}>
                {h.value === null && loading ? <Skeleton w={72} h={15} /> : <Text style={T.bodyStrong}>{h.value === null ? '—' : d.fmt(h.value)}</Text>}
                {h.pnlPct !== null ? (
                  <Delta v={h.pnl} size={12}>
                    {pct(h.pnlPct)}
                  </Delta>
                ) : loading ? (
                  <Skeleton w={44} h={10} />
                ) : (
                  <Text style={T.small}>—</Text>
                )}
              </View>
            </Pressable>
          )
        })}
      </View>
    </Card>
  )
}

/* ---------------------------------------------------------------- empty state */

function EmptyState() {
  const dispatch = useAppDispatch()
  const [busy, setBusy] = useState(false)
  const width = usePageWidth(1040)
  const wideWeb = useIsWideWeb()
  const split = width >= 760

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
    <Page maxWidth={1040}>
      {!wideWeb ? <Wordmark size={26} /> : null}
      <View style={[styles.empty, split && { flexDirection: 'row', alignItems: 'center' }]}>
        <View style={{ flex: split ? 1.15 : undefined, gap: S.lg, maxWidth: 580 }}>
          <Text style={T.label}>Private crypto portfolio tracker</Text>
          <Text style={[T.display, { fontSize: split ? 40 : 30, lineHeight: split ? 46 : 36, letterSpacing: split ? -1.3 : -0.9 }]} accessibilityRole="header" aria-level={1}>
            What your crypto is worth, kept to yourself.
          </Text>
          <Text style={[T.body, { color: C.textDim, fontSize: 16, lineHeight: 25 }]}>
            Log what you bought and Pocket keeps the live value, profit and loss and price history up to date. No exchange login, no account. It all stays in this browser.
          </Text>
          <View style={{ gap: S.md }} accessibilityRole="list">
            {(
              [
                ['Add a coin you hold', 'Quantity, price paid and date. Several buys per coin are fine.'],
                ['Prices update on their own', 'Live from CoinGecko every two minutes, cached for offline use.'],
                ['Watch it move', 'Value, profit and loss, allocation, and alerts when a price crosses your line.'],
              ] as const
            ).map(([title, sub], i) => (
              <View key={title} style={styles.step} role="listitem">
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={T.h3}>{title}</Text>
                  <Text style={T.small}>{sub}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={[{ gap: S.sm, marginTop: S.xs }, split && { flexDirection: 'row', flexWrap: 'wrap' }]}>
            <Btn label="Add your first coin" icon="plus" onPress={() => router.push('/lot')} />
            <Btn label="Load a sample portfolio" variant="secondary" busy={busy} onPress={trySample} />
          </View>
          <Pressable onPress={() => router.push('/csv')} accessibilityRole="link" style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.csvLink, hovered && { opacity: 0.8 }]}>
            <Icon name="upload" size={16} color={C.accentText} />
            <Text style={[T.smallStrong, { color: C.accentText }]}>Import a CSV from an exchange or spreadsheet</Text>
          </Pressable>
        </View>
        <View style={{ flex: split ? 1 : undefined, alignSelf: split ? 'center' : 'stretch' }}>
          <PreviewCard />
        </View>
      </View>
      <Disclaimer />
    </Page>
  )
}

/** An illustration of the dashboard (shapes, not figures) so the empty screen shows what's coming. */
function PreviewCard() {
  const line = 'M0 92 C 30 88, 46 70, 70 74 S 112 92, 136 66 S 178 38, 204 48 S 246 30, 280 14'
  return (
    <View style={styles.preview} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Row style={{ justifyContent: 'space-between' }}>
        <Skeleton w={72} h={10} />
        <View style={styles.previewPill}>
          <Icon name="arrowUpRight" size={13} color={C.up} strokeWidth={2.25} />
          <Skeleton w={44} h={8} style={{ backgroundColor: C.up, opacity: 0.45 }} />
        </View>
      </Row>
      <Skeleton w={176} h={28} r={R.sm} style={{ marginTop: S.sm, opacity: 0.9 }} />
      <View style={{ height: 112, marginTop: S.lg, marginHorizontal: -S.xs }}>
        <Svg width="100%" height={112} viewBox="0 0 280 112" preserveAspectRatio="none" {...svgHidden}>
          <Defs>
            <LinearGradient id="previewFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={C.accentHi} stopOpacity={0.24} />
              <Stop offset="1" stopColor={C.accentHi} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={`${line} L280 112 L0 112 Z`} fill="url(#previewFill)" />
          <Path d={line} stroke={C.accentHi} strokeWidth={2.25} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </Svg>
      </View>
      <View style={{ marginTop: S.md }}>
        {[0.62, 0.45, 0.3].map((w, i) => (
          <View key={w} style={[styles.previewRow, i > 0 && { borderTopWidth: 1, borderTopColor: C.line }]}>
            <View style={[styles.previewDot, { backgroundColor: SLOTS[i] }]} />
            <View style={{ flex: 1, gap: 6 }}>
              <Skeleton w={`${Math.round(w * 100)}%`} h={10} />
              <Skeleton w={`${Math.round(w * 60)}%`} h={8} style={{ opacity: 0.45 }} />
            </View>
            <Skeleton w={56} h={10} />
          </View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm, minHeight: 28 },
  hero: { paddingVertical: S.xs, gap: S.lg },
  heroSide: { flexDirection: 'row', alignItems: 'center', gap: S.xl },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: S.lg },
  statsSide: { flex: 1, flexDirection: 'column', flexWrap: 'nowrap' },
  cardLabel: { ...font('text', 600), color: '#A7F3D0', fontSize: 13, letterSpacing: 0.2 },
  cardValue: { ...font('display', 700), color: '#F2FBF6', letterSpacing: -1.2, ...tabular },
  cardSub: { ...font('text', 500), color: '#B9D9CB', fontSize: 12 },
  glanceName: { ...font('text', 600), color: '#F2FBF6', fontSize: 14, flexShrink: 1 },
  statValue: { ...font('display', 700), color: C.text, fontSize: 20, lineHeight: 26, letterSpacing: -0.3, ...tabular },
  chartEmpty: { height: 200, gap: S.md },
  hiddenChart: { height: 120, alignItems: 'center', justifyContent: 'center', gap: S.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: C.lineStrong, borderRadius: R.md },
  holding: { flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 64, paddingVertical: S.md, paddingHorizontal: S.sm, borderRadius: R.md },
  holdingDivider: { borderTopWidth: 1, borderTopColor: C.line, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  empty: { gap: S.xxl, paddingTop: S.lg, paddingBottom: S.lg },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: S.md },
  stepNum: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: C.lineStrong, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { ...font('text', 600), color: C.accentText, fontSize: 13, ...tabular },
  csvLink: { flexDirection: 'row', alignItems: 'center', gap: S.sm, minHeight: 44, alignSelf: 'flex-start' },
  preview: { backgroundColor: C.surface, borderRadius: R.xl, borderWidth: 1, borderColor: C.line, padding: S.xl, shadowColor: C.shadow, shadowOpacity: 1, shadowRadius: 40, shadowOffset: { width: 0, height: 20 } },
  previewPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.upSoft, borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 5 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md },
  previewDot: { width: 28, height: 28, borderRadius: 14, opacity: 0.85 },
})
