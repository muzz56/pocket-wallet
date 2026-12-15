import { Platform } from 'react-native'

/**
 * Alert notifications while the app is open: the browser Notification API on
 * the web, expo-notifications local notifications on a phone.
 */

type NotificationsModule = typeof import('expo-notifications')
let native: NotificationsModule | null = null

async function nativeModule() {
  if (Platform.OS === 'web') return null
  if (!native) {
    native = await import('expo-notifications')
    native.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    })
  }
  return native
}

export function notificationsSupported() {
  if (Platform.OS !== 'web') return true
  return typeof window !== 'undefined' && 'Notification' in window
}

/** Ask once; resolves true when notifications may be shown. */
export async function requestNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (!notificationsSupported()) return false
    if (Notification.permission === 'granted') return true
    if (Notification.permission === 'denied') return false
    return (await Notification.requestPermission()) === 'granted'
  }
  const N = await nativeModule()
  if (!N) return false
  const current = await N.getPermissionsAsync()
  if (current.granted) return true
  const asked = await N.requestPermissionsAsync()
  return asked.granted
}

export async function notify(title: string, body: string) {
  try {
    if (Platform.OS === 'web') {
      if (notificationsSupported() && Notification.permission === 'granted') new Notification(title, { body })
      return
    }
    const N = await nativeModule()
    await N?.scheduleNotificationAsync({ content: { title, body }, trigger: null })
  } catch {
    // Notifications are best-effort; the in-app toast already showed.
  }
}
