import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Icon } from '@/components/Icon'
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
      <Pressable
        onPress={() => router.push(`/asset/${alert.coin.id}`)}
        accessibilityRole="button"
        accessibilityLabel={`${label}. Open ${alert.coin.name}`}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.main, (pressed || hovered) && { backgroundColor: C.surface2 }]}
      >
        <CoinLogo coin={alert.coin} size={32} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.title} numberOfLines={1}>
              {alert.coin.symbol.toUpperCase()}
            </Text>
            <Icon name={alert.direction === 'above' ? 'arrowUpRight' : 'arrowDownRight'} size={15} color={C.muted} strokeWidth={2.25} />
            <Text style={styles.title} numberOfLines={1}>
              {alert.direction === 'above' ? 'above' : 'below'} {target}
            </Text>
          </View>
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
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 56, paddingVertical: 10, paddingHorizontal: S.xs, borderRadius: R.md, minWidth: 0 },
  title: { ...T.h3, ...tabular },
})
