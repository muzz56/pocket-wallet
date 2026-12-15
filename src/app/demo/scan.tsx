import { CameraView, useCameraPermissions } from 'expo-camera'
import { router } from 'expo-router'
import { useRef, useState } from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { Btn, ScreenHeader } from '@/components/ui'
import { validateAddress } from '@/lib/crypto'
import { setScannedAddress } from '@/features/ui/uiSlice'
import { useAppDispatch } from '@/store/hooks'
import { C, DEMO_ACCENT, R, S, T } from '@/theme'

/** Scan a pk1… address with the camera (native only). Accepts "pocket:pk1…" too. */
export default function Scan() {
  const dispatch = useAppDispatch()
  const [permission, requestPermission] = useCameraPermissions()
  const [message, setMessage] = useState<string | null>(null)
  const done = useRef(false)

  if (Platform.OS === 'web') {
    return (
      <View style={styles.page}>
        <ScreenHeader title="Scan" />
        <View style={styles.center}>
          <Text style={[T.body, { textAlign: 'center' }]}>Scanning uses the phone camera. On the web, paste the address instead.</Text>
          <Btn label="Back to send" onPress={() => router.back()} />
        </View>
      </View>
    )
  }

  if (!permission) return <View style={styles.page} />

  if (!permission.granted) {
    return (
      <View style={styles.page}>
        <ScreenHeader title="Scan" />
        <View style={styles.center}>
          <Text style={[T.body, { textAlign: 'center' }]}>Pocket needs the camera to read a wallet QR code. Nothing is recorded or uploaded.</Text>
          <Btn label="Allow camera" icon="camera" onPress={requestPermission} />
          <Btn label="Paste instead" variant="ghost" onPress={() => router.back()} />
        </View>
      </View>
    )
  }

  return (
    <View style={styles.page}>
      <ScreenHeader title="Scan address" />
      <View style={{ flex: 1 }}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (done.current) return
            const raw = data.replace(/^pocket:/i, '').trim()
            const check = validateAddress(raw)
            if (!check.ok) return setMessage(`Not a Pocket address: ${check.reason}`)
            done.current = true
            dispatch(setScannedAddress(raw.toLowerCase()))
            router.back()
          }}
        />
        <View style={styles.frame} pointerEvents="none" />
        <View style={styles.hint}>
          <Text style={[T.small, { color: C.text, textAlign: 'center' }]}>{message ?? 'Point at a Pocket receive code'}</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.app },
  center: { flex: 1, justifyContent: 'center', padding: S.xl, gap: S.md },
  frame: { position: 'absolute', alignSelf: 'center', top: '22%', width: 240, height: 240, borderWidth: 3, borderColor: DEMO_ACCENT.accentHi, borderRadius: R.xl },
  hint: { position: 'absolute', bottom: S.xxl, left: S.lg, right: S.lg, backgroundColor: 'rgba(9,14,12,0.85)', borderRadius: R.md, padding: S.md },
})
