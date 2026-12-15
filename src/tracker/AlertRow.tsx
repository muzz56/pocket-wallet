import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { IconBtn, Pill } from '@/components/ui'
import { useAppDispatch } from '@/store/hooks'
import { C, R, S, T, tabular } from '@/theme'
import { convert } from './calc'
import { money, pct } from './format'
import { rearmAlert, removeAlert } from './portfolioSlice'
import type { PriceAlert } from './types'
import { CoinLogo, useDisplay, useTrackedMarkets } from './ui'

export function AlertRow({ alert }: { alert: PriceAlert }) {
  const dispatch = useAppDispatch()
  const d = useDisplay()
  const markets = useTrackedMarkets()
  const m = markets.map.get(alert.coin.id)
  const now = m ? convert(m.current_price, 'usd', alert.currency, d.fx) : null
  const gap = now ? ((alert.target - now) / now) * 100 : null
  const target = money(alert.target, alert.currency, { price: true })
  const label = `${alert.coin.name} ${alert.direction} ${target}`
  return (
    <View style={styles.row}>
      <Pressable onPress={() => router.push(`/asset/${alert.coin.id}`)} accessibilityRole="button" accessibilityLabel={`${label}. Open ${alert.coin.name}`} style={styles.main}>
        <CoinLogo coin={alert.coin} size={32} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title} numberOfLines={1}>
            {alert.coin.symbol.toUpperCase()} {alert.direction === 'above' ? '≥' : '≤'} {target}
          </Text>
          <Text style={T.tiny} numberOfLines={1}>
            {alert.triggeredAt
              ? `Triggered ${new Date(alert.triggeredAt).toLocaleString()}`
              : now !== null
                ? `Now ${money(now, alert.currency, { price: true })} · ${pct(gap)} to go`
                : 'Waiting for price…'}
          </Text>
        </View>
        {alert.triggeredAt ? <Pill text="Fired" tone="warn" /> : null}
      </Pressable>
      {alert.triggeredAt ? <IconBtn icon="reset" label={`Re-arm alert: ${label}`} onPress={() => dispatch(rearmAlert(alert.id))} color={C.muted} size={18} /> : null}
      <IconBtn icon="trash" label={`Delete alert: ${label}`} onPress={() => dispatch(removeAlert(alert.id))} color={C.muted} size={18} />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.xs, borderRadius: R.md },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10, minWidth: 0 },
  title: { color: C.text, fontSize: 15, fontWeight: '600', ...tabular },
})
