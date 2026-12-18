import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { applyDecimalKey, Keypad, type KeypadKey } from '@/components/Keypad'
import { Btn, Card, Chip, Divider, hitArea, Pressy, Row, ScreenHeader, Segmented, Txt } from '@/components/ui'
import { DECIMALS, floorTo, formatAsset, formatUsd } from '@/lib/crypto'
import { COIN, COINS } from '@/mock/market'
import type { ApiError, AssetSymbol, Quote } from '@/mock/types'
import { useExecuteQuoteMutation, useGetHoldingsQuery, useGetWalletQuery, useRequestQuoteMutation } from '@/services/api'
import { useAppSelector, useNow } from '@/store/hooks'
import { C, DEMO_ACCENT, R, S, T, tabular } from '@/theme'

type Mode = 'buy' | 'sell' | 'swap'
type Asset = AssetSymbol | 'USD'

const SLIPPAGE = [
  { bps: 50, label: '0.5%' },
  { bps: 100, label: '1%' },
  { bps: 200, label: '2%' },
]

const isSymbol = (v: unknown): v is AssetSymbol => typeof v === 'string' && v in COIN
const tk = (a: Asset) => (a === 'USD' ? 'USD' : COIN[a].ticker)

export default function Trade() {
  const params = useLocalSearchParams<{ mode?: string; asset?: string }>()
  const [mode, setMode] = useState<Mode>(params.mode === 'sell' || params.mode === 'swap' ? params.mode : 'buy')
  const initial = isSymbol(params.asset) ? params.asset : 'NVA'
  const [coin, setCoin] = useState<AssetSymbol>(initial)
  const [swapTo, setSwapTo] = useState<AssetSymbol>(initial === 'PUSD' ? 'NVA' : 'PUSD')
  const [amount, setAmount] = useState('')
  const [slippage, setSlippage] = useState(100)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [error, setError] = useState<string | null>(null)

  const prices = useAppSelector((s) => s.market.prices)
  const { data: wallet } = useGetWalletQuery()
  const { data: h } = useGetHoldingsQuery()
  const [requestQuote, { isLoading: quoting }] = useRequestQuoteMutation()
  const [executeQuote, { isLoading: executing }] = useExecuteQuoteMutation()
  const now = useNow(250)

  const fromAsset: Asset = mode === 'buy' ? 'USD' : coin
  const toAsset: Asset = mode === 'sell' ? 'USD' : mode === 'buy' ? coin : swapTo
  const balance = fromAsset === 'USD' ? (wallet?.balance ?? 0) / 100 : (h?.holdings[fromAsset] ?? 0)
  const value = Number(amount) || 0
  const fromPrice = fromAsset === 'USD' ? 1 : prices[fromAsset]
  const toPrice = toAsset === 'USD' ? 1 : prices[toAsset]
  const estimate = (value * fromPrice) / toPrice
  const tooMuch = value > balance + 1e-9

  // Any change to the inputs throws the quote away.
  useEffect(() => {
    setQuote(null)
    setError(null)
  }, [mode, coin, swapTo, amount, slippage])

  // Swaps need two different coins.
  useEffect(() => {
    if (mode === 'swap' && swapTo === coin) setSwapTo(coin === 'PUSD' ? 'NVA' : 'PUSD')
  }, [mode, coin, swapTo])

  const secondsLeft = quote ? Math.max(0, Math.ceil((new Date(quote.expiresAt).getTime() - now) / 1000)) : 0
  const expired = !!quote && secondsLeft === 0

  const onKey = (k: KeypadKey) => setAmount((v) => applyDecimalKey(v, k, DECIMALS[fromAsset]))

  async function getQuote() {
    setError(null)
    try {
      const q = await requestQuote({ side: mode, fromAsset, toAsset, fromAmount: value, slippageBps: slippage }).unwrap()
      setQuote(q)
    } catch (e) {
      setError((e as ApiError).message ?? 'Could not get a quote')
    }
  }

  async function confirm() {
    if (!quote) return
    setError(null)
    try {
      const tx = await executeQuote({ quoteId: quote.id }).unwrap()
      router.replace(`/demo/tx/${tx.id}`)
    } catch (e) {
      const err = e as ApiError
      setQuote(null)
      setError(err.message ?? 'Trade failed')
    }
  }

  const title = mode === 'buy' ? `Buy ${COIN[coin].ticker}` : mode === 'sell' ? `Sell ${COIN[coin].ticker}` : 'Swap'

  return (
    <View style={{ flex: 1, backgroundColor: C.app }}>
      <ScreenHeader title={title} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: S.xl, gap: S.md }} keyboardShouldPersistTaps="handled">
        <Segmented
          label="Trade type"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'buy', label: 'Buy' },
            { value: 'sell', label: 'Sell' },
            { value: 'swap', label: 'Swap' },
          ]}
        />

        <View>
          <Text style={[T.label, { marginBottom: 6 }]}>{mode === 'swap' ? 'From' : 'Coin'}</Text>
          <CoinPicker value={coin} onChange={setCoin} />
        </View>
        {mode === 'swap' && (
          <View>
            <Text style={[T.label, { marginBottom: 6 }]}>To</Text>
            <CoinPicker value={swapTo} onChange={setSwapTo} exclude={coin} />
          </View>
        )}

        <View style={styles.amountBox}>
          <Text style={T.small}>{mode === 'buy' ? 'You pay' : mode === 'sell' ? 'You sell' : 'You swap'}</Text>
          <Text style={[styles.amount, tabular, tooMuch && { color: C.down }]} accessibilityLabel={`Amount ${amount || '0'} ${tk(fromAsset)}`} aria-live="polite">
            {fromAsset === 'USD' ? `$${amount || '0'}` : `${amount || '0'} ${tk(fromAsset)}`}
          </Text>
          <Text style={[T.small, tabular]}>
            ≈ {toAsset === 'USD' ? formatUsd(estimate) : formatAsset(estimate, toAsset)} {fromAsset !== 'USD' && toAsset !== 'USD' ? `· ${formatUsd(value * fromPrice)}` : ''}
          </Text>
          <Row style={{ marginTop: S.sm }}>
            <Text style={[T.tiny, tabular]}>
              Balance {fromAsset === 'USD' ? formatUsd(balance) : formatAsset(balance, fromAsset)}
            </Text>
            <Pressy onPress={() => setAmount(String(floorTo(balance, fromAsset)))} accessibilityRole="button" accessibilityLabel="Max: use your whole balance" style={styles.max} {...hitArea}>
              <Text style={styles.maxText}>Max</Text>
            </Pressy>
          </Row>
        </View>

        {!quote && (
          <>
            <Keypad onKey={onKey} decimal />
            <View>
              <Text style={[T.label, { marginBottom: 6 }]}>Slippage tolerance</Text>
              <Row>
                {SLIPPAGE.map((s) => (
                  <Chip key={s.bps} small label={s.label} selected={slippage === s.bps} onPress={() => setSlippage(s.bps)} />
                ))}
              </Row>
            </View>
          </>
        )}

        {error && (
          <View style={styles.error} accessibilityRole="alert">
            <Text style={{ color: C.down, fontSize: 13 }}>{error}</Text>
          </View>
        )}

        {quote ? (
          <QuotePanel quote={quote} secondsLeft={secondsLeft} expired={expired} />
        ) : null}

        {!quote ? (
          <Btn label={tooMuch ? 'Not enough balance' : 'Get quote'} icon="bolt" onPress={getQuote} busy={quoting} disabled={!(value > 0) || tooMuch} />
        ) : expired ? (
          <Btn label="Quote expired · Refresh" icon="reset" onPress={getQuote} busy={quoting} variant="secondary" />
        ) : (
          <Row gap={S.sm}>
            <Btn label="Edit" variant="secondary" onPress={() => setQuote(null)} style={{ flex: 1 }} />
            <Btn label={`Confirm ${mode}`} icon="check" onPress={confirm} busy={executing} style={{ flex: 2 }} />
          </Row>
        )}
        <Txt variant="tiny">Simulated trade with fictional coins at made-up prices. Nothing real is bought or sold.</Txt>
      </ScrollView>
    </View>
  )
}

function CoinPicker({ value, onChange, exclude }: { value: AssetSymbol; onChange: (s: AssetSymbol) => void; exclude?: AssetSymbol }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
      {COINS.filter((c) => c.symbol !== exclude).map((c) => (
        <Chip key={c.symbol} small label={c.ticker} color={c.color} selected={value === c.symbol} onPress={() => onChange(c.symbol)} />
      ))}
    </ScrollView>
  )
}

function QuotePanel({ quote, secondsLeft, expired }: { quote: Quote; secondsLeft: number; expired: boolean }) {
  const pct = Math.max(0, Math.min(1, secondsLeft / 15))
  const rows = useMemo(
    () => [
      ['Rate', `1 ${tk(quote.fromAsset)} = ${quote.toAsset === 'USD' ? formatUsd(quote.rate) : formatAsset(quote.rate, quote.toAsset)}`],
      ['You pay', quote.fromAsset === 'USD' ? formatUsd(quote.fromAmount) : formatAsset(quote.fromAmount, quote.fromAsset)],
      [`Fee (${quote.side === 'swap' ? '0.5' : '0.75'}%)`, quote.feeAsset === 'USD' ? formatUsd(quote.fee) : formatAsset(quote.fee, quote.feeAsset)],
      [`Slippage`, `${quote.slippageBps / 100}%`],
      ['Minimum received', quote.toAsset === 'USD' ? formatUsd(quote.minTo) : formatAsset(quote.minTo, quote.toAsset)],
    ],
    [quote],
  )
  return (
    <Card style={{ gap: S.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={T.label}>Quote</Text>
        <Text style={[T.small, tabular, { color: expired ? C.down : secondsLeft <= 5 ? C.warn : C.muted }]} aria-live="polite">
          {expired ? 'Expired' : `Expires in ${secondsLeft}s`}
        </Text>
      </Row>
      <View style={styles.timer} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.timerFill, { width: `${pct * 100}%`, backgroundColor: secondsLeft <= 5 ? C.warn : DEMO_ACCENT.accentHi }]} />
      </View>
      <Text style={[T.small]}>You get about</Text>
      <Text style={[T.h1, tabular, expired && { color: C.subtle }]}>
        {quote.toAsset === 'USD' ? formatUsd(quote.expectedTo) : formatAsset(quote.expectedTo, quote.toAsset)}
      </Text>
      <Divider style={{ marginVertical: S.xs }} />
      {rows.map(([k, v]) => (
        <Row key={k} style={{ justifyContent: 'space-between' }}>
          <Text style={T.small}>{k}</Text>
          <Text style={[styles.value, tabular]}>{v}</Text>
        </Row>
      ))}
    </Card>
  )
}

const styles = StyleSheet.create({
  amountBox: { alignItems: 'center', paddingVertical: S.md, gap: 2 },
  amount: { color: C.text, fontSize: 40, fontWeight: '700', letterSpacing: -0.5 },
  max: { borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 3 },
  maxText: { color: DEMO_ACCENT.accentText, fontSize: 12, fontWeight: '700' },
  error: { backgroundColor: C.downSoft, borderRadius: R.md, padding: S.md },
  timer: { height: 4, borderRadius: 2, backgroundColor: C.surface3, overflow: 'hidden' },
  timerFill: { height: 4, borderRadius: 2 },
  value: { color: C.text, fontSize: 13, fontWeight: '600' },
})
