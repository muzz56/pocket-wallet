import { router } from 'expo-router'
import { useRef, useState } from 'react'
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { ActionTile, Avatar, Card, DemoBadge, Empty, Pill, Row } from '@/components/ui'
import { formatMoney, formatSigned } from '@/lib/money'
import type { Txn } from '@/mock/types'
import { useGetTransactionsQuery, useGetWalletQuery, useTopUpMutation } from '@/services/api'
import { useAppSelector, useReducedMotion } from '@/store/hooks'
import { C, NATIVE_DRIVER, R, S, T, font, mono, tabular } from '@/theme'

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
      <FlipCard balance={wallet ? (hide ? '••••' : formatMoney(wallet.balance)) : '—'} card={wallet?.card} />
      <Row style={{ justifyContent: 'space-between' }}>
        <ActionTile icon="send" label="Send" onPress={() => router.push('/demo/cash-transfer?mode=send')} />
        <ActionTile icon="request" label="Request" onPress={() => router.push('/demo/cash-transfer?mode=request')} />
        <ActionTile icon="qr" label="Pay café" onPress={() => router.push('/demo/pay-merchant')} />
        <ActionTile icon="plus" label="Add $100" busy={topping} onPress={() => topUp({ amount: 10_000 })} />
      </Row>
      <Card title="Recent">
        {isLoading ? null : !txns?.length ? <Empty text="No cash activity yet." /> : txns.slice(0, 25).map((t) => <CashRow key={t.id} t={t} />)}
      </Card>
    </ScrollView>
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
          {t.note ?? t.category} · {new Date(t.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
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

/** Balance on the front, the demo card on the back. Squash-and-swap flip (crossfade with reduced motion). */
function FlipCard({ balance, card }: { balance: string; card?: { last4: string; number: string; expiry: string; holder: string } }) {
  const [back, setBack] = useState(false)
  const anim = useRef(new Animated.Value(1)).current
  const reduced = useReducedMotion()

  function flip() {
    if (reduced) {
      Animated.timing(anim, { toValue: 0, duration: 90, useNativeDriver: NATIVE_DRIVER }).start(() => {
        setBack((b) => !b)
        Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: NATIVE_DRIVER }).start()
      })
      return
    }
    Animated.timing(anim, { toValue: 0, duration: 140, useNativeDriver: NATIVE_DRIVER }).start(() => {
      setBack((b) => !b)
      Animated.timing(anim, { toValue: 1, duration: 160, useNativeDriver: NATIVE_DRIVER }).start()
    })
  }

  const transform = reduced ? [] : [{ scaleX: anim }]
  return (
    <Pressable onPress={flip} accessibilityRole="button" accessibilityLabel={back ? 'Show balance' : 'Show card details'} accessibilityHint="Flips the card">
      <Animated.View style={[styles.card, { opacity: reduced ? anim : 1, transform }]}>
        {!back ? (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={styles.cardLabel}>Cash balance</Text>
              <DemoBadge />
            </Row>
            <Text style={[styles.balance, tabular]} aria-live="polite">
              {balance}
            </Text>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={styles.cardSub}>Spends and receives US dollars</Text>
              <Row gap={4}>
                <Icon name="flip" size={14} color="#E8D3A8" />
                <Text style={styles.cardSub}>Card</Text>
              </Row>
            </Row>
          </>
        ) : (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={styles.cardLabel}>Pocket virtual card</Text>
              <Icon name="card" size={22} color="#E8D3A8" />
            </Row>
            <Text style={[styles.number, { fontFamily: mono }]}>{card?.number ?? '•••• •••• •••• ••••'}</Text>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={styles.cardSub}>{card?.holder}</Text>
              <Text style={styles.cardSub}>EXP {card?.expiry}</Text>
            </Row>
          </>
        )}
      </Animated.View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { height: 176, borderRadius: R.xl, padding: S.xl, backgroundColor: '#2A2010', justifyContent: 'space-between', borderWidth: 1, borderColor: 'rgba(240,188,94,0.45)' },
  cardLabel: { ...font('text', 600), color: '#F5CD82', fontSize: 13 },
  balance: { ...font('display', 700), color: '#FFF6E6', fontSize: 36, letterSpacing: -1, ...tabular },
  number: { color: '#FFF6E6', fontSize: 19, letterSpacing: 1 },
  cardSub: { ...font('text', 400), color: '#E8D3A8', fontSize: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 9 },
  name: { color: C.text, fontSize: 15, fontWeight: '600' },
  amt: { color: C.text, fontSize: 14, fontWeight: '600' },
})
