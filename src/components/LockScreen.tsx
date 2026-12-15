import { useCallback, useEffect, useState } from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { checkPin, promptBiometrics, savePin, setBiometricsPref } from '@/lib/secure'
import { setBiometricsEnabled, unlocked } from '@/features/security/securitySlice'
import { pushToast } from '@/features/ui/uiSlice'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { C, DEMO_ACCENT, S, T } from '@/theme'
import { Icon } from './Icon'
import { PinPad } from './PinPad'
import { Btn } from './ui'

/**
 * Covers the wallet until it's unlocked. First launch asks for a new 6-digit
 * PIN (twice); later launches ask for it, or for Face ID / fingerprint on a
 * phone where that's enabled.
 */
export function LockScreen() {
  const status = useAppSelector((s) => s.security.status)
  if (status === 'unlocked' || status === 'loading') return null
  return (
    <View style={styles.cover} accessibilityViewIsModal>
      <View style={styles.logo}>
        <Icon name="lock" size={26} color={DEMO_ACCENT.onAccent} />
      </View>
      {status === 'setup' ? <Setup /> : <Unlock />}
    </View>
  )
}

function Setup() {
  const dispatch = useAppDispatch()
  const bioAvailable = useAppSelector((s) => s.security.biometricsAvailable)
  const [first, setFirst] = useState<string | null>(null)
  const [askBio, setAskBio] = useState(false)

  const onComplete = useCallback(
    async (pin: string) => {
      if (!first) {
        setFirst(pin)
        return true
      }
      if (pin !== first) {
        setFirst(null)
        dispatch(pushToast({ tone: 'error', text: 'PINs didn’t match. Start again.' }))
        return false
      }
      await savePin(pin)
      if (bioAvailable) setAskBio(true)
      else {
        dispatch(unlocked())
        dispatch(pushToast({ tone: 'success', text: 'PIN set. The wallet locks again on reload.' }))
      }
      return true
    },
    [first, bioAvailable, dispatch],
  )

  if (askBio)
    return (
      <View style={{ paddingHorizontal: S.xl, gap: S.md, alignItems: 'stretch', width: '100%' }}>
        <Text style={[T.h1, { textAlign: 'center' }]}>Unlock with biometrics?</Text>
        <Text style={[T.small, { textAlign: 'center' }]}>Use Face ID or your fingerprint instead of the PIN. You can change this in Settings.</Text>
        <Btn
          label="Turn on"
          icon="fingerprint"
          onPress={async () => {
            if (await promptBiometrics('Turn on biometric unlock')) {
              await setBiometricsPref(true)
              dispatch(setBiometricsEnabled(true))
            }
            dispatch(unlocked())
          }}
        />
        <Btn label="Not now" variant="ghost" onPress={() => dispatch(unlocked())} />
      </View>
    )

  return (
    <PinPad
      key={first ? 'confirm' : 'create'}
      title={first ? 'Confirm your PIN' : 'Create a 6-digit PIN'}
      subtitle={
        first
          ? 'Type it once more.'
          : Platform.OS === 'web'
            ? 'Pick any 6 digits. Only a hash is kept, in this browser.'
            : 'It locks the wallet and confirms sends. Stored in the device keychain.'
      }
      onComplete={onComplete}
    />
  )
}

function Unlock() {
  const dispatch = useAppDispatch()
  const bio = useAppSelector((s) => s.security.biometricsEnabled)

  const tryBio = useCallback(async () => {
    if (await promptBiometrics('Unlock Pocket')) dispatch(unlocked())
  }, [dispatch])

  useEffect(() => {
    if (bio) tryBio()
  }, [bio, tryBio])

  return (
    <PinPad
      title="Welcome back"
      subtitle="Enter your PIN to unlock the wallet."
      onComplete={async (pin) => {
        const ok = await checkPin(pin)
        if (ok) dispatch(unlocked())
        return ok
      }}
      onBiometrics={bio ? tryBio : undefined}
    />
  )
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, backgroundColor: C.app, alignItems: 'center', justifyContent: 'center', zIndex: 50, paddingVertical: S.xl },
  logo: { width: 56, height: 56, borderRadius: 18, backgroundColor: DEMO_ACCENT.accent, alignItems: 'center', justifyContent: 'center', marginBottom: S.lg },
})
