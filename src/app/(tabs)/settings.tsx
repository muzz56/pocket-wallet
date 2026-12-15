import { useState } from 'react'
import { Platform, ScrollView, Text, View } from 'react-native'
import { Btn, Card, CoinIcon, Divider, Row, Toggle } from '@/components/ui'
import { setBiometricsPref, promptBiometrics } from '@/lib/secure'
import { COINS } from '@/mock/market'
import { setAlert } from '@/features/market/marketSlice'
import { lock, setBiometricsEnabled } from '@/features/security/securitySlice'
import { setFlakyNetwork, setLiveCustomers, setPriceAlerts, toggleHideBalance } from '@/features/ui/uiSlice'
import { resetDemo } from '@/store'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { C, S, T } from '@/theme'

export default function Settings() {
  const dispatch = useAppDispatch()
  const ui = useAppSelector((s) => s.ui)
  const sec = useAppSelector((s) => s.security)
  const alerts = useAppSelector((s) => s.market.alerts)
  const [confirmReset, setConfirmReset] = useState(false)

  async function toggleBio(on: boolean) {
    if (on && !(await promptBiometrics('Turn on biometric unlock'))) return
    await setBiometricsPref(on)
    dispatch(setBiometricsEnabled(on))
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.app }} contentContainerStyle={{ padding: S.lg, gap: S.lg, paddingBottom: S.xxl }}>
      <Text style={T.h1} accessibilityRole="header">
        Settings
      </Text>

      <Card title="Security">
        {sec.biometricsAvailable ? (
          <Toggle value={sec.biometricsEnabled} onChange={toggleBio} label="Unlock with biometrics" hint="Face ID, Touch ID or fingerprint, then your PIN as a fallback." />
        ) : (
          <Text style={[T.small, { paddingVertical: S.sm }]}>
            {Platform.OS === 'web' ? 'Biometric unlock is available when you run Pocket on a phone with Expo Go.' : 'No biometrics enrolled on this device. Your PIN protects the wallet.'}
          </Text>
        )}
        <Divider />
        <Btn label="Lock now" icon="lock" variant="secondary" onPress={() => dispatch(lock())} style={{ marginTop: S.md }} />
      </Card>

      <Card title="Price alerts">
        <Toggle value={ui.priceAlerts} onChange={(v) => dispatch(setPriceAlerts(v))} label="Price alerts" hint="A toast when a watched coin moves 2% from where you set it." />
        {ui.priceAlerts && (
          <View>
            <Divider />
            {COINS.map((c) => (
              <Row key={c.symbol}>
                <CoinIcon symbol={c.symbol} size={26} />
                <View style={{ flex: 1 }}>
                  <Toggle value={!!alerts[c.symbol]} onChange={(on) => dispatch(setAlert({ symbol: c.symbol, on }))} label={`${c.name} (${c.ticker})`} />
                </View>
              </Row>
            ))}
          </View>
        )}
      </Card>

      <Card title="Demo controls">
        <Toggle value={ui.hideBalance} onChange={() => dispatch(toggleHideBalance())} label="Hide balances" />
        <Toggle value={ui.flakyNetwork} onChange={(v) => dispatch(setFlakyNetwork(v))} label="Flaky network" hint="Some sends fail, so you can see optimistic updates roll back." />
        <Toggle value={ui.liveCustomers} onChange={(v) => dispatch(setLiveCustomers(v))} label="Simulate café customers" hint="Fictional customers pay Marigold Coffee Co. every few seconds." />
        <Divider />
        {confirmReset ? (
          <Row style={{ marginTop: S.md }}>
            <Btn
              label="Yes, reset"
              variant="danger"
              onPress={() => {
                setConfirmReset(false)
                resetDemo()
              }}
              style={{ flex: 1 }}
            />
            <Btn label="Cancel" variant="secondary" onPress={() => setConfirmReset(false)} style={{ flex: 1 }} />
          </Row>
        ) : (
          <Btn label="Reset demo data" icon="reset" variant="secondary" onPress={() => setConfirmReset(true)} style={{ marginTop: S.md }} />
        )}
      </Card>

      <Card title="About">
        <Text style={[T.small, { lineHeight: 19 }]}>
          Pocket is a portfolio demo: a crypto wallet and a café dashboard on one Redux store. Coins, prices, people and businesses are fictional, prices are a
          seeded random walk, and nothing touches a real chain, exchange or bank. Your PIN stays on this device.
        </Text>
      </Card>
    </ScrollView>
  )
}
