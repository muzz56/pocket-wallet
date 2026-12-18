import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { formatAsset, formatUsd, shortAddress } from '@/lib/crypto'
import { COIN } from '@/mock/market'
import type { CryptoTx } from '@/mock/types'
import { C, R, S, T, tabular } from '@/theme'
import { Icon, type IconName } from './Icon'

const ICON: Record<CryptoTx['type'], IconName> = { buy: 'buy', sell: 'sell', swap: 'swap', send: 'send', receive: 'request' }

export function txTitle(t: CryptoTx) {
  const tk = (a: CryptoTx['fromAsset']) => (a === 'USD' ? 'USD' : COIN[a].ticker)
  switch (t.type) {
    case 'buy':
      return `Bought ${tk(t.toAsset ?? 'USD')}`
    case 'sell':
      return `Sold ${tk(t.fromAsset)}`
    case 'swap':
      return `${tk(t.fromAsset)} → ${tk(t.toAsset ?? 'USD')}`
    case 'send':
      return `Sent ${tk(t.fromAsset)}`
    case 'receive':
      return `Received ${tk(t.toAsset ?? 'USD')}`
  }
}

export function txPrimary(t: CryptoTx) {
  if (t.type === 'send') return formatAsset(-t.fromAmount, t.fromAsset)
  if (t.type === 'sell') return formatAsset(-t.fromAmount, t.fromAsset)
  return formatAsset(t.toAmount ?? 0, t.toAsset ?? 'USD', { sign: true })
}

export function statusTone(t: CryptoTx) {
  return t.status === 'confirmed' ? C.up : t.status === 'failed' ? C.down : C.warn
}

/** `time`: show the time of day instead of the date (the list has day headers). */
export function TxRow({ tx, time = false }: { tx: CryptoTx; time?: boolean }) {
  const pending = tx.status === 'pending'
  const when = new Date(tx.createdAt)
  const sub =
    tx.status === 'pending'
      ? `Pending · ${tx.confirmations}/${tx.required} confirmations`
      : tx.status === 'failed'
        ? 'Failed · funds returned'
        : `${time ? when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : when.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${tx.label ?? (tx.address ? shortAddress(tx.address) : formatUsd(tx.usdValue))}`
  return (
    <Pressable
      onPress={() => !tx.id.startsWith('tmp') && router.push(`/demo/tx/${tx.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${txTitle(tx)}, ${txPrimary(tx)}, ${tx.status}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: C.surface2 }]}
    >
      <View style={[styles.icon, { borderColor: statusTone(tx) }]}>
        <Icon name={tx.status === 'failed' ? 'alert' : ICON[tx.type]} size={16} color={statusTone(tx)} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.title} numberOfLines={1}>
          {txTitle(tx)}
        </Text>
        <Text style={[T.small, { color: pending ? C.warn : tx.status === 'failed' ? C.down : C.muted }]} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.amount, tabular, tx.status === 'failed' && { color: C.subtle, textDecorationLine: 'line-through' }]}>{txPrimary(tx)}</Text>
        <Text style={[T.tiny, tabular]}>{formatUsd(tx.usdValue)}</Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10, paddingHorizontal: S.xs, borderRadius: R.md },
  icon: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontSize: 15, fontWeight: '600' },
  amount: { color: C.text, fontSize: 14, fontWeight: '600' },
})
