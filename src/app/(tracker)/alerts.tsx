import { router } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { Btn, Card } from '@/components/ui'
import { useAppSelector } from '@/store/hooks'
import { AlertRow } from '@/tracker/AlertRow'
import { notificationsSupported } from '@/tracker/notify'
import { Banner, Disclaimer, NetBanner, Page, PageTitle, UpdatedAt, useTrackedMarkets } from '@/tracker/ui'
import { C, S, T } from '@/theme'

export default function Alerts() {
  const alerts = useAppSelector((s) => s.portfolio.alerts)
  const notifications = useAppSelector((s) => s.portfolio.prefs.notifications)
  const markets = useTrackedMarkets()
  const active = alerts.filter((a) => !a.triggeredAt)
  const fired = alerts.filter((a) => a.triggeredAt).sort((a, b) => (b.triggeredAt ?? '').localeCompare(a.triggeredAt ?? ''))

  return (
    <Page>
      <PageTitle title="Price alerts" sub="Checked each time prices refresh (about every 2 minutes) while Pocket is open" right={<Btn small icon="plus" label="New alert" onPress={() => router.push('/alert')} />} />
      <NetBanner at={markets.at} stale={markets.stale} />
      {!notifications && notificationsSupported() ? (
        <Pressable onPress={() => router.push('/settings')} accessibilityRole="link">
          <Banner tone="info" icon="info">
            Alerts show inside the app. Turn on notifications in Settings to also get a system notification.
          </Banner>
        </Pressable>
      ) : null}
      <Card title={`Active (${active.length})`}>
        {active.length ? active.map((a) => <AlertRow key={a.id} alert={a} />) : <EmptyAlerts />}
      </Card>
      {fired.length ? (
        <Card title={`Triggered (${fired.length})`}>
          <Text style={[T.small, { marginBottom: S.xs }]}>Each alert fires once. Re-arm it to watch again.</Text>
          {fired.map((a) => (
            <AlertRow key={a.id} alert={a} />
          ))}
        </Card>
      ) : null}
      <UpdatedAt at={markets.at} />
      <Disclaimer />
    </Page>
  )
}

function EmptyAlerts() {
  return (
    <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.lg }}>
      <Icon name="bell" size={28} color={C.subtle} />
      <Text style={[T.small, { textAlign: 'center' }]}>No alerts yet. Get told when a coin goes above or below a price.</Text>
      <Btn small variant="secondary" icon="plus" label="Create an alert" onPress={() => router.push('/alert')} />
    </View>
  )
}

