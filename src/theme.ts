import { Platform, type TextStyle } from 'react-native'

/** Dark slate palette. The tracker uses the cyan accent; the demo swaps in indigo through AccentProvider. */
export const C = {
  bg: '#0a0e17',
  app: '#0e1420',
  surface: '#141c2b',
  surface2: '#1c2638',
  surface3: '#2a3650',
  line: 'rgba(255,255,255,0.08)',
  lineStrong: 'rgba(255,255,255,0.14)',
  text: '#f1f5f9',
  textDim: '#cbd5e1',
  muted: '#9fb0c8',
  subtle: '#8394ad',
  accent: '#0e7490',
  accentHi: '#22d3ee',
  accentSoft: 'rgba(34,211,238,0.14)',
  accentText: '#a5f3fc',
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

export interface Accent {
  accent: string
  accentHi: string
  accentSoft: string
  accentText: string
}

export const TRACKER_ACCENT: Accent = { accent: C.accent, accentHi: C.accentHi, accentSoft: C.accentSoft, accentText: C.accentText }
/** The demo keeps its own indigo identity so it never looks like the real tracker. */
export const DEMO_ACCENT: Accent = { accent: '#6366f1', accentHi: '#818cf8', accentSoft: 'rgba(99,102,241,0.18)', accentText: '#c7d2fe' }
