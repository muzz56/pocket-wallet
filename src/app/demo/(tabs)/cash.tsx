import { router } from 'expo-router'
import { Fragment } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { CashCard } from '@/components/demoCards'
import { DayHeader, EnterRow, groupByDay, useNewIds } from '@/components/tactile'
import { ActionTile, Avatar, Card, Empty, Pill, Row } from '@/components/ui'
import { formatSigned } from '@/lib/money'
import type { Txn } from '@/mock/types'
import { useGetTransactionsQuery, useGetWalletQuery, useTopUpMutation } from '@/services/api'
import { useAppSelector } from '@/store/hooks'
import { C, S, T, tabular } from '@/theme'

export default function Cash() {
  const { data: wallet } = useGetWalletQuery()
  const { data: txns, isLoading } = useGetTransactionsQuery()
  const [topUp, { isLoading: topping }] = useTopUpMutation()
  const hide = useAppSelector((s) => s.ui.hideBalance)

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.app }} contentContainerStyle={{ padding: S.lg, gap: S.lg, paddingBottom: S.xxl }}>
      <Text style={T.h1} accessibilityRole="header">
        Cash
      </Text>
      <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center' }}>
        <CashCard balance={wallet?.balance} card={wallet?.card} hidden={hide} />
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <ActionTile icon="send" label="Send" onPress={() => router.push('/demo/cash-transfer?mode=send')} />
        <ActionTile icon="request" label="Request" onPress={() => router.push('/demo/cash-transfer?mode=request')} />
        <ActionTile icon="qr" label="Pay café" onPress={() => router.push('/demo/pay-merchant')} />
        <ActionTile icon="plus" label="Add $100" busy={topping} onPress={() => topUp({ amount: 10_000 })} />
      </Row>
      <Card title="Recent">
        {isLoading ? null : !txns?.length ? <Empty text="No cash activity yet." /> : <Recent txns={txns.slice(0, 25)} />}
      </Card>
    </ScrollView>
  )
}

/** Grouped by day under sticky headers; a new payment slides in at the top. */
function Recent({ txns }: { txns: Txn[] }) {
  const fresh = useNewIds(txns.map((t) => t.id))
  return (
    <>
      {groupByDay(txns, (t) => t.createdAt).map((g) => (
        <Fragment key={g.key}>
          <DayHeader label={g.label} />
          {g.items.map((t) => (
            <EnterRow key={t.id} isNew={fresh.has(t.id)}>
              <CashRow t={t} />
            </EnterRow>
          ))}
        </Fragment>
      ))}
    </>
  )
}

function CashRow({ t }: { t: Txn }) {
  const pending = t.status === 'pending'
  return (
    <View style={styles.row} accessible accessibilityLabel={`${t.counterparty}, ${formatSigned(t.amount)}, ${t.status}`}>
      <Avatar name={t.counterparty} size={34} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.name} numberOfLines={1}>
          {t.counterparty}
        </Text>
        <Text style={T.small} numberOfLines={1}>
          {t.note ?? t.category} · {new Date(t.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        <Text style={[styles.amt, tabular, t.amount > 0 && { color: C.up }, t.status === 'refunded' && { textDecorationLine: 'line-through', color: C.subtle }]}>
          {formatSigned(t.amount)}
        </Text>
        {pending ? <Pill text="Pending" tone="warn" /> : t.status === 'refunded' ? <Pill text="Refunded" tone="muted" /> : t.status === 'failed' ? <Pill text="Failed" tone="down" /> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 9 },
  name: { color: C.text, fontSize: 15, fontWeight: '600' },
  amt: { color: C.text, fontSize: 14, fontWeight: '600' },
})
