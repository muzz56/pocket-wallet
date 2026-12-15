import { Platform, type TextStyle } from 'react-native'

/** Dark indigo palette shared by the wallet and the dashboard. */
export const C = {
  bg: '#07061a',
  app: '#100e2b',
  surface: '#16143a',
  surface2: '#211e4f',
  surface3: '#2e2a66',
  line: 'rgba(255,255,255,0.08)',
  lineStrong: 'rgba(255,255,255,0.14)',
  text: '#f1f5f9',
  textDim: '#cbd5e1',
  muted: '#a5a3d1',
  subtle: '#8986bd',
  accent: '#6366f1',
  accentHi: '#818cf8',
  accentSoft: 'rgba(99,102,241,0.18)',
  accentText: '#c7d2fe',
  up: '#34d399',
  upSoft: 'rgba(52,211,153,0.14)',
  down: '#fb7185',
  downSoft: 'rgba(251,113,133,0.14)',
  warn: '#fcd34d',
  warnSoft: 'rgba(252,211,77,0.12)',
  info: '#7dd3fc',
  infoSoft: 'rgba(125,211,252,0.14)',
} as const

export const R = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const

export const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, SFMono-Regular, Menlo, monospace' })

export const T = {
  hero: { fontSize: 34, fontWeight: '700', letterSpacing: -0.5, color: C.text },
  h1: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3, color: C.text },
  h2: { fontSize: 16, fontWeight: '600', color: C.text },
  body: { fontSize: 15, color: C.text },
  small: { fontSize: 13, color: C.muted },
  tiny: { fontSize: 11, color: C.subtle },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase', color: C.subtle },
} satisfies Record<string, TextStyle>

export const tabular: TextStyle = { fontVariant: ['tabular-nums'] }

/** The web has no native animation driver; asking for it only logs a warning. */
export const NATIVE_DRIVER = Platform.OS !== 'web'
