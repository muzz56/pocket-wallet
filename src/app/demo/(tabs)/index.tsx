import { router } from 'expo-router'
import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Donut, Sparkline } from '@/components/charts'
import { ActionTile, Avatar, Card, CoinIcon, IconBtn, Row, Screen, Txt } from '@/components/ui'
import { formatAsset, formatPct, formatUsd } from '@/lib/crypto'
import { makeSelectPortfolio } from '@/features/market/marketSlice'
import { toggleHideBalance } from '@/features/ui/uiSlice'
import { useGetHoldingsQuery, useGetWalletQuery } from '@/services/api'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { C, R, S, T, tabular } from '@/theme'

export default function Home() {
  const dispatch = useAppDispatch()
  const { data: h } = useGetHoldingsQuery()
  const { data: wallet } = useGetWalletQuery()
  const hidden = useAppSelector((s) => s.ui.hideBalance)
  const selectPortfolio = useMemo(makeSelectPortfolio, [])
  const p = useAppSelector((s) => selectPortfolio(s, h?.holdings))
  const history = useAppSelector((s) => s.market.history)
  const up = p.change >= 0
  const mask = (s: string) => (hidden ? '••••••' : s)

  return (
    <Screen>
      <Row style={{ paddingTop: S.md }}>
        <Avatar name={wallet?.owner.name ?? 'Avery Quinn'} hue={0} />
        <View style={{ flex: 1 }}>
          <Txt variant="small">Good to see you</Txt>
          <Txt variant="h2" accessibilityRole="header">
            {wallet ? `Hi, ${wallet.owner.name.split(' ')[0]}` : 'Hi'}
          </Txt>
        </View>
        <IconBtn icon={hidden ? 'eyeOff' : 'eye'} label={hidden ? 'Show balances' : 'Hide balances'} onPress={() => dispatch(toggleHideBalance())} />
      </Row>

      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Crypto portfolio</Text>
        <Text style={[T.hero, tabular, { color: '#fff' }]} accessibilityLabel={hidden ? 'Portfolio value hidden' : `Portfolio value ${formatUsd(p.total)}`}>
          {mask(formatUsd(p.total))}
        </Text>
        <Row gap={6}>
          <View style={[styles.changePill, { backgroundColor: up ? 'rgba(52,211,153,0.22)' : 'rgba(251,113,133,0.22)' }]}>
            <Text style={[styles.changeText, tabular, { color: up ? '#a7f3d0' : '#fecdd3' }]}>
              {mask(formatUsd(p.change, { sign: true }))} · {formatPct(p.changePct)}
            </Text>
          </View>
          <Text style={styles.heroSub}>24h</Text>
        </Row>
        <Text style={[styles.heroSub, { marginTop: S.md }]}>Cash {mask(formatUsd((wallet?.balance ?? 0) / 100))} · prices are simulated</Text>
      </View>

      <Row style={{ justifyContent: 'space-between' }}>
        <ActionTile icon="buy" label="Buy" onPress={() => router.push('/demo/trade?mode=buy')} />
        <ActionTile icon="sell" label="Sell" onPress={() => router.push('/demo/trade?mode=sell')} />
        <ActionTile icon="swap" label="Swap" onPress={() => router.push('/demo/trade?mode=swap')} />
        <ActionTile icon="send" label="Send" onPress={() => router.push('/demo/send')} />
        <ActionTile icon="request" label="Receive" onPress={() => router.push('/demo/receive')} />
      </Row>

      <Card title="Coins" action={<Txt variant="tiny">24h · tap for chart</Txt>} style={{ paddingHorizontal: S.sm }}>
        {p.rows.map(({ coin, amount, value, price, change }) => (
          <Pressable
            key={coin.symbol}
            onPress={() => router.push(`/demo/coin/${coin.symbol}`)}
            accessibilityRole="button"
            accessibilityLabel={`${coin.name}, price ${formatUsd(price)}, ${formatPct(change)} in 24 hours, you hold ${hidden ? 'hidden' : formatAsset(amount, coin.symbol)}`}
            style={({ pressed }) => [styles.coinRow, pressed && { backgroundColor: C.surface2 }]}
          >
            <CoinIcon symbol={coin.symbol} size={38} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.coinName} numberOfLines={1}>
                {coin.name}
              </Text>
              <Text style={[T.small, tabular]} numberOfLines={1}>
                {formatUsd(price)}
              </Text>
            </View>
            {history && <Sparkline values={history[coin.symbol]['1D'].values} color={change >= 0 ? C.up : C.down} width={60} height={26} />}
            <View style={{ alignItems: 'flex-end', minWidth: 88 }}>
              <Text style={[styles.coinValue, tabular]}>{mask(formatUsd(value))}</Text>
              <Text style={[T.small, tabular, { color: change >= 0 ? C.up : C.down, fontWeight: '600' }]}>{formatPct(change)}</Text>
            </View>
          </Pressable>
        ))}
      </Card>

      <Card title="Allocation">
        <Row gap={S.lg}>
          <Donut
            slices={p.rows.map((r) => ({ key: r.coin.symbol, value: r.value, color: r.coin.color }))}
            center={<Text style={[T.tiny, { textAlign: 'center' }]}>{p.rows.length} coins</Text>}
          />
          <View style={{ flex: 1, gap: 6 }} accessibilityRole="list">
            {p.rows.map((r) => (
              <Row key={r.coin.symbol} gap={8}>
                <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: r.coin.color }} />
                <Text style={[T.small, { flex: 1, color: C.textDim }]}>{r.coin.ticker}</Text>
                <Text style={[T.small, tabular]}>{p.total ? Math.round((r.value / p.total) * 100) : 0}%</Text>
              </Row>
            ))}
          </View>
        </Row>
      </Card>
      <Txt variant="tiny" style={{ textAlign: 'center' }}>
        Nova, Lumen, Orbit, Ember and pUSD are fictional. No real trading or funds.
      </Txt>
    </Screen>
  )
}

const styles = StyleSheet.create({
  hero: { borderRadius: 26, padding: S.xl, backgroundColor: '#4f46e5', gap: 6, overflow: 'hidden' },
  heroLabel: { color: 'rgba(224,231,255,0.85)', fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  heroSub: { color: 'rgba(224,231,255,0.8)', fontSize: 12 },
  changePill: { borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 4 },
  changeText: { fontSize: 13, fontWeight: '700' },
  coinRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10, paddingHorizontal: S.sm, borderRadius: R.md },
  coinName: { color: C.text, fontSize: 15, fontWeight: '600' },
  coinValue: { color: C.text, fontSize: 15, fontWeight: '600' },
})
