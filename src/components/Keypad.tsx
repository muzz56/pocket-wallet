import * as Haptics from 'expo-haptics'
import { useEffect } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useAppSelector } from '@/store/hooks'
import { C, tabular } from '@/theme'
import { Icon } from './Icon'

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | '00' | 'back'

const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined)
}

/**
 * Number pad. `decimal` shows a "." key (crypto amounts); otherwise "00"
 * (cent-shifting cash amounts). On the web, physical number keys work too.
 */
export function Keypad({ onKey, decimal = false, disabled = false, pin = false }: { onKey: (k: KeypadKey) => void; decimal?: boolean; disabled?: boolean; pin?: boolean }) {
  // While the lock screen is up, only its PIN pad listens to the keyboard.
  const locked = useAppSelector((s) => s.security.status === 'setup' || s.security.status === 'locked')
  const listening = !disabled && (pin || !locked)
  const keys: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', decimal ? '.' : '00', '0', 'back']

  useEffect(() => {
    if (Platform.OS !== 'web' || !listening) return
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^\d$/.test(e.key)) {
        e.preventDefault()
        onKey(e.key as KeypadKey)
      } else if (e.key === '.' && decimal) {
        e.preventDefault()
        onKey('.')
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        onKey('back')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKey, decimal, listening])

  return (
    <View style={styles.grid} accessibilityRole="none" accessibilityLabel="Amount keypad">
      {keys.map((k) => (
        <Pressable
          key={k}
          disabled={disabled}
          onPress={() => {
            tap()
            onKey(k)
          }}
          accessibilityRole="button"
          accessibilityLabel={k === 'back' ? 'Delete' : k === '.' ? 'Decimal point' : k === '00' ? 'Double zero' : k}
          style={({ pressed }) => [styles.key, pressed && { backgroundColor: 'rgba(255,255,255,0.08)' }]}
        >
          {k === 'back' ? <Icon name="backspace" size={24} color={C.text} /> : <Text style={[styles.keyText, tabular]}>{k}</Text>}
        </Pressable>
      ))}
    </View>
  )
}

/** Apply a key to a decimal amount string, respecting max decimals. */
export function applyDecimalKey(value: string, k: KeypadKey, maxDecimals: number, maxLen = 12) {
  if (k === 'back') return value.slice(0, -1)
  if (k === '00') return applyDecimalKey(applyDecimalKey(value, '0', maxDecimals, maxLen), '0', maxDecimals, maxLen)
  if (value.length >= maxLen) return value
  if (k === '.') {
    if (maxDecimals === 0 || value.includes('.')) return value
    return value === '' ? '0.' : value + '.'
  }
  const [, dec] = value.split('.')
  if (dec !== undefined && dec.length >= maxDecimals) return value
  if (value === '0') return k
  return value + k
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  key: { width: '33.333%', height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  keyText: { color: C.text, fontSize: 24, fontWeight: '500' },
})
