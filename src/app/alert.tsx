import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { Btn, Card, Row, Segmented } from '@/components/ui'
import { pushToast } from '@/features/ui/uiSlice'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { Field, num } from '@/tracker/form'
import { CURRENCY_LABEL, money } from '@/tracker/format'
import { notificationsSupported, requestNotifications } from '@/tracker/notify'
import { addAlert, setNotifications } from '@/tracker/portfolioSlice'
import type { CoinRef } from '@/tracker/types'
import { Banner, CoinLogo, CoinSearch, SubPage, toRef, useCoinMarket, useDisplay } from '@/tracker/ui'
import { C, S, T } from '@/theme'

/** New price alert. ?coin= preselects the coin. */
export default function NewAlert() {
  const params = useLocalSearchParams<{ coin?: string }>()
  const dispatch = useAppDispatch()
  const d = useDisplay()
  const notifications = useAppSelector((s) => s.portfolio.prefs.notifications)
  const knownCoin = useAppSelector((s) => {
    if (!params.coin) return undefined
    return s.portfolio.lots.find((l) => l.coin.id === params.coin)?.coin ?? s.portfolio.watchlist.find((w) => w.id === params.coin) ?? s.portfolio.alerts.find((a) => a.coin.id === params.coin)?.coin
  })
  const [coin, setCoin] = useState<CoinRef | undefined>(knownCoin)
  const market = useCoinMarket(coin?.id ?? params.coin ?? '')
  const [direction, setDirection] = useState<'above' | 'below'>('above')
  const [target, setTarget] = useState('')
  const [tried, setTried] = useState(false)

  useEffect(() => {
    if (!coin && market && (!params.coin || market.id === params.coin)) setCoin(toRef(market))
  }, [coin, market, params.coin])

  const now = market ? d.fromUsd(market.current_price) : null
  const t = num(target)
  const error = t === null || t <= 0 ? 'Enter a target price above 0.' : null
  const already = t !== null && now !== null && (direction === 'above' ? now >= t : now <= t)

  async function save() {
    setTried(true)
    if (!coin || error || t === null) return
    dispatch(addAlert({ coin, direction, target: t, currency: d.cur }))
    if (notifications) await requestNotifications()
    dispatch(pushToast({ tone: 'success', text: `Alert set: ${coin.symbol.toUpperCase()} ${direction} ${money(t, d.cur, { price: true })}` }))
    if (router.canGoBack()) router.back()
    else router.replace('/alerts')
  }

  async function enableNotifications() {
    const ok = await requestNotifications()
    dispatch(setNotifications(ok))
  }

  const quick = now ? [-10, -5, 5, 10].map((p) => ({ p, v: Number((now * (1 + p / 100)).toPrecision(4)) })) : []

  return (
    <SubPage title="New price alert" maxWidth={560}>
      <Card style={{ gap: S.md }}>
        {coin ? (
          <Row gap={S.md}>
            <CoinLogo coin={coin} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={T.h2}>{coin.name}</Text>
              <Text style={T.small}>
                {coin.symbol.toUpperCase()}
                {now !== null ? ` · now ${d.fmt(now, { price: true, always: true })}` : ''}
              </Text>
            </View>
            <Btn small variant="ghost" label="Change" onPress={() => setCoin(undefined)} />
          </Row>
        ) : (
          <View style={{ gap: S.sm }}>
            <Text style={T.label}>Coin</Text>
            <CoinSearch autoFocus onPick={(c) => setCoin(toRef(c))} />
          </View>
        )}
      </Card>

      {coin ? (
        <Card style={{ gap: S.lg }}>
          <Segmented
            label="Alert when the price goes"
            value={direction}
            onChange={setDirection}
            options={[
              { value: 'above', label: 'Goes above' },
              { value: 'below', label: 'Goes below' },
            ]}
          />
          <Field label={`Target price (${CURRENCY_LABEL[d.cur]})`} value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder={now ? String(Number(now.toPrecision(5))) : '0.00'} error={tried ? error : null} />
          {quick.length ? (
            <Row gap={S.xs} style={{ flexWrap: 'wrap' }}>
              {quick.map((q) => (
                <Btn
                  key={q.p}
                  small
                  variant="secondary"
                  label={`${q.p > 0 ? '+' : '−'}${Math.abs(q.p)}%`}
                  accessibilityLabel={`Set target ${Math.abs(q.p)}% ${q.p > 0 ? 'above' : 'below'} the current price`}
                  onPress={() => {
                    setTarget(String(q.v))
                    setDirection(q.p > 0 ? 'above' : 'below')
                  }}
                />
              ))}
            </Row>
          ) : null}
          {already ? (
            <Banner tone="warn" icon="alert">
              The price is already {direction} this target, so the alert will fire as soon as you create it.
            </Banner>
          ) : null}
          <Text style={T.tiny}>Alerts are checked when prices refresh (about every 2 minutes) while Pocket is open. Each alert fires once.</Text>
        </Card>
      ) : null}

      {!notifications && notificationsSupported() && coin ? (
        <Card style={{ gap: S.md }}>
          <Text style={T.small}>You'll see alerts inside the app. Also get a system notification?</Text>
          <Btn small variant="secondary" icon="bell" label="Turn on notifications" onPress={enableNotifications} style={{ alignSelf: 'flex-start' }} />
        </Card>
      ) : null}

      <Btn label="Create alert" icon="bell" onPress={save} disabled={!coin} />
      {tried && error ? (
        <Text style={[T.small, { color: C.down }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </SubPage>
  )
}
