import { DarkTheme, Stack, ThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Platform, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Provider } from 'react-redux'
import * as Font from 'expo-font'
import { Toasts } from '@/components/Toasts'
import { applyThemePref, FONT_MODULES, installWebTheme } from '@/lib/webTheme'
import { bootApp, store } from '@/store'
import { useAppSelector } from '@/store/hooks'
import { C } from '@/theme'

SplashScreen.preventAutoHideAsync().catch(() => undefined)
installWebTheme()

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.app, card: C.app, primary: C.accentHi, text: C.text, border: C.line },
}

/** On device each weight is its own font family; on the web @font-face covers it. */
const loadFonts = () => (Platform.OS === 'web' ? Promise.resolve() : Font.loadAsync(FONT_MODULES))

function ThemeSync() {
  const pref = useAppSelector((s) => s.portfolio.prefs.theme)
  useEffect(() => applyThemePref(pref ?? 'system'), [pref])
  return null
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
    Promise.all([bootApp(), loadFonts()])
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
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <ThemeSync />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.app }, animation: Platform.OS === 'web' ? 'none' : 'slide_from_right' }}>
        <Stack.Screen name="(tracker)" />
        <Stack.Screen name="demo" options={{ animation: Platform.OS === 'web' ? 'none' : 'fade' }} />
      </Stack>
      <Toasts />
    </View>
  )
}
