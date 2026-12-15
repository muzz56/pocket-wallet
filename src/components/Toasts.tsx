import { useEffect, useRef } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { dismissToast, type Toast } from '@/features/ui/uiSlice'
import { useAppDispatch, useAppSelector, useReducedMotion } from '@/store/hooks'
import { C, NATIVE_DRIVER, R, S } from '@/theme'
import { Icon } from './Icon'

function ToastItem({ toast }: { toast: Toast }) {
  const dispatch = useAppDispatch()
  const reduced = useReducedMotion()
  const anim = useRef(new Animated.Value(reduced ? 1 : 0)).current

  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: reduced ? 0 : 220, useNativeDriver: NATIVE_DRIVER }).start()
    const t = setTimeout(() => dispatch(dismissToast(toast.id)), toast.tone === 'error' ? 6000 : 4200)
    return () => clearTimeout(t)
  }, [anim, dispatch, reduced, toast.id, toast.tone])

  const tone =
    toast.tone === 'error'
      ? { bg: C.tooltip, border: C.down, icon: 'alert' as const, fg: C.down }
      : toast.tone === 'success'
        ? { bg: C.tooltip, border: C.lineStrong, icon: 'circleCheck' as const, fg: C.up }
        : { bg: C.tooltip, border: C.lineStrong, icon: 'info' as const, fg: C.info }
  return (
    <Animated.View
      style={[
        styles.toast,
        { backgroundColor: tone.bg, borderColor: tone.border, opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }] },
      ]}
    >
      <Icon name={tone.icon} size={16} color={tone.fg} />
      <Text style={styles.text}>{toast.text}</Text>
      <Pressable onPress={() => dispatch(dismissToast(toast.id))} accessibilityRole="button" accessibilityLabel="Dismiss notification" hitSlop={8}>
        <Icon name="close" size={16} color={C.muted} />
      </Pressable>
    </Animated.View>
  )
}

export function Toasts() {
  const toasts = useAppSelector((s) => s.ui.toasts)
  const insets = useSafeAreaInsets()
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 36 }]} aria-live="polite" accessibilityLiveRegion="polite">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: S.sm, paddingHorizontal: S.md, zIndex: 100 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: S.sm, maxWidth: 420, width: '100%', borderWidth: 1, borderRadius: R.lg, paddingVertical: 10, paddingHorizontal: S.md, shadowColor: C.shadow, shadowOpacity: 1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  text: { flex: 1, color: C.text, fontSize: 14 },
})
