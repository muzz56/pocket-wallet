import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { FakeQr } from '@/components/FakeQr'
import { Icon } from '@/components/Icon'
import { Btn, Card, Chip, Row, ScreenHeader, Txt } from '@/components/ui'
import { formatMoney } from '@/lib/money'
import { MERCHANT_ID, MERCHANT_NAME } from '@/mock/seed'
import type { ApiError } from '@/mock/types'
import { useGetWalletQuery, useSendMoneyMutation } from '@/services/api'
import { useIsWideWeb } from '@/store/hooks'
import { C, R, S, T, tabular } from '@/theme'

const MENU = [
  { label: 'Flat white', cents: 485 },
  { label: 'Oat latte', cents: 540 },
  { label: 'Croissant', cents: 395 },
  { label: 'Cold brew', cents: 450 },
]

/** Scan-to-pay at the fictional café. The payment lands live on its dashboard. */
export default function PayMerchant() {
  const wide = useIsWideWeb()
  const [stage, setStage] = useState<'scan' | 'scanning' | 'order' | 'paid'>('scan')
  const [items, setItems] = useState<Record<string, number>>({ 'Flat white': 1 })
  const [error, setError] = useState<string | null>(null)
  const { data: wallet } = useGetWalletQuery()
  const [sendMoney, { isLoading }] = useSendMoneyMutation()
  const total = MENU.reduce((s, m) => s + (items[m.label] ?? 0) * m.cents, 0)
  const summary = MENU.filter((m) => items[m.label])
    .map((m) => `${items[m.label]}× ${m.label}`)
    .join(', ')

  function scan() {
    setStage('scanning')
    setTimeout(() => setStage('order'), 900)
  }

  async function pay() {
    setError(null)
    try {
      await sendMoney({ contactId: MERCHANT_ID, amount: total, note: summary, channel: 'qr', counterparty: MERCHANT_NAME }).unwrap()
      setStage('paid')
    } catch (e) {
      setError((e as ApiError).message ?? 'Payment failed')
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.app }}>
      <ScreenHeader title="Pay at the counter" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: S.xl, gap: S.lg }}>
        {(stage === 'scan' || stage === 'scanning') && (
          <>
            <View style={styles.counter}>
              <Text style={[T.small, { color: '#4b4880' }]}>Counter code</Text>
              <Text style={{ color: '#100e2b', fontWeight: '700', fontSize: 16, marginBottom: S.md }}>{MERCHANT_NAME}</Text>
              <View style={{ opacity: stage === 'scanning' ? 0.5 : 1 }}>
                <FakeQr seed={7} label={`${MERCHANT_NAME} counter code (demo, not scannable)`} size={170} />
              </View>
            </View>
            <Btn label={stage === 'scanning' ? 'Reading code…' : 'Scan the counter code'} icon="qr" busy={stage === 'scanning'} onPress={scan} />
            <Txt variant="tiny">A simulated scan of a fictional café. On a real phone the camera would read the code.</Txt>
          </>
        )}

        {stage === 'order' && (
          <>
            <Card title={MERCHANT_NAME}>
              <Text style={[T.small, { marginBottom: S.md }]}>Pick your order</Text>
              {MENU.map((m) => {
                const n = items[m.label] ?? 0
                return (
                  <Row key={m.label} style={styles.item}>
                    <View style={{ flex: 1 }}>
                      <Text style={T.body}>{m.label}</Text>
                      <Text style={[T.small, tabular]}>{formatMoney(m.cents)}</Text>
                    </View>
                    <Chip small label="−" selected={false} onPress={() => setItems((s) => ({ ...s, [m.label]: Math.max(0, n - 1) }))} />
                    <Text style={[T.body, tabular, { width: 22, textAlign: 'center' }]} accessibilityLabel={`${n} ${m.label}`}>
                      {n}
                    </Text>
                    <Chip small label="+" selected={false} onPress={() => setItems((s) => ({ ...s, [m.label]: Math.min(9, n + 1) }))} />
                  </Row>
                )
              })}
              <Row style={{ justifyContent: 'space-between', marginTop: S.md }}>
                <Text style={T.h2}>Total</Text>
                <Text style={[T.h1, tabular]}>{formatMoney(total)}</Text>
              </Row>
            </Card>
            {error && (
              <View style={styles.error} accessibilityRole="alert">
                <Text style={{ color: C.down, fontSize: 13 }}>{error}</Text>
              </View>
            )}
            <Btn
              label={wallet && total > wallet.balance ? 'Not enough cash' : `Pay ${formatMoney(total)}`}
              icon="check"
              busy={isLoading}
              disabled={total <= 0 || (!!wallet && total > wallet.balance)}
              onPress={pay}
            />
          </>
        )}

        {stage === 'paid' && (
          <View style={{ alignItems: 'center', gap: S.md, paddingTop: S.xl }}>
            <View style={styles.done}>
              <Icon name="check" size={34} color={C.up} />
            </View>
            <Text style={[T.hero, tabular]}>{formatMoney(total)}</Text>
            <Text style={[T.body, { textAlign: 'center' }]}>Paid to {MERCHANT_NAME}</Text>
            <Text style={[T.small, { textAlign: 'center' }]}>
              {wide ? 'Look right: it just landed in the café’s live feed, tagged “Wallet”.' : 'Open the Business tab to see it land in the café’s live feed.'}
            </Text>
            <Btn label="Done" onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
            {!wide && <Btn label="Open Business" variant="ghost" onPress={() => router.replace('/demo/business')} style={{ alignSelf: 'stretch' }} />}
          </View>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  counter: { backgroundColor: '#fff', borderRadius: R.xl, padding: S.xl, alignItems: 'center' },
  item: { paddingVertical: 8, gap: S.sm },
  error: { backgroundColor: C.downSoft, borderRadius: R.md, padding: S.md },
  done: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: C.up, backgroundColor: C.upSoft, alignItems: 'center', justifyContent: 'center' },
})
