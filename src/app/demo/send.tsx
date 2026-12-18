import * as Clipboard from 'expo-clipboard'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { Icon } from '@/components/Icon'
import { applyDecimalKey, Keypad } from '@/components/Keypad'
import { PinPad } from '@/components/PinPad'
import { Btn, Card, Chip, Divider, hitArea, Pressy, Row, ScreenHeader, Txt } from '@/components/ui'
import { DECIMALS, floorTo, formatAsset, formatUsd, groupedAddress, shortAddress, validateAddress } from '@/lib/crypto'
import { checkPin, promptBiometrics } from '@/lib/secure'
import { networkFee } from '@/mock/db'
import { COIN, COINS } from '@/mock/market'
import type { ApiError, AssetSymbol, FeeTier } from '@/mock/types'
import { setScannedAddress } from '@/features/ui/uiSlice'
import { useGetAddressBookQuery, useGetHoldingsQuery, useSendCryptoMutation } from '@/services/api'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { C, DEMO_ACCENT, mono, R, S, T, tabular } from '@/theme'

type Step = 'to' | 'amount' | 'review' | 'auth'

const TIERS: { tier: FeeTier; label: string; eta: string }[] = [
  { tier: 'slow', label: 'Slow', eta: '~16 s' },
  { tier: 'normal', label: 'Normal', eta: '~8 s' },
  { tier: 'fast', label: 'Fast', eta: '~4 s' },
]

export default function Send() {
  const params = useLocalSearchParams<{ asset?: string }>()
  const dispatch = useAppDispatch()
  const [step, setStep] = useState<Step>('to')
  const [asset, setAsset] = useState<AssetSymbol>(typeof params.asset === 'string' && params.asset in COIN ? (params.asset as AssetSymbol) : 'NVA')
  const [address, setAddress] = useState('')
  const [label, setLabel] = useState<string | undefined>()
  const [amount, setAmount] = useState('')
  const [tier, setTier] = useState<FeeTier>('normal')
  const [error, setError] = useState<string | null>(null)

  const scanned = useAppSelector((s) => s.ui.scannedAddress)
  const price = useAppSelector((s) => s.market.prices[asset])
  const bio = useAppSelector((s) => s.security.biometricsAvailable && s.security.biometricsEnabled)
  const { data: h } = useGetHoldingsQuery()
  const { data: book } = useGetAddressBookQuery()
  const [sendCrypto, { isLoading: sending }] = useSendCryptoMutation()

  // A code scanned on the camera screen lands here.
  useEffect(() => {
    if (scanned) {
      setAddress(scanned)
      setLabel(undefined)
      dispatch(setScannedAddress(null))
    }
  }, [scanned, dispatch])

  const trimmed = address.trim()
  const check = trimmed ? validateAddress(trimmed) : null
  const isOwn = !!h && trimmed.toLowerCase() === h.address
  const addressOk = !!check?.ok && !isOwn
  const holding = h?.holdings[asset] ?? 0
  const fee = networkFee(asset, tier)
  const value = Number(amount) || 0
  const total = value + fee
  const tooMuch = total > holding + 1e-9

  async function paste() {
    const text = (await Clipboard.getStringAsync().catch(() => '')).trim()
    if (text) {
      setAddress(text)
      setLabel(undefined)
    }
  }

  async function authorise() {
    setError(null)
    if (bio) {
      const ok = await promptBiometrics(`Send ${formatAsset(value, asset)}`)
      if (ok) return doSend()
    }
    setStep('auth')
  }

  async function doSend() {
    setStep('review')
    try {
      const tx = await sendCrypto({ asset, to: trimmed, amount: value, feeTier: tier, label, fee, usdValue: value * price }).unwrap()
      router.replace(`/demo/tx/${tx.id}`)
    } catch (e) {
      setError((e as ApiError).message ?? 'Send failed')
    }
  }

  if (step === 'auth') {
    return (
      <View style={{ flex: 1, backgroundColor: C.app }}>
        <ScreenHeader title="Confirm send" onBack={() => setStep('review')} />
        <PinPad
          title="Enter your PIN"
          subtitle={`To send ${formatAsset(value, asset)} to ${label ?? shortAddress(trimmed)}`}
          onComplete={async (pin) => {
            const ok = await checkPin(pin)
            if (ok) doSend()
            return ok
          }}
          onCancel={() => setStep('review')}
        />
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.app }}>
      <ScreenHeader
        title={step === 'to' ? `Send ${COIN[asset].ticker}` : step === 'amount' ? 'Amount' : 'Review'}
        onBack={step === 'to' ? undefined : () => setStep(step === 'review' ? 'amount' : 'to')}
      />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: S.xl, gap: S.md }} keyboardShouldPersistTaps="handled">
        {step === 'to' && (
          <>
            <View>
              <Text style={[T.label, { marginBottom: 6 }]}>Coin</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
                {COINS.map((c) => (
                  <Chip key={c.symbol} small label={c.ticker} color={c.color} selected={asset === c.symbol} onPress={() => setAsset(c.symbol)} />
                ))}
              </ScrollView>
              <Text style={[T.tiny, tabular, { marginTop: 6 }]}>Available {formatAsset(holding, asset)}</Text>
            </View>

            <View>
              <Text style={[T.label, { marginBottom: 6 }]} nativeID="addr-label">
                Recipient address
              </Text>
              <TextInput
                value={address}
                onChangeText={(t) => {
                  setAddress(t)
                  setLabel(undefined)
                }}
                placeholder="pk1…"
                placeholderTextColor={C.subtle}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                multiline
                accessibilityLabel="Recipient address"
                aria-labelledby="addr-label"
                style={[styles.input, check && !addressOk && { borderColor: C.down }, addressOk && { borderColor: C.up }]}
              />
              {check ? (
                <Row style={{ marginTop: 6 }} gap={6}>
                  <Icon name={addressOk ? 'check' : 'alert'} size={14} color={addressOk ? C.up : C.down} />
                  <Text style={{ color: addressOk ? C.up : C.down, fontSize: 12 }} aria-live="polite">
                    {isOwn ? 'That is your own address' : check.ok ? 'Checksum OK' : check.reason}
                  </Text>
                </Row>
              ) : null}
              <Row style={{ marginTop: S.sm }}>
                <Btn small variant="secondary" icon="paste" label="Paste" onPress={paste} />
                {Platform.OS !== 'web' && <Btn small variant="secondary" icon="camera" label="Scan QR" onPress={() => router.push('/demo/scan')} />}
              </Row>
              {Platform.OS === 'web' && <Text style={[T.tiny, { marginTop: 6 }]}>On a phone you can scan a QR code instead.</Text>}
            </View>

            <Card title="Address book">
              {(book ?? []).map((b) => (
                <Pressy
                  key={b.address}
                  onPress={() => {
                    setAddress(b.address)
                    setLabel(b.label)
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${b.label}`}
                  style={styles.bookRow}
                >
                  <Icon name="wallet" size={18} color={DEMO_ACCENT.accentText} />
                  <View style={{ flex: 1 }}>
                    <Text style={T.body}>{b.label}</Text>
                    <Text style={[T.tiny, { fontFamily: mono }]}>{shortAddress(b.address)}</Text>
                  </View>
                  {trimmed.toLowerCase() === b.address && <Icon name="check" size={16} color={C.up} />}
                </Pressy>
              ))}
            </Card>
            <Btn label="Continue" onPress={() => setStep('amount')} disabled={!addressOk} />
          </>
        )}

        {step === 'amount' && (
          <>
            <View style={{ alignItems: 'center', paddingVertical: S.sm }}>
              <Text style={T.small}>To {label ?? shortAddress(trimmed)}</Text>
              <Text style={[styles.amount, tabular, tooMuch && value > 0 && { color: C.down }]} aria-live="polite">
                {amount || '0'} {COIN[asset].ticker}
              </Text>
              <Text style={[T.small, tabular]}>≈ {formatUsd(value * price)}</Text>
              <Pressy
                onPress={() => setAmount(String(Math.max(0, floorTo(holding - fee, asset))))}
                accessibilityRole="button"
                accessibilityLabel="Max: send everything after the network fee"
                style={styles.max}
                {...hitArea}
              >
                <Text style={styles.maxText}>Max</Text>
              </Pressy>
            </View>
            <Keypad decimal onKey={(k) => setAmount((v) => applyDecimalKey(v, k, DECIMALS[asset]))} />
            <View>
              <Text style={[T.label, { marginBottom: 6 }]}>Network fee</Text>
              <Row gap={S.sm}>
                {TIERS.map((t) => {
                  const f = networkFee(asset, t.tier)
                  const on = tier === t.tier
                  return (
                    <Pressy
                      key={t.tier}
                      onPress={() => setTier(t.tier)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`${t.label} fee, ${formatAsset(f, asset)}, ${t.eta.replace('~', 'about ')}`}
                      style={[styles.tier, on && { borderColor: DEMO_ACCENT.accentHi, backgroundColor: DEMO_ACCENT.accentSoft }]}
                    >
                      <Text style={[T.body, { fontWeight: '700' }]}>{t.label}</Text>
                      <Text style={[T.tiny, tabular]}>{formatUsd(f * price)}</Text>
                      <Text style={[T.tiny, { color: C.muted }]}>{t.eta}</Text>
                    </Pressy>
                  )
                })}
              </Row>
            </View>
            {tooMuch && value > 0 ? <Text style={{ color: C.down, fontSize: 13 }}>Not enough {COIN[asset].ticker} for the amount plus the network fee.</Text> : null}
            <Btn label="Review" onPress={() => setStep('review')} disabled={!(value > 0) || tooMuch} />
          </>
        )}

        {step === 'review' && (
          <>
            <Card style={{ gap: S.md }}>
              <View style={{ alignItems: 'center', gap: 2 }}>
                <Text style={T.small}>You send</Text>
                <Text style={[T.hero, tabular]}>{formatAsset(value, asset)}</Text>
                <Text style={[T.small, tabular]}>≈ {formatUsd(value * price)}</Text>
              </View>
              <Divider />
              <Detail k="To" v={label ?? 'Address'} />
              <Text style={[styles.mono]} selectable>
                {groupedAddress(trimmed)}
              </Text>
              <Detail k={`Network fee (${tier})`} v={`${formatAsset(fee, asset)} · ${formatUsd(fee * price)}`} />
              <Detail k="Total" v={formatAsset(total, asset)} strong />
              <Detail k="Confirmations needed" v="6 blocks" />
            </Card>
            {error && (
              <View style={styles.error} accessibilityRole="alert">
                <Text style={{ color: C.down, fontSize: 13 }}>{error}</Text>
              </View>
            )}
            <Btn label={bio ? 'Confirm with biometrics' : 'Confirm with PIN'} icon={bio ? 'fingerprint' : 'lock'} onPress={authorise} busy={sending} />
            <Txt variant="tiny">Simulated network. Fictional coins; nothing leaves this device.</Txt>
          </>
        )}
      </ScrollView>
    </View>
  )
}

function Detail({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Text style={T.small}>{k}</Text>
      <Text style={[{ color: C.text, fontSize: strong ? 15 : 13, fontWeight: strong ? '700' : '600' }, tabular]}>{v}</Text>
    </Row>
  )
}

const styles = StyleSheet.create({
  input: {
    color: C.text,
    fontFamily: mono,
    fontSize: 14,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.lineStrong,
    borderRadius: R.md,
    padding: S.md,
    minHeight: 64,
    textAlignVertical: 'top',
  },
  bookRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10 },
  amount: { color: C.text, fontSize: 38, fontWeight: '700', letterSpacing: -0.5 },
  max: { marginTop: S.sm, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 4 },
  maxText: { color: DEMO_ACCENT.accentText, fontSize: 12, fontWeight: '700' },
  tier: { flex: 1, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.md, padding: S.md, gap: 2 },
  mono: { color: C.textDim, fontFamily: mono, fontSize: 13, lineHeight: 20 },
  error: { backgroundColor: C.downSoft, borderRadius: R.md, padding: S.md },
})
