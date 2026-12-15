import { router } from 'expo-router'
import { useState } from 'react'
import { shallowEqual } from 'react-redux'
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { Btn, Card, Divider, Segmented, Toggle } from '@/components/ui'
import { pushToast } from '@/features/ui/uiSlice'
import { confirmAction } from '@/lib/confirm'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { clearCgCache } from '@/tracker/cg'
import { cgApi } from '@/tracker/cgApi'
import { Field } from '@/tracker/form'
import { CURRENCY_LABEL } from '@/tracker/format'
import { notificationsSupported, requestNotifications } from '@/tracker/notify'
import { clearPortfolio, setApiKey, setCurrency, setNotifications, toggleHideBalances } from '@/tracker/portfolioSlice'
import { CURRENCIES, type Currency } from '@/tracker/types'
import { Attribution, Page, PageTitle } from '@/tracker/ui'
import { C, R, S, T } from '@/theme'

const openUrl = (url: string) => (Platform.OS === 'web' ? window.open(url, '_blank', 'noopener,noreferrer') : Linking.openURL(url).catch(() => undefined))

export default function Settings() {
  const dispatch = useAppDispatch()
  const prefs = useAppSelector((s) => s.portfolio.prefs)
  const counts = useAppSelector((s) => ({ lots: s.portfolio.lots.length, watch: s.portfolio.watchlist.length, alerts: s.portfolio.alerts.length }), shallowEqual)
  const [key, setKey] = useState(prefs.apiKey)
  const supported = notificationsSupported()

  async function onNotifications(on: boolean) {
    if (!on) return dispatch(setNotifications(false))
    const ok = await requestNotifications()
    dispatch(setNotifications(ok))
    if (!ok) dispatch(pushToast({ tone: 'error', text: 'Notifications are blocked. Allow them for this site or app in your system settings.' }))
  }

  function saveKey() {
    dispatch(setApiKey(key))
    dispatch(cgApi.util.resetApiState())
    dispatch(pushToast({ tone: 'success', text: key.trim() ? 'Demo API key saved on this device.' : 'API key removed. Using the keyless public API.' }))
  }

  async function deleteAll() {
    const ok = await confirmAction(
      'Delete all data?',
      `This removes ${counts.lots} lot(s), ${counts.watch} watchlist coin(s), ${counts.alerts} alert(s) and cached prices from this device. It can't be undone. Export a CSV first if you want a copy.`,
    )
    if (!ok) return
    dispatch(clearPortfolio())
    await clearCgCache()
    dispatch(cgApi.util.resetApiState())
    dispatch(pushToast({ tone: 'info', text: 'All portfolio data deleted from this device.' }))
  }

  return (
    <Page>
      <PageTitle title="Settings" />

      <Card style={{ gap: S.md }} title="Display">
        <View style={{ gap: S.sm }}>
          <Text style={T.label}>Currency</Text>
          <Segmented<Currency> label="Display currency" value={prefs.currency} onChange={(c) => dispatch(setCurrency(c))} options={CURRENCIES.map((c) => ({ value: c, label: CURRENCY_LABEL[c] }))} />
          <Text style={T.tiny}>Prices come from CoinGecko in USD and are converted with its daily exchange rates. Your buy prices stay in the currency you entered them in.</Text>
        </View>
        <Divider />
        <Toggle label="Privacy mode" hint="Hide balances and amounts. Prices stay visible." value={prefs.hideBalances} onChange={() => dispatch(toggleHideBalances())} />
      </Card>

      <Card style={{ gap: S.md }} title="Price alerts">
        {supported ? (
          <Toggle
            label="System notifications"
            hint={Platform.OS === 'web' ? 'Browser notifications while this tab is open.' : 'Local notifications while Pocket is open or in the background.'}
            value={prefs.notifications}
            onChange={onNotifications}
          />
        ) : (
          <Text style={T.small}>This browser doesn't support notifications. Alerts still show inside the app.</Text>
        )}
        <Btn small variant="secondary" icon="bell" label="Manage alerts" onPress={() => router.push('/alerts')} style={{ alignSelf: 'flex-start' }} />
      </Card>

      <Card style={{ gap: S.md }} title="Your data">
        <View style={styles.shield}>
          <Icon name="shield" size={18} color={C.accentHi} />
          <Text style={[T.small, { flex: 1, color: C.textDim }]}>Your data stays on this device. There's no account and no server: holdings, watchlist and alerts live in this browser's storage (or the app's storage on a phone).</Text>
        </View>
        <View style={styles.btnRow}>
          <Btn small variant="secondary" icon="download" label="Export CSV" onPress={() => router.push('/csv?tab=export')} />
          <Btn small variant="secondary" icon="upload" label="Import CSV" onPress={() => router.push('/csv?tab=import')} />
          <Btn small variant="danger" icon="trash" label="Delete all data" onPress={deleteAll} />
        </View>
      </Card>

      <Card style={{ gap: S.md }} title="CoinGecko API">
        <Text style={T.small}>
          Pocket uses CoinGecko's free public API with no key. It's shared and rate-limited (a few calls a minute), so Pocket caches responses and backs off when limited. For faster refreshes, add your own free CoinGecko Demo key. It's stored only on this device and sent only to CoinGecko.
        </Text>
        <Field
          label="Demo API key (optional)"
          value={key}
          onChangeText={setKey}
          placeholder="CG-…"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          hint={prefs.apiKey ? 'A key is saved.' : 'Not set. Using the keyless public API.'}
        />
        <View style={styles.btnRow}>
          <Btn small label="Save key" onPress={saveKey} disabled={key.trim() === prefs.apiKey} />
          <Btn small variant="ghost" label="Get a free Demo key" onPress={() => openUrl('https://www.coingecko.com/en/api/pricing')} />
        </View>
      </Card>

      <Card style={{ gap: S.md }} title="About">
        <Text style={T.small}>
          Pocket tracks prices; it doesn't trade, hold or move crypto. Not financial advice. Prices can be delayed or wrong; check before acting on them. Crypto is volatile and you can lose money.
        </Text>
        <Text style={T.small}>
          Market data is provided by CoinGecko and remains CoinGecko's property, used under its API terms. Pocket isn't affiliated with or endorsed by CoinGecko, and the data comes with no warranty from Pocket.
        </Text>
        <Attribution />
      </Card>

      <Pressable onPress={() => router.push('/demo')} accessibilityRole="link" accessibilityLabel="Open Demo: wallet and merchant, a simulation with fictional coins and money" style={styles.demo}>
        <View style={styles.demoBadge}>
          <Text style={styles.demoBadgeText}>DEMO · SIMULATION</Text>
        </View>
        <Text style={[T.h2, { color: '#fde68a' }]}>Wallet & merchant demo</Text>
        <Text style={[T.small, { color: '#fcd34d' }]}>A separate simulated crypto wallet and café dashboard with fictional coins and money. Nothing there is real or touches your portfolio.</Text>
      </Pressable>
    </Page>
  )
}

const styles = StyleSheet.create({
  shield: { flexDirection: 'row', gap: S.sm, alignItems: 'flex-start' },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  demo: { borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(252,211,77,0.5)', backgroundColor: 'rgba(252,211,77,0.06)', borderRadius: R.lg, padding: S.lg, gap: 6 },
  demoBadge: { alignSelf: 'flex-start', backgroundColor: '#fcd34d', borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 2 },
  demoBadgeText: { color: '#1c1400', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
})
