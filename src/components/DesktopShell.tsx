import type { ReactNode } from 'react'
import { svgHidden } from '@/components/Icon'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Svg, Defs, LinearGradient, Rect, Stop, Path } from 'react-native-svg'
import { BusinessDashboard } from '@/features/business/BusinessDashboard'
import { setFlakyNetwork } from '@/features/ui/uiSlice'
import { exitDemo } from '@/lib/nav'
import { resetDemo } from '@/store'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { C, R, S, T } from '@/theme'
import { Btn, DemoBadge, Toggle } from './ui'

function Logo() {
  return (
    <Svg width={32} height={32} viewBox="0 0 64 64" {...svgHidden}>
      <Defs>
        <LinearGradient id="logo" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#818cf8" />
          <Stop offset="1" stopColor="#4f46e5" />
        </LinearGradient>
      </Defs>
      <Rect width={64} height={64} rx={16} fill="url(#logo)" />
      <Path d="M22 48V16h13a10 10 0 0 1 0 20H22" stroke="#fff" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

/**
 * Wide web layout: the wallet in a phone frame on the left, the café's
 * dashboard on the right. Both read one Redux store, so a payment from the
 * wallet shows up in the dashboard's live feed at once.
 */
export function DesktopShell({ wallet }: { wallet: ReactNode }) {
  const dispatch = useAppDispatch()
  const flaky = useAppSelector((s) => s.ui.flakyNetwork)

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Logo />
        <View style={{ flex: 1 }}>
          <Text style={[T.h2, { fontSize: 18 }]} accessibilityRole="header" aria-level={1}>
            Demo: wallet & merchant
          </Text>
          <Text style={T.small}>A simulation with fictional coins and money · wallet and café dashboard on one Redux store</Text>
        </View>
        <DemoBadge />
        <View style={{ width: 190 }}>
          <Toggle value={flaky} onChange={(v) => dispatch(setFlakyNetwork(v))} label="Flaky network" />
        </View>
        <Btn small variant="secondary" icon="reset" label="Reset demo" onPress={() => resetDemo()} />
        <Btn small icon="back" label="Back to tracker" onPress={exitDemo} />
      </View>
      <View style={styles.body}>
        <View style={styles.phoneCol}>
          <View style={styles.phone} accessibilityLabel="Pocket wallet" role="region">
            <View style={styles.notch} />
            <View style={styles.screen}>{wallet}</View>
          </View>
          <Text style={[T.tiny, { textAlign: 'center', marginTop: S.md, maxWidth: 360 }]}>
            The same app runs on iOS and Android through Expo Go. Fictional coins and simulated prices.
          </Text>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: S.xl, paddingLeft: S.sm }} accessibilityLabel="Business dashboard" role="region">
          <BusinessDashboard />
        </ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.lg,
    paddingHorizontal: S.xl,
    paddingVertical: S.md,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    backgroundColor: C.bg,
  },
  body: { flex: 1, flexDirection: 'row', minHeight: 0 },
  phoneCol: { padding: S.xl, alignItems: 'center', justifyContent: 'center' },
  phone: {
    width: 390,
    height: 800,
    maxHeight: '100%',
    flexShrink: 1,
    borderRadius: 48,
    borderWidth: 10,
    borderColor: '#1c1a3f',
    backgroundColor: C.app,
    overflow: 'hidden',
    boxShadow: '0 30px 80px rgba(0,0,0,0.55)',
  },
  notch: { position: 'absolute', top: 8, alignSelf: 'center', width: 96, height: 22, borderRadius: R.pill, backgroundColor: '#05040f', zIndex: 10 },
  screen: { flex: 1, paddingTop: 34 },
})
