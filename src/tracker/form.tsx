import type { ReactNode } from 'react'
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'
import { C, R, S, T } from '@/theme'

/** Labelled text input with an optional hint and error, linked for screen readers. */
export function Field({ label, hint, error, right, ...input }: TextInputProps & { label: string; hint?: string; error?: string | null; right?: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={T.label}>{label}</Text>
      <View style={[styles.box, error ? { borderColor: C.down } : null]}>
        <TextInput placeholderTextColor={C.subtle} accessibilityLabel={label} {...input} style={[styles.input, input.style]} />
        {right}
      </View>
      {error ? (
        <Text style={[T.small, { color: C.down }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text style={T.tiny}>{hint}</Text>
      ) : null}
    </View>
  )
}

/** Parse a user-typed number, allowing commas as thousand separators. */
export function num(s: string): number | null {
  const t = s.replace(/,/g, '').trim()
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.md, paddingHorizontal: S.md },
  input: { flex: 1, color: C.text, fontSize: 15, paddingVertical: 12, minWidth: 0 },
})
