import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { BusinessDashboard } from '@/features/business/BusinessDashboard'
import { setFlakyNetwork } from '@/features/ui/uiSlice'
import { exitDemo } from '@/lib/nav'
import { resetDemo } from '@/store'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { C, DEMO_ACCENT, font, R, S, T } from '@/theme'
import { PocketMark } from './PocketMark'
import { Btn, DemoBanner, Toggle } from './ui'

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
      <DemoBanner />
      <View style={styles.header}>
        <PocketMark size={30} fill={DEMO_ACCENT.accentHi} ink="#1E1503" />
        <View style={{ flex: 1 }}>
          <Text style={[T.h2, { fontSize: 18 }]} accessibilityRole="header" aria-level={1}>
            Pocket <Text style={{ ...font('display', 600), color: DEMO_ACCENT.accentText }}>Demo</Text>
          </Text>
          <Text style={T.small}>Wallet and café dashboard on one Redux store. Fictional coins, play money.</Text>
        </View>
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
    borderColor: '#1B201D',
    backgroundColor: C.app,
    overflow: 'hidden',
    boxShadow: '0 0 0 1px rgba(224,164,58,0.25), 0 30px 80px rgba(0,0,0,0.55)',
  },
  notch: { position: 'absolute', top: 8, alignSelf: 'center', width: 96, height: 22, borderRadius: R.pill, backgroundColor: '#050706', zIndex: 10 },
  screen: { flex: 1, paddingTop: 34 },
})
