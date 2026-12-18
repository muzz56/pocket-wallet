import { router } from 'expo-router'
import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Donut, Sparkline } from '@/components/charts'
import { CashCard, CryptoCard } from '@/components/demoCards'
import { CardStack } from '@/components/tactile'
import { ActionTile, Avatar, Card, CoinIcon, IconBtn, Row, Screen, Txt } from '@/components/ui'
import { formatPct, formatUsd } from '@/lib/crypto'
import { makeSelectPortfolio } from '@/features/market/marketSlice'
import { toggleHideBalance } from '@/features/ui/uiSlice'
import { useGetHoldingsQuery, useGetWalletQuery } from '@/services/api'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { Delta } from '@/tracker/ui'
import { C, R, S, T, tabular } from '@/theme'

export default function Home() {
  const dispatch = useAppDispatch()
  const { data: h } = useGetHoldingsQuery()
  const { data: wallet } = useGetWalletQuery()
  const hidden = useAppSelector((s) => s.ui.hideBalance)
  const selectPortfolio = useMemo(makeSelectPortfolio, [])
  const p = useAppSelector((s) => selectPortfolio(s, h?.holdings))
  const history = useAppSelector((s) => s.market.history)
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

      <CardStack
        cards={[
          {
            key: 'crypto',
            name: 'crypto portfolio card',
            node: (
              <CryptoCard
                total={p.total}
                change={p.change}
                changePct={p.changePct}
                cash={(wallet?.balance ?? 0) / 100}
                rows={p.rows.map((r) => ({ ticker: r.coin.ticker, value: r.value, change: r.change }))}
                hidden={hidden}
              />
            ),
          },
          { key: 'cash', name: 'cash card', node: <CashCard balance={wallet?.balance} card={wallet?.card} hidden={hidden} /> },
        ]}
      />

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
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.coinRow, (pressed || hovered) && { backgroundColor: C.surface2 }]}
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
              <Delta v={change} size={12}>
                {formatPct(change)}
              </Delta>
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
  coinRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10, paddingHorizontal: S.sm, borderRadius: R.md },
  coinName: { ...T.h3 },
  coinValue: { ...T.bodyStrong },
})
