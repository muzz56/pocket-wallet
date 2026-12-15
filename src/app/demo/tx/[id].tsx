import * as Clipboard from 'expo-clipboard'
import { router, useLocalSearchParams } from 'expo-router'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { statusTone, txPrimary, txTitle } from '@/components/TxRow'
import { Btn, Card, Divider, Empty, Row, ScreenHeader } from '@/components/ui'
import { formatAsset, formatUsd, groupedAddress } from '@/lib/crypto'
import { pushToast } from '@/features/ui/uiSlice'
import { useGetCryptoTxsQuery } from '@/services/api'
import { useAppDispatch } from '@/store/hooks'
import { C, mono, R, S, T, tabular } from '@/theme'

export default function TxDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const dispatch = useAppDispatch()
  const { data, isLoading } = useGetCryptoTxsQuery()
  const tx = data?.find((t) => t.id === id)

  if (!tx) {
    return (
      <View style={{ flex: 1, backgroundColor: C.app }}>
        <ScreenHeader title="Transaction" />
        <View style={{ padding: S.lg }}>{isLoading ? null : <Empty text="That transaction is not in this demo any more." />}</View>
      </View>
    )
  }

  const tone = statusTone(tx)
  const statusText =
    tx.status === 'confirmed' ? 'Confirmed' : tx.status === 'failed' ? 'Failed' : tx.confirmations === 0 ? 'Pending' : 'Confirming'
  const fmt = (a: number, asset: typeof tx.fromAsset) => (asset === 'USD' ? formatUsd(a) : formatAsset(a, asset))

  return (
    <View style={{ flex: 1, backgroundColor: C.app }}>
      <ScreenHeader title={txTitle(tx)} onBack={() => router.replace('/demo')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: S.xl, gap: S.lg }}>
        <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.md }}>
          <View style={[styles.badge, { borderColor: tone, backgroundColor: tone + '22' }]}>
            <Icon name={tx.status === 'confirmed' ? 'check' : tx.status === 'failed' ? 'close' : 'clock'} size={30} color={tone} />
          </View>
          <Text style={[T.hero, tabular, tx.status === 'failed' && { color: C.subtle, textDecorationLine: 'line-through' }]}>{txPrimary(tx)}</Text>
          <Text style={[T.small, tabular]}>≈ {formatUsd(tx.usdValue)}</Text>
        </View>

        <Card style={{ gap: S.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: tone, fontWeight: '700', fontSize: 15 }} aria-live="polite">
              {statusText}
            </Text>
            <Text style={[T.small, tabular]}>
              {Math.min(tx.confirmations, tx.required)}/{tx.required} confirmations
            </Text>
          </Row>
          <View
            style={styles.track}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: tx.required, now: tx.confirmations }}
            accessibilityLabel="Block confirmations"
          >
            {Array.from({ length: tx.required }, (_, i) => (
              <View key={i} style={[styles.seg, { backgroundColor: tx.status === 'failed' ? C.downSoft : i < tx.confirmations ? tone : C.surface3 }]} />
            ))}
          </View>
          {tx.status === 'failed' ? (
            <Text style={{ color: C.down, fontSize: 13 }}>{tx.failureReason ?? 'The network dropped it.'} Funds were returned.</Text>
          ) : tx.status === 'pending' ? (
            <Text style={T.small}>About {(tx.blockMs / 1000).toFixed(1)} s per simulated block. You can leave this screen.</Text>
          ) : null}
        </Card>

        <Card style={{ gap: S.md }}>
          {tx.type !== 'receive' && <Detail k="Sent" v={fmt(tx.fromAmount, tx.fromAsset)} />}
          {tx.toAsset && tx.toAmount !== undefined && <Detail k="Received" v={fmt(tx.toAmount, tx.toAsset)} />}
          <Detail k={tx.type === 'send' ? 'Network fee' : tx.type === 'receive' ? 'Fee' : 'Trading fee'} v={tx.fee ? fmt(tx.fee, tx.feeAsset) : 'None'} />
          {tx.feeTier && <Detail k="Speed" v={tx.feeTier[0].toUpperCase() + tx.feeTier.slice(1)} />}
          <Detail k="Date" v={new Date(tx.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} />
          {tx.address && (
            <>
              <Divider />
              <Text style={T.small}>{tx.type === 'receive' ? 'From' : 'To'} {tx.label ?? ''}</Text>
              <Text style={styles.mono} selectable>
                {groupedAddress(tx.address)}
              </Text>
            </>
          )}
          <Divider />
          <Text style={T.small}>Transaction hash (simulated)</Text>
          <Text style={styles.mono} selectable numberOfLines={2}>
            {tx.hash}
          </Text>
          <Btn
            small
            variant="secondary"
            icon="copy"
            label="Copy hash"
            onPress={async () => {
              await Clipboard.setStringAsync(tx.hash)
              dispatch(pushToast({ tone: 'success', text: 'Hash copied' }))
            }}
            style={{ alignSelf: 'flex-start' }}
          />
        </Card>
        <Btn label="Done" onPress={() => router.replace('/demo')} />
      </ScrollView>
    </View>
  )
}

function Detail({ k, v }: { k: string; v: string }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Text style={T.small}>{k}</Text>
      <Text style={[{ color: C.text, fontSize: 14, fontWeight: '600' }, tabular]}>{v}</Text>
    </Row>
  )
}

const styles = StyleSheet.create({
  badge: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  track: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 8, borderRadius: R.sm },
  mono: { color: C.textDim, fontFamily: mono, fontSize: 13, lineHeight: 20 },
})
