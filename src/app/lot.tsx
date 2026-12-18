import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { Btn, Card, Chip, Row } from '@/components/ui'
import { pushToast } from '@/features/ui/uiSlice'
import { confirmAction } from '@/lib/confirm'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { convert } from '@/tracker/calc'
import { Field, num } from '@/tracker/form'
import { CURRENCY_LABEL, isValidDate, money, today } from '@/tracker/format'
import { addLot, removeLot, updateLot } from '@/tracker/portfolioSlice'
import { CURRENCIES, type CoinRef, type Currency } from '@/tracker/types'
import { CoinLogo, CoinSearch, SubPage, toRef, useCoinMarket, useDisplay, useFx } from '@/tracker/ui'
import { C, S, T } from '@/theme'

/** Add a purchase (lot), or edit one with ?id=. ?coin= preselects the coin. */
export default function LotScreen() {
  const params = useLocalSearchParams<{ id?: string; coin?: string }>()
  const dispatch = useAppDispatch()
  const d = useDisplay()
  const existing = useAppSelector((s) => (params.id ? s.portfolio.lots.find((l) => l.id === params.id) : undefined))
  const knownCoin = useAppSelector((s) => {
    if (!params.coin) return undefined
    return s.portfolio.lots.find((l) => l.coin.id === params.coin)?.coin ?? s.portfolio.watchlist.find((w) => w.id === params.coin) ?? s.portfolio.alerts.find((a) => a.coin.id === params.coin)?.coin
  })

  const [coin, setCoin] = useState<CoinRef | undefined>(existing?.coin ?? knownCoin)
  const market = useCoinMarket(coin?.id ?? params.coin ?? '')
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '')
  const [price, setPrice] = useState(existing ? String(existing.price) : '')
  const [currency, setCurrency] = useState<Currency>(existing?.currency ?? d.cur)
  const [date, setDate] = useState(existing?.date ?? today())
  const [fee, setFee] = useState(existing?.fee ? String(existing.fee) : '')
  const [note, setNote] = useState(existing?.note ?? '')
  const [tried, setTried] = useState(false)

  // A coin passed by id with no saved name yet: take it from market data once it arrives.
  useEffect(() => {
    if (!coin && market && (!params.coin || market.id === params.coin)) setCoin(toRef(market))
  }, [coin, market, params.coin])

  const { fx } = useFx(currency)
  const current = market ? convert(market.current_price, 'usd', currency, fx) : null
  const a = num(amount)
  const p = num(price)
  const f = num(fee)
  const errors = {
    coin: !coin ? 'Choose a coin.' : null,
    amount: a === null || a <= 0 ? 'Enter how much you bought, more than 0.' : null,
    price: p === null || p < 0 ? 'Enter the price you paid per coin.' : null,
    date: !isValidDate(date) ? 'Use YYYY-MM-DD, not in the future.' : null,
    fee: fee.trim() && (f === null || f < 0) ? 'Fee must be 0 or more.' : null,
  }
  const valid = !Object.values(errors).some(Boolean)
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null)

  function save() {
    setTried(true)
    if (!valid || !coin || a === null || p === null) return
    const lot = { coin, amount: a, price: p, currency, date, fee: f && f > 0 ? f : undefined, note: note.trim() || undefined }
    if (existing) dispatch(updateLot({ ...lot, id: existing.id }))
    else dispatch(addLot(lot))
    dispatch(pushToast({ tone: 'success', text: existing ? 'Lot updated' : `Added ${coin.symbol.toUpperCase()} to your portfolio` }))
    if (router.canGoBack()) router.back()
    else router.replace(`/asset/${coin.id}`)
  }

  async function remove() {
    if (!existing) return
    if (!(await confirmAction('Delete this lot?', `${existing.amount} ${existing.coin.symbol.toUpperCase()} bought ${existing.date}. This can't be undone.`))) return
    dispatch(removeLot(existing.id))
    dispatch(pushToast({ tone: 'info', text: 'Lot deleted' }))
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }

  if (params.id && !existing)
    return (
      <SubPage title="Lot not found">
        <Text style={T.small}>This lot doesn't exist on this device any more.</Text>
        <Btn label="Back to portfolio" onPress={() => router.replace('/')} />
      </SubPage>
    )

  return (
    <SubPage title={existing ? 'Edit lot' : 'Add a purchase'} maxWidth={560}>
      <Card style={{ gap: S.md }}>
        {coin ? (
          <Row gap={S.md}>
            <CoinLogo coin={coin} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={T.h2}>{coin.name}</Text>
              <Text style={T.small}>
                {coin.symbol.toUpperCase()}
                {current !== null ? ` · now ${money(current, currency, { price: true })}` : ''}
              </Text>
            </View>
            {!existing ? <Btn small variant="ghost" label="Change" onPress={() => setCoin(undefined)} /> : null}
          </Row>
        ) : (
          <View style={{ gap: S.sm }}>
            <Text style={T.label}>Coin</Text>
            <CoinSearch autoFocus onPick={(c) => setCoin(toRef(c))} />
            {show('coin') ? <Text style={[T.small, { color: C.down }]}>{errors.coin}</Text> : null}
          </View>
        )}
      </Card>

      <Card style={{ gap: S.lg }}>
        <Field label={`Amount${coin ? ` (${coin.symbol.toUpperCase()})` : ''}`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.5" error={show('amount')} />
        <View style={{ gap: 6 }}>
          <Text style={T.label}>Currency you paid in</Text>
          <Row gap={S.xs}>
            {CURRENCIES.map((c) => (
              <Chip key={c} small label={CURRENCY_LABEL[c]} selected={currency === c} onPress={() => setCurrency(c)} />
            ))}
          </Row>
        </View>
        <Field
          label={`Buy price per coin (${CURRENCY_LABEL[currency]})`}
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          placeholder={current !== null ? String(Number(current.toPrecision(6))) : '0.00'}
          error={show('price')}
          right={current !== null ? <Btn small variant="ghost" label="Use current" onPress={() => setPrice(String(Number(current.toPrecision(8))))} /> : undefined}
        />
        <Field label="Date bought" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" maxLength={10} error={show('date')} />
        <Field label={`Fee (${CURRENCY_LABEL[currency]}, optional)`} value={fee} onChangeText={setFee} keyboardType="decimal-pad" placeholder="0.00" error={show('fee')} hint="Added to your cost basis." />
        <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. exchange or reason" maxLength={80} />
        {a && p ? (
          <Text style={T.small}>
            Total cost {money(a * p + (f ?? 0), currency)}
            {current !== null ? ` · worth ${money(a * current, currency)} now` : ''}
          </Text>
        ) : null}
      </Card>

      <Row gap={S.sm} style={{ flexWrap: 'wrap' }}>
        <Btn label={existing ? 'Save changes' : 'Add to portfolio'} icon="check" onPress={save} style={{ flexGrow: 1 }} />
        {existing ? <Btn variant="danger" icon="trash" label="Delete" onPress={remove} /> : null}
      </Row>
      {tried && !valid ? (
        <Text style={[T.small, { color: C.down }]} accessibilityRole="alert">
          Fix the highlighted fields to continue.
        </Text>
      ) : null}
    </SubPage>
  )
}
