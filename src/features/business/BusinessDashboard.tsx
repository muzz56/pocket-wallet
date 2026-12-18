import { Fragment, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { AreaChart } from '@/components/charts'
import { Icon } from '@/components/Icon'
import { DayHeader, ds, EnterRow, groupByDay, Rolling, useNewIds } from '@/components/tactile'
import { Avatar, Btn, Card, Chip, Empty, Pill, Row, Segmented, Toggle } from '@/components/ui'
import { formatCompact, formatMoney, formatSigned } from '@/lib/money'
import type { FeedEvent, MerchantPayment, Payout } from '@/mock/types'
import { MERCHANT_NAME } from '@/mock/seed'
import { setLiveCustomers } from '@/features/ui/uiSlice'
import {
  useCreatePayoutMutation,
  useGetFeedQuery,
  useGetMerchantQuery,
  useGetPaymentsQuery,
  useGetPayoutsQuery,
  useGetRevenueQuery,
  useRefundPaymentMutation,
} from '@/services/api'
import { useAppDispatch, useAppSelector, useNow } from '@/store/hooks'
import { C, DEMO_ACCENT, font, R, S, T, tabular } from '@/theme'

function timeAgo(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** The café's business dashboard. Reads the same store as the wallet, so wallet payments show up live. */
export function BusinessDashboard() {
  const dispatch = useAppDispatch()
  const live = useAppSelector((s) => s.ui.liveCustomers)
  const { data: m } = useGetMerchantQuery()
  const [width, setWidth] = useState(0)
  const cols = width >= 900 ? 4 : 2
  const split = width >= 900

  return (
    <View style={{ gap: S.lg }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Row style={{ flexWrap: 'wrap' }} gap={S.md}>
        <Avatar name="Marigold Coffee" hue={3} />
        <View style={{ flex: 1, minWidth: 160 }}>
          <Text style={T.h1} numberOfLines={1} accessibilityRole="header">
            {m?.name ?? MERCHANT_NAME}
          </Text>
          <Text style={T.small}>Pocket Business · fictional café</Text>
        </View>
        <View style={{ minWidth: 210 }}>
          <Toggle value={live} onChange={(v) => dispatch(setLiveCustomers(v))} label="Simulate customers" />
        </View>
      </Row>

      <View style={styles.kpis}>
        <Kpi cols={cols} label="Available" value={m && formatMoney(m.available)} hint="Ready to pay out" />
        <Kpi cols={cols} label="Today" value={m && formatMoney(m.today)} hint={m ? `${m.todayCount} payments` : undefined} />
        <Kpi cols={cols} label="In transit" value={m && formatMoney(m.pending)} hint="On its way to the bank" />
        <Kpi cols={cols} label="Refunds · 7 days" value={m && formatMoney(m.weekRefunds)} hint={m ? `of ${m.weekCount} payments` : undefined} />
      </View>

      <View style={{ flexDirection: split ? 'row' : 'column', gap: S.lg }}>
        <View style={{ flex: split ? 1 : undefined, minWidth: 0 }}>
          <RevenueCard />
        </View>
        <View style={{ width: split ? 320 : undefined }}>
          <LiveFeed live={live} />
        </View>
      </View>

      <View style={{ flexDirection: width >= 1100 ? 'row' : 'column', gap: S.lg }}>
        <View style={{ flex: width >= 1100 ? 1 : undefined, minWidth: 0 }}>
          <Payments />
        </View>
        <View style={{ flex: width >= 1100 ? 1 : undefined, minWidth: 0 }}>
          <Payouts wide={width >= 560} />
        </View>
      </View>
    </View>
  )
}

function Kpi({ label, value, hint, cols }: { label: string; value?: string; hint?: string; cols: number }) {
  return (
    <View style={[styles.kpi, { width: cols === 4 ? '23.5%' : '48.5%' }]} {...ds({ depth: 'raised' })}>
      <Text style={T.small}>{label}</Text>
      {value ? <Rolling value={value} style={styles.kpiValue} /> : <Text style={styles.kpiValue}>—</Text>}
      {hint ? (
        <Text style={T.tiny} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  )
}

const RANGES = [7, 14, 30] as const

function RevenueCard() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(14)
  const [table, setTable] = useState(false)
  const { data } = useGetRevenueQuery({ days })
  const points = (data ?? []).map((p) => ({ ...p, net: p.gross - p.refunds }))
  const total = points.reduce((s, p) => s + p.net, 0)
  const best = points.reduce<(typeof points)[number] | null>((b, p) => (!b || p.net > b.net ? p : b), null)

  return (
    <Card
      title="Net revenue"
      action={
        <Row>
          <View style={{ width: 150 }}>
            <Segmented label="Date range" value={String(days)} onChange={(v) => setDays(Number(v) as 7 | 14 | 30)} options={RANGES.map((r) => ({ value: String(r), label: `${r}D` }))} />
          </View>
          <Chip small label={table ? 'Chart' : 'Table'} selected={false} onPress={() => setTable((t) => !t)} />
        </Row>
      }
    >
      <Row style={{ flexWrap: 'wrap', marginBottom: S.md }} gap={S.md}>
        <Text style={[T.h1, tabular]}>{formatMoney(total)}</Text>
        <Text style={T.small}>
          last {days} days{best ? ` · best day ${best.label} (${formatMoney(best.net)})` : ''}
        </Text>
      </Row>
      {table ? (
        <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled>
          <Row style={styles.th}>
            <Text style={[styles.thText, { flex: 1 }]}>Day</Text>
            <Text style={[styles.thText, styles.num]}>Gross</Text>
            <Text style={[styles.thText, styles.num]}>Refunds</Text>
            <Text style={[styles.thText, styles.num]}>Net</Text>
          </Row>
          {[...points].reverse().map((p) => (
            <Row key={p.date} style={styles.tr}>
              <Text style={[T.small, { flex: 1, color: C.text }]}>{p.label}</Text>
              <Text style={[T.small, styles.num, tabular, { color: C.text }]}>{formatMoney(p.gross)}</Text>
              <Text style={[T.small, styles.num, tabular]}>{p.refunds ? `−${formatMoney(p.refunds)}` : '—'}</Text>
              <Text style={[T.small, styles.num, tabular, { color: C.text, fontWeight: '600' }]}>{formatMoney(p.net)}</Text>
            </Row>
          ))}
        </ScrollView>
      ) : points.length > 1 ? (
        <AreaChart
          values={points.map((p) => p.net)}
          height={220}
          axes
          color={DEMO_ACCENT.accentHi}
          format={(v) => formatMoney(Math.round(v))}
          label={(i) => points[i]?.label ?? ''}
          xTick={(i) => points[i]?.label ?? ''}
          axisFormat={(v) => formatCompact(v)}
          accessibilityLabel={`Area chart of daily net revenue over the last ${days} days, totalling ${formatMoney(total)}. Use the Table button for exact numbers.`}
        />
      ) : (
        <View style={{ height: 220 }} />
      )}
    </Card>
  )
}

const FEED_ICON = { payment: 'request', refund: 'refund', payout: 'bank' } as const
const FEED_TONE = { payment: C.up, refund: C.down, payout: C.info } as const

function LiveFeed({ live }: { live: boolean }) {
  const { data } = useGetFeedQuery()
  const now = useNow(15_000)
  const events = (data ?? []).slice(0, 20)
  const fresh = useNewIds(events.map((e) => e.id))
  return (
    <Card
      title="Live activity"
      action={
        <Row gap={6}>
          <View style={[styles.liveDot, { backgroundColor: live ? C.up : C.subtle }]} />
          <Text style={T.small}>{live ? 'Customers walking in' : 'Paused'}</Text>
        </Row>
      }
    >
      <ScrollView style={{ maxHeight: 340 }} nestedScrollEnabled accessibilityLabel="Live payments, refunds and payouts">
        <View aria-live="polite">
          {events.map((e) => (
            <EnterRow key={e.id} isNew={fresh.has(e.id)}>
              <FeedRow e={e} now={now} />
            </EnterRow>
          ))}
        </View>
      </ScrollView>
      <Text style={[T.tiny, { marginTop: S.md }]}>Pay the café from the wallet (Cash → Pay café, or Send) and it appears here, tagged “Wallet”.</Text>
    </Card>
  )
}

function FeedRow({ e, now }: { e: FeedEvent; now: number }) {
  const tone = FEED_TONE[e.type]
  return (
    <View style={[styles.feedRow, e.fromWallet && styles.walletRow]} accessible accessibilityLabel={`${e.title}${e.fromWallet ? ', from the wallet' : ''}, ${formatSigned(e.amount)}, ${e.detail}`}>
      <View style={[styles.feedIcon, { backgroundColor: tone + '22' }]}>
        <Icon name={FEED_ICON[e.type]} size={15} color={tone} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Row gap={6}>
          <Text style={styles.feedTitle} numberOfLines={1}>
            {e.title}
          </Text>
          {e.fromWallet && <WalletTag />}
        </Row>
        <Text style={T.tiny} numberOfLines={1}>
          {e.detail} · {timeAgo(e.at, now)}
        </Text>
      </View>
      <Text style={[styles.feedAmt, tabular, { color: e.amount > 0 ? C.up : C.textDim }]}>{formatSigned(e.amount)}</Text>
    </View>
  )
}

function WalletTag() {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>WALLET</Text>
    </View>
  )
}

function RefundCell({ p }: { p: MerchantPayment }) {
  const [confirming, setConfirming] = useState(false)
  const [refund] = useRefundPaymentMutation()
  if (p.status === 'refunded') return <Text style={T.tiny}>Refunded</Text>
  if (confirming)
    return (
      <Row gap={4}>
        <Btn
          small
          variant="danger"
          label="Confirm"
          accessibilityLabel={`Confirm refund of ${formatMoney(p.amount)} to ${p.customer}`}
          onPress={() => {
            setConfirming(false)
            refund({ paymentId: p.id, amount: p.amount })
          }}
        />
        <Btn small variant="ghost" label="Cancel" onPress={() => setConfirming(false)} />
      </Row>
    )
  return <Btn small variant="secondary" icon="refund" label="Refund" accessibilityLabel={`Refund ${formatMoney(p.amount)} to ${p.customer}`} onPress={() => setConfirming(true)} />
}

function Payments() {
  const { data } = useGetPaymentsQuery()
  const [limit, setLimit] = useState(8)
  const [walletOnly, setWalletOnly] = useState(false)
  const rows = (data ?? []).filter((p) => !walletOnly || p.walletTxnId)
  const shown = rows.slice(0, limit)
  const fresh = useNewIds(
    shown.map((p) => p.id),
    walletOnly,
  )
  return (
    <Card title="Payments" action={<Chip small label="From the wallet only" selected={walletOnly} onPress={() => setWalletOnly((v) => !v)} />}>
      {rows.length === 0 ? (
        <Empty text="No wallet payments yet. Pay the café from the wallet to see one here." />
      ) : (
        groupByDay(shown, (p) => p.createdAt).map((g) => (
          <Fragment key={g.key}>
            <DayHeader label={g.label} />
            {g.items.map((p) => (
              <EnterRow key={p.id} isNew={fresh.has(p.id)}>
                <View style={[styles.payRow, p.walletTxnId && styles.walletRow]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Row gap={6}>
                      <Text style={styles.feedTitle} numberOfLines={1}>
                        {p.customer}
                      </Text>
                      {p.walletTxnId && <WalletTag />}
                    </Row>
                    <Text style={T.tiny} numberOfLines={1}>
                      {p.method}
                      {` · ${new Date(p.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`}
                    </Text>
                  </View>
                  <Text style={[styles.feedAmt, tabular, p.status === 'refunded' && { color: C.subtle, textDecorationLine: 'line-through' }]}>{formatMoney(p.amount)}</Text>
                  <View style={{ minWidth: 92, alignItems: 'flex-end' }}>
                    <RefundCell p={p} />
                  </View>
                </View>
              </EnterRow>
            ))}
          </Fragment>
        ))
      )}
      {rows.length > limit && <Btn small variant="ghost" label={`Show more (${rows.length - limit} older)`} onPress={() => setLimit((l) => l + 10)} style={{ marginTop: S.sm }} />}
    </Card>
  )
}

const PAYOUT: Record<Payout['status'], { label: string; tone: 'up' | 'info' | 'muted' }> = {
  paid: { label: 'Paid', tone: 'up' },
  in_transit: { label: 'In transit', tone: 'info' },
  scheduled: { label: 'Scheduled', tone: 'muted' },
}

function Payouts({ wide }: { wide: boolean }) {
  const { data } = useGetPayoutsQuery()
  const { data: m } = useGetMerchantQuery()
  const [payout, { isLoading }] = useCreatePayoutMutation()
  const canPay = (m?.available ?? 0) > 0
  return (
    <Card title="Payouts" action={<Btn small icon="bolt" label={`Instant payout${m && canPay ? ` · ${formatMoney(m.available)}` : ''}`} busy={isLoading} disabled={!canPay} onPress={() => payout()} />}>
      {(data ?? []).slice(0, 7).map((p) => (
        <View key={p.id} style={styles.payRow}>
          <View style={{ width: 92 }}>
            <Pill text={PAYOUT[p.status].label} tone={PAYOUT[p.status].tone} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.small, { color: C.text }, tabular]}>Arrives {new Date(p.arrivalDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</Text>
            {wide && (
              <Text style={T.tiny} numberOfLines={1}>
                {p.destination}
              </Text>
            )}
          </View>
          <Text style={[styles.feedAmt, tabular]}>{formatMoney(p.amount)}</Text>
        </View>
      ))}
    </Card>
  )
}

const styles = StyleSheet.create({
  kpis: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: S.md },
  kpi: { backgroundColor: C.surface, borderRadius: R.xl, borderWidth: 1, borderColor: C.line, padding: S.lg, gap: 2 },
  kpiValue: { ...font('display', 700), color: C.text, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, marginTop: 2, ...tabular },
  th: { paddingBottom: 6, borderBottomWidth: 1, borderColor: C.line },
  thText: { color: C.muted, fontSize: 12, fontWeight: '600' },
  num: { width: 84, textAlign: 'right' },
  tr: { paddingVertical: 7, borderBottomWidth: 1, borderColor: C.line },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  feedRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 8, paddingHorizontal: S.sm, borderRadius: R.md },
  walletRow: { backgroundColor: 'rgba(224,164,58,0.08)', borderWidth: 1, borderColor: 'rgba(224,164,58,0.3)' },
  feedIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  feedTitle: { color: C.text, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  feedAmt: { color: C.text, fontSize: 14, fontWeight: '600' },
  tag: { backgroundColor: 'rgba(224,164,58,0.2)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  tagText: { color: '#F5CD82', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 9, paddingHorizontal: S.sm, borderRadius: R.md, borderBottomWidth: 1, borderBottomColor: C.line },
})
