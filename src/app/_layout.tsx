import { DarkTheme, Stack, ThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Platform, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Provider } from 'react-redux'
import { DesktopShell } from '@/components/DesktopShell'
import { LockScreen } from '@/components/LockScreen'
import { Toasts } from '@/components/Toasts'
import { DemoBanner } from '@/components/ui'
import { bootStore, store } from '@/store'
import { useAppSelector, useIsWideWeb } from '@/store/hooks'
import { C } from '@/theme'

SplashScreen.preventAutoHideAsync().catch(() => undefined)

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.app, card: C.app, primary: C.accentHi, text: C.text, border: C.line },
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <ThemeProvider value={theme}>
          <Boot />
        </ThemeProvider>
      </SafeAreaProvider>
    </Provider>
  )
}

function Boot() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    bootStore()
      .catch(() => undefined)
      .finally(() => {
        setReady(true)
        SplashScreen.hideAsync().catch(() => undefined)
      })
  }, [])
  if (!ready)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={C.accentHi} />
      </View>
    )
  return <Shell />
}

/** The wallet app: banner, navigation stack and the lock overlay. */
function WalletApp({ framed }: { framed: boolean }) {
  const insets = useSafeAreaInsets()
  const status = useAppSelector((s) => s.security.status)
  const covered = status === 'setup' || status === 'locked'
  return (
    <View style={{ flex: 1, backgroundColor: C.app, paddingTop: framed ? 0 : insets.top, overflow: 'hidden' }}>
      <DemoBanner />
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

function Shell() {
  const wide = useIsWideWeb()
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      {wide ? <DesktopShell wallet={<WalletApp framed />} /> : <WalletApp framed={false} />}
      <Toasts />
    </View>
  )
}
