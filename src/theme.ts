import { Platform, type TextStyle } from 'react-native'

/**
 * Pocket's design tokens, in one place.
 *
 * Identity: money green on cool, green-tinted neutrals. Dark is a near-black with a
 * hint of green; light is a cool off-white. Both were checked for WCAG AA (every
 * text role ≥ 4.5:1 on app, surface and surface2; accentHi is for strokes and icons
 * only, ≥ 3:1).
 *
 * On the web every colour is a CSS variable, so light and dark switch without a
 * re-render and a subtree can pin its own theme (the simulated demo is always dark).
 * On iOS and Android the app ships dark.
 */
const dark = {
  bg: '#090E0C',
  app: '#0C1210',
  surface: '#111916',
  surface2: '#18221E',
  surface3: '#24302B',
  line: 'rgba(220,255,238,0.08)',
  lineStrong: 'rgba(220,255,238,0.15)',
  text: '#EDF3F0',
  textDim: '#C3CFC9',
  muted: '#97A59E',
  subtle: '#808E87',
  /** Brand fill for primary actions; onAccent is the ink drawn on it. */
  accent: '#10B981',
  onAccent: '#04170F',
  /** Brand stroke: chart lines, icons, focus rings. */
  accentHi: '#34D399',
  accentPress: '#34D399',
  accentSoft: 'rgba(52,211,153,0.13)',
  accentText: '#6EE7B7',
  up: '#3DDC97',
  upSoft: 'rgba(61,220,151,0.13)',
  down: '#FF7B72',
  downSoft: 'rgba(255,123,114,0.13)',
  warn: '#F5C35B',
  warnSoft: 'rgba(245,195,91,0.12)',
  warnLine: 'rgba(245,195,91,0.32)',
  info: '#7CC4FA',
  infoSoft: 'rgba(124,196,250,0.12)',
  infoLine: 'rgba(124,196,250,0.3)',
  danger: '#D93036',
  dangerPress: '#C4282E',
  onDanger: '#FFFFFF',
  tooltip: '#1D2924',
  shadow: 'rgba(0,0,0,0.45)',
  grid: 'rgba(220,255,238,0.07)',
  focus: '#6EE7B7',
  /** Depth: raised surfaces are lit from above (pre-baked gradient + top rim), with a soft drop. */
  raisedHi: '#162019',
  raisedLo: '#0F1613',
  rim: 'rgba(220,255,238,0.07)',
  drop: 'rgba(0,0,0,0.5)',
  /** The darker "lip" under chunky buttons, which disappears as they're pressed down. */
  accentLip: '#08724F',
  neutralLip: 'rgba(0,0,0,0.55)',
  dangerLip: '#8A1C21',
}

export type Tokens = Record<keyof typeof dark, string>

const light: Tokens = {
  bg: '#E9EFEC',
  app: '#F3F6F4',
  surface: '#FFFFFF',
  surface2: '#EEF3F0',
  surface3: '#DDE6E1',
  line: 'rgba(12,40,28,0.09)',
  lineStrong: 'rgba(12,40,28,0.17)',
  text: '#0B1510',
  textDim: '#26352E',
  muted: '#4F5E57',
  subtle: '#5E6C65',
  accent: '#0A8560',
  onAccent: '#FFFFFF',
  accentHi: '#0E9F6E',
  accentPress: '#076F50',
  accentSoft: 'rgba(14,159,110,0.1)',
  accentText: '#06704E',
  up: '#08774A',
  upSoft: 'rgba(8,119,74,0.09)',
  down: '#C8372F',
  downSoft: 'rgba(200,55,47,0.08)',
  warn: '#8F5B00',
  warnSoft: 'rgba(214,150,20,0.12)',
  warnLine: 'rgba(143,91,0,0.28)',
  info: '#1D68AD',
  infoSoft: 'rgba(29,104,173,0.08)',
  infoLine: 'rgba(29,104,173,0.25)',
  danger: '#C8372F',
  dangerPress: '#A8231F',
  onDanger: '#FFFFFF',
  tooltip: '#FFFFFF',
  shadow: 'rgba(12,40,28,0.14)',
  grid: 'rgba(12,40,28,0.08)',
  focus: '#0A8560',
  raisedHi: '#FFFFFF',
  raisedLo: '#F5F9F7',
  rim: 'rgba(255,255,255,0.95)',
  drop: 'rgba(12,40,28,0.12)',
  accentLip: '#05553D',
  neutralLip: 'rgba(12,40,28,0.16)',
  dangerLip: '#7E1A16',
}

export const PALETTES = { dark: dark as Tokens, light }
const isWeb = Platform.OS === 'web'
const keys = Object.keys(dark) as (keyof Tokens)[]

/** Colour tokens. CSS variables on the web, the dark palette on device. */
export const C: Tokens = isWeb ? (Object.fromEntries(keys.map((k) => [k, `var(--c-${k})`])) as Tokens) : PALETTES.dark

/** CSS for the token variables: dark by default, light by system preference or `data-theme`. */
export function themeCss() {
  const vars = (p: Tokens) => keys.map((k) => `--c-${k}:${p[k]};`).join('')
  return [
    `:root{${vars(dark)}color-scheme:dark}`,
    `@media (prefers-color-scheme: light){:root:not([data-theme="dark"]){${vars(light)}color-scheme:light}}`,
    `[data-theme="light"]{${vars(light)}color-scheme:light}`,
    `[data-theme="dark"]{${vars(dark)}color-scheme:dark}`,
  ].join('\n')
}

/* ---------------------------------------------------------------- spacing */

/** 4/8 spacing scale. */
export const S = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const
export const R = { xs: 6, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, pill: 999 } as const
/**
 * Motion: confident springs for cards (tilt, flip, the stack), quick fades for everything
 * else. Only transform and opacity animate; prefers-reduced-motion turns it all off.
 * The CSS for the web lives in lib/webTheme.ts.
 */
export const MOTION = { fast: 140, base: 200, slow: 260, spring: 'cubic-bezier(.3,1.35,.5,1)', settle: 'cubic-bezier(.2,.8,.2,1)' } as const

/* -------------------------------------------------------------- typography */

type Weight = 400 | 500 | 600 | 700 | 800
const NATIVE_FAMILY: Record<'display' | 'text', Partial<Record<Weight, string>>> = {
  display: { 500: 'Manrope_500Medium', 600: 'Manrope_600SemiBold', 700: 'Manrope_700Bold', 800: 'Manrope_800ExtraBold' },
  text: { 400: 'IBMPlexSans_400Regular', 500: 'IBMPlexSans_500Medium', 600: 'IBMPlexSans_600SemiBold', 700: 'IBMPlexSans_700Bold' },
}
const WEB_FAMILY = {
  display: 'Manrope, "IBM Plex Sans", system-ui, sans-serif',
  text: '"IBM Plex Sans", system-ui, sans-serif',
}

/**
 * A face from the pairing: Manrope for display and big figures, IBM Plex Sans for text.
 * Both have tabular figures. On the web one family carries every weight; on device each
 * weight is its own family name.
 */
export function font(face: 'display' | 'text', weight: Weight): TextStyle {
  if (isWeb) return { fontFamily: WEB_FAMILY[face], fontWeight: String(weight) as TextStyle['fontWeight'] }
  const fam = NATIVE_FAMILY[face]
  return { fontFamily: fam[weight] ?? fam[face === 'display' ? 700 : 400] }
}

export const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace' })

export const tabular: TextStyle = { fontVariant: ['tabular-nums'] }

/** Type scale. Display sizes are tight-tracked; money always uses tabular figures. */
export const T = {
  display: { ...font('display', 700), fontSize: 44, lineHeight: 50, letterSpacing: -1.4, color: C.text, ...tabular },
  hero: { ...font('display', 700), fontSize: 32, lineHeight: 38, letterSpacing: -0.9, color: C.text, ...tabular },
  h1: { ...font('display', 700), fontSize: 26, lineHeight: 32, letterSpacing: -0.6, color: C.text },
  h2: { ...font('display', 700), fontSize: 17, lineHeight: 24, letterSpacing: -0.2, color: C.text },
  h3: { ...font('text', 600), fontSize: 15, lineHeight: 22, color: C.text },
  body: { ...font('text', 400), fontSize: 15, lineHeight: 22, color: C.text },
  bodyStrong: { ...font('text', 600), fontSize: 15, lineHeight: 22, color: C.text, ...tabular },
  small: { ...font('text', 400), fontSize: 13, lineHeight: 19, color: C.muted },
  smallStrong: { ...font('text', 600), fontSize: 13, lineHeight: 19, color: C.textDim, ...tabular },
  tiny: { ...font('text', 400), fontSize: 12, lineHeight: 16, color: C.subtle },
  label: { ...font('text', 500), fontSize: 12, lineHeight: 16, letterSpacing: 0.1, color: C.muted },
  /** Small caps-style eyebrow, used sparingly (section kickers). */
  eyebrow: { ...font('text', 600), fontSize: 11, lineHeight: 14, letterSpacing: 0.9, textTransform: 'uppercase', color: C.subtle },
} satisfies Record<string, TextStyle>

/** The web has no native animation driver; asking for it only logs a warning. */
export const NATIVE_DRIVER = Platform.OS !== 'web'

export interface Accent {
  accent: string
  accentHi: string
  accentSoft: string
  accentText: string
  onAccent: string
  /** Hover / pressed fill for primary buttons; keeps onAccent readable. */
  accentPress: string
}

export const TRACKER_ACCENT: Accent = { accent: C.accent, accentHi: C.accentHi, accentSoft: C.accentSoft, accentText: C.accentText, onAccent: C.onAccent, accentPress: C.accentPress }
/**
 * The simulated demo is ochre on the same dark neutrals, under a hazard-striped band,
 * so its pretend money can never be mistaken for the real tracker. Always dark.
 */
export const DEMO_ACCENT: Accent = { accent: '#E0A43A', accentHi: '#F0BC5E', accentSoft: 'rgba(240,188,94,0.15)', accentText: '#F5CD82', onAccent: '#1E1503', accentPress: '#F0BC5E' }
