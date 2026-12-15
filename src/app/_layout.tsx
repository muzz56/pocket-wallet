import { DarkTheme, Stack, ThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Platform, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Provider } from 'react-redux'
import { Toasts } from '@/components/Toasts'
import { bootApp, store } from '@/store'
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
    bootApp()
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
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.app }, animation: Platform.OS === 'web' ? 'none' : 'slide_from_right' }}>
        <Stack.Screen name="(tracker)" />
        <Stack.Screen name="demo" options={{ animation: Platform.OS === 'web' ? 'none' : 'fade' }} />
      </Stack>
      <Toasts />
    </View>
  )
}
