import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { useReducedMotion } from '@/store/hooks'
import { C, DEMO_ACCENT, NATIVE_DRIVER, S, T } from '@/theme'
import { Keypad, type KeypadKey } from './Keypad'
import { Btn } from './ui'

export const PIN_LENGTH = 6

/**
 * Six-dot PIN entry. Calls onComplete with the digits; if it resolves false the
 * dots shake (or flash, with reduced motion) and clear.
 */
export function PinPad({
  title,
  subtitle,
  onComplete,
  onBiometrics,
  biometricsLabel = 'Use biometrics',
  onCancel,
}: {
  title: string
  subtitle?: string
  onComplete: (pin: string) => Promise<boolean> | boolean
  onBiometrics?: () => void
  biometricsLabel?: string
  onCancel?: () => void
}) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const shake = useRef(new Animated.Value(0)).current
  const reduced = useReducedMotion()

  const fail = useCallback(() => {
    setError('Wrong PIN. Try again.')
    if (reduced) return setPin('')
    Animated.sequence(
      [10, -10, 8, -8, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 50, useNativeDriver: NATIVE_DRIVER })),
    ).start(() => setPin(''))
  }, [reduced, shake])

  const onKey = useCallback(
    (k: KeypadKey) => {
      if (busy) return
      setError(null)
      setPin((p) => (k === 'back' ? p.slice(0, -1) : /^\d$/.test(k) && p.length < PIN_LENGTH ? p + k : p))
    },
    [busy],
  )

  useEffect(() => {
    if (pin.length !== PIN_LENGTH) return
    let alive = true
    setBusy(true)
    Promise.resolve(onComplete(pin)).then((ok) => {
      if (!alive) return
      setBusy(false)
      if (!ok) fail()
      else setPin('')
    })
    return () => {
      alive = false
    }
  }, [pin, onComplete, fail])

  return (
    <View style={styles.wrap}>
      <Text style={[T.h1, { textAlign: 'center' }]} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={[T.small, { textAlign: 'center', marginTop: 6 }]}>{subtitle}</Text> : null}
      <Animated.View
        style={[styles.dots, { transform: [{ translateX: shake }] }]}
        accessible
        role="status"
        accessibilityLabel={`${pin.length} of ${PIN_LENGTH} digits entered`}
        aria-live="polite"
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View key={i} style={[styles.dot, i < pin.length && styles.dotOn, error && reduced && { borderColor: C.down }]} />
        ))}
      </Animated.View>
      <Text style={[styles.error, !error && { opacity: 0 }]} accessibilityRole={error ? 'alert' : undefined}>
        {error ?? ' '}
      </Text>
      <View style={{ width: '100%', maxWidth: 320, alignSelf: 'center' }}>
        <Keypad pin onKey={onKey} disabled={busy} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: S.sm, marginTop: S.sm }}>
        {onBiometrics ? <Btn label={biometricsLabel} icon="fingerprint" variant="ghost" small onPress={onBiometrics} /> : null}
        {onCancel ? <Btn label="Cancel" variant="ghost" small onPress={onCancel} /> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { width: '100%', paddingHorizontal: S.lg, alignItems: 'stretch' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: S.xl },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: DEMO_ACCENT.accentHi },
  dotOn: { backgroundColor: DEMO_ACCENT.accentHi },
  error: { color: C.down, textAlign: 'center', marginVertical: S.md, fontSize: 13, minHeight: 18 },
})
