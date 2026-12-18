import { Fragment } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { DayHeader, EnterRow, groupByDay, useNewIds } from '@/components/tactile'
import { TxRow } from '@/components/TxRow'
import { Btn, Card, Chip, Empty, Row } from '@/components/ui'
import { COINS } from '@/mock/market'
import type { CryptoTxStatus, CryptoTxType } from '@/mock/types'
import { clearActivityFilters, selectFilteredTxs, setAssetFilter, setStatusFilter, setTypeFilter } from '@/features/crypto/activitySlice'
import { useGetCryptoTxsQuery } from '@/services/api'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { C, S, T } from '@/theme'

const TYPES: (CryptoTxType | 'all')[] = ['all', 'buy', 'sell', 'swap', 'send', 'receive']
const STATUSES: (CryptoTxStatus | 'all')[] = ['all', 'pending', 'confirmed', 'failed']
const cap = (s: string) => (s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1))

export default function Activity() {
  const dispatch = useAppDispatch()
  const filters = useAppSelector((s) => s.activity)
  const { data, isLoading } = useGetCryptoTxsQuery()
  const rows = selectFilteredTxs(data, filters)
  const pending = (data ?? []).filter((t) => t.status === 'pending').length
  // New transactions slide in; changing a filter just shows the list.
  const fresh = useNewIds(
    rows.map((t) => t.id),
    `${filters.type}|${filters.status}|${filters.asset}`,
  )
  const filtered = filters.type !== 'all' || filters.status !== 'all' || filters.asset !== 'all'

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.app }} contentContainerStyle={{ padding: S.lg, gap: S.md, paddingBottom: S.xxl }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={T.h1} accessibilityRole="header">
          Activity
        </Text>
        {pending > 0 && <Text style={{ color: C.warn, fontSize: 13, fontWeight: '600' }}>{pending} pending</Text>}
      </Row>
      <FilterRow label="Type" options={TYPES} value={filters.type} onChange={(v) => dispatch(setTypeFilter(v))} />
      <FilterRow label="Status" options={STATUSES} value={filters.status} onChange={(v) => dispatch(setStatusFilter(v))} />
      <View>
        <Text style={[T.label, { marginBottom: 6 }]}>Coin</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
          <Chip small label="All" selected={filters.asset === 'all'} onPress={() => dispatch(setAssetFilter('all'))} />
          {COINS.map((c) => (
            <Chip key={c.symbol} small label={c.ticker} color={c.color} selected={filters.asset === c.symbol} onPress={() => dispatch(setAssetFilter(c.symbol))} />
          ))}
        </ScrollView>
      </View>
      <Card style={{ paddingVertical: S.sm, paddingHorizontal: S.sm }}>
        <Text style={[T.tiny, { paddingHorizontal: S.xs, paddingVertical: S.xs }]} aria-live="polite">
          {isLoading ? 'Loading…' : `${rows.length} transaction${rows.length === 1 ? '' : 's'}`}
        </Text>
        {groupByDay(rows, (t) => t.createdAt).map((g) => (
          <Fragment key={g.key}>
            <DayHeader label={g.label} />
            {g.items.map((t) => (
              <EnterRow key={t.id} isNew={fresh.has(t.id)}>
                <TxRow tx={t} time />
              </EnterRow>
            ))}
          </Fragment>
        ))}
        {!isLoading && rows.length === 0 && (
          <View style={{ gap: S.sm, padding: S.xs }}>
            <Empty text="Nothing matches these filters." />
            {filtered && <Btn small variant="secondary" label="Clear filters" onPress={() => dispatch(clearActivityFilters())} />}
          </View>
        )}
      </Card>
    </ScrollView>
  )
}

function FilterRow<V extends string>({ label, options, value, onChange }: { label: string; options: V[]; value: V; onChange: (v: V) => void }) {
  return (
    <View>
      <Text style={[T.label, { marginBottom: 6 }]}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {options.map((o) => (
          <Chip key={o} small label={cap(o)} selected={value === o} onPress={() => onChange(o)} />
        ))}
      </ScrollView>
    </View>
  )
}
