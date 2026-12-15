import { Stack } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AccentProvider } from '@/components/accent'
import { DesktopShell } from '@/components/DesktopShell'
import { Icon } from '@/components/Icon'
import { LockScreen } from '@/components/LockScreen'
import { darkScope, DemoBanner } from '@/components/ui'
import { exitDemo } from '@/lib/nav'
import { setDemoActive } from '@/features/ui/uiSlice'
import { bootDemo } from '@/store'
import { useAppDispatch, useAppSelector, useIsWideWeb } from '@/store/hooks'
import { C, DEMO_ACCENT, font } from '@/theme'

/**
 * "Demo: wallet & merchant": a simulation with fictional coins and money,
 * kept apart from the real tracker. Its feeds start only when it opens.
 */
export default function DemoLayout() {
  const dispatch = useAppDispatch()
  const [ready, setReady] = useState(false)
  const wide = useIsWideWeb()

  useEffect(() => {
    dispatch(setDemoActive(true))
    bootDemo()
      .catch(() => undefined)
      .finally(() => setReady(true))
    return () => {
      dispatch(setDemoActive(false))
    }
  }, [dispatch])

  if (!ready)
    return (
      <View {...darkScope} style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={DEMO_ACCENT.accentHi} />
      </View>
    )

  // The demo is always dark, whatever the tracker's theme, and ochre rather than green.
  return (
    <View {...darkScope} style={{ flex: 1, backgroundColor: C.bg }}>
      <AccentProvider value={DEMO_ACCENT}>{wide ? <DesktopShell wallet={<WalletApp framed />} /> : <WalletApp framed={false} />}</AccentProvider>
    </View>
  )
}

/** The wallet: banner, its own navigation stack and the lock overlay. */
function WalletApp({ framed }: { framed: boolean }) {
  const insets = useSafeAreaInsets()
  const narrow = useWindowDimensions().width < 600
  const status = useAppSelector((s) => s.security.status)
  const covered = status === 'setup' || status === 'locked'
  return (
    <View style={{ flex: 1, backgroundColor: C.app, paddingTop: framed ? 0 : insets.top, overflow: 'hidden' }}>
      <View style={styles.bannerRow}>
        <View style={{ flex: 1 }}>
          <DemoBanner compact={framed || narrow} />
        </View>
        {!framed && (
          <Pressable onPress={exitDemo} accessibilityRole="button" accessibilityLabel="Exit demo, back to the portfolio tracker" style={styles.exit}>
            <Icon name="close" size={14} color={DEMO_ACCENT.accentText} />
            <Text style={styles.exitText}>Exit demo</Text>
          </Pressable>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }} aria-hidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.app }, animation: Platform.OS === 'web' ? 'none' : 'slide_from_right' }}>
            <Stack.Screen name="(tabs)" />
          </Stack>
        </View>
        <LockScreen />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bannerRow: { flexDirection: 'row', alignItems: 'stretch', backgroundColor: '#16120A' },
  exit: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, minHeight: 44, backgroundColor: '#16120A' },
  exitText: { ...font('text', 600), color: DEMO_ACCENT.accentText, fontSize: 12 },
})
