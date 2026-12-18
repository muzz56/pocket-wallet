import { Asset } from 'expo-asset'
import { Platform } from 'react-native'
import { themeCss } from '@/theme'

/** Font files bundled with the app (self-hosted; nothing is fetched from a font CDN). */
export const FONT_MODULES = {
  Manrope_500Medium: require('@expo-google-fonts/manrope/500Medium/Manrope_500Medium.ttf'),
  Manrope_600SemiBold: require('@expo-google-fonts/manrope/600SemiBold/Manrope_600SemiBold.ttf'),
  Manrope_700Bold: require('@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf'),
  Manrope_800ExtraBold: require('@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf'),
  IBMPlexSans_400Regular: require('@expo-google-fonts/ibm-plex-sans/400Regular/IBMPlexSans_400Regular.ttf'),
  IBMPlexSans_500Medium: require('@expo-google-fonts/ibm-plex-sans/500Medium/IBMPlexSans_500Medium.ttf'),
  IBMPlexSans_600SemiBold: require('@expo-google-fonts/ibm-plex-sans/600SemiBold/IBMPlexSans_600SemiBold.ttf'),
  IBMPlexSans_700Bold: require('@expo-google-fonts/ibm-plex-sans/700Bold/IBMPlexSans_700Bold.ttf'),
} as const

const FACES: [family: string, weight: number, key: keyof typeof FONT_MODULES][] = [
  ['Manrope', 500, 'Manrope_500Medium'],
  ['Manrope', 600, 'Manrope_600SemiBold'],
  ['Manrope', 700, 'Manrope_700Bold'],
  ['Manrope', 800, 'Manrope_800ExtraBold'],
  ['IBM Plex Sans', 400, 'IBMPlexSans_400Regular'],
  ['IBM Plex Sans', 500, 'IBMPlexSans_500Medium'],
  ['IBM Plex Sans', 600, 'IBMPlexSans_600SemiBold'],
  ['IBM Plex Sans', 700, 'IBMPlexSans_700Bold'],
]

/**
 * react-native-web gives every unstyled <Text> the system stack
 * (-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial).
 * Declaring those names as @font-face aliases of Plex makes plain text use the
 * brand face too, without touching every Text in the app. @font-face rules win
 * over installed fonts of the same name.
 */
const SYSTEM_ALIASES = ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial']

let installed = false

export function installWebTheme() {
  if (Platform.OS !== 'web' || installed || typeof document === 'undefined') return
  installed = true
  // WOFF2 copies in public/fonts (see public/fonts/README.md): a fixed URL, so
  // index.html can preload the faces the first screen needs before the JS runs.
  // The bundled TTF stays as the fallback source.
  const base = process.env.EXPO_BASE_URL ?? ''
  const face = (family: string, weight: number, k: keyof typeof FONT_MODULES) =>
    `@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:swap;src:url("${base}/fonts/${k}.woff2") format("woff2"),url("${Asset.fromModule(FONT_MODULES[k]).uri}") format("truetype")}`
  const fonts = [
    ...FACES.map(([f, w, k]) => face(f, w, k)),
    ...SYSTEM_ALIASES.flatMap((alias) => FACES.filter(([f]) => f === 'IBM Plex Sans').map(([, w, k]) => face(alias, w, k))),
  ]
  const globals = `
html,body{background:var(--c-bg);color:var(--c-text)}
*{font-feature-settings:"tnum" 1;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
::selection{background:var(--c-accentSoft);color:var(--c-text)}
[tabindex]:focus-visible,a:focus-visible,button:focus-visible,[role="button"]:focus-visible,[role="tab"]:focus-visible,[role="link"]:focus-visible,[role="switch"]:focus-visible{outline:2px solid var(--c-focus)!important;outline-offset:2px}
input:focus-visible,textarea:focus-visible{outline:none}
[data-hit]::after{content:"";position:absolute;left:0;right:0;top:50%;height:44px;min-height:100%;transform:translateY(-50%)}
*{scrollbar-width:thin;scrollbar-color:var(--c-surface3) transparent}
@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
`
  const el = document.createElement('style')
  el.id = 'pocket-theme'
  el.textContent = [themeCss(), ...fonts, globals].join('\n')
  document.head.appendChild(el)
}

export type ThemePref = 'system' | 'light' | 'dark'

/** Pin light or dark on the document, or follow the system. */
export function applyThemePref(pref: ThemePref) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return
  const root = document.documentElement
  if (pref === 'system') delete root.dataset.theme
  else root.dataset.theme = pref
  const meta = document.querySelector('meta[name="theme-color"]')
  const isLight = pref === 'light' || (pref === 'system' && window.matchMedia?.('(prefers-color-scheme: light)').matches)
  meta?.setAttribute('content', isLight ? '#F3F6F4' : '#0C1210')
}
