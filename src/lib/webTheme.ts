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

/**
 * Pocket's tactile layer: lit surfaces, chunky buttons with a lip, rolling digits,
 * cards that tilt and flip, rows that slide in. Only transform and opacity animate;
 * the reduced-motion rule in the globals turns every duration to ~0.
 * Components opt in with dataSet attributes (see components/tactile.tsx and ui.tsx).
 */
const SPRING = 'cubic-bezier(.3,1.35,.5,1)'
const SETTLE = 'cubic-bezier(.2,.8,.2,1)'
const TACTILE_CSS = `
[data-depth="raised"]{background-image:linear-gradient(180deg,var(--c-raisedHi),var(--c-raisedLo) 160px);box-shadow:inset 0 1px 0 var(--c-rim),0 1px 2px var(--c-drop),0 12px 24px -16px var(--c-drop)}
[data-depth="well"]{box-shadow:inset 0 1px 2px var(--c-drop)}
[data-press]{transition:transform 110ms ${SETTLE};box-shadow:0 1px 0 var(--lip)}
[data-press]::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;box-shadow:0 3px 0 var(--lip),0 10px 18px -10px var(--c-drop);transition:opacity 110ms ${SETTLE}}
[data-press]:active{transform:translateY(2px)}
[data-press]:active::before{opacity:0}
[data-press="primary"]{--lip:var(--c-accentLip)}
[data-press="demo"]{--lip:#94650F}
[data-press="neutral"]{--lip:var(--c-neutralLip)}
[data-press="danger"]{--lip:var(--c-dangerLip)}
[data-press="round"]{--lip:var(--c-neutralLip)}
[data-press="round"]::before{box-shadow:0 3px 0 var(--lip),0 12px 20px -12px var(--c-drop)}
[data-roll]{transition:transform 720ms ${SETTLE};user-select:none}
[data-roll="1"]{transition-delay:25ms}[data-roll="2"]{transition-delay:50ms}[data-roll="3"]{transition-delay:75ms}[data-roll="4"]{transition-delay:100ms}[data-roll="5"]{transition-delay:125ms}[data-roll="6"]{transition-delay:150ms}[data-roll="7"]{transition-delay:175ms}[data-roll="8"]{transition-delay:200ms}
[data-tilt]{perspective:1100px}
[data-tilt-body]{transition:transform 700ms ${SPRING}}
[data-flip]{transition:transform 680ms ${SPRING};transform-style:preserve-3d}
[data-face]{backface-visibility:hidden;-webkit-backface-visibility:hidden}
[data-face-fade]{transition:opacity 160ms ease-out}
[data-sheen]{transition:transform 700ms ${SPRING}}
[data-card="money"]{background-image:radial-gradient(130% 100% at 0% 0%,rgba(110,231,183,.26),rgba(110,231,183,0) 55%),linear-gradient(140deg,#145239 0%,#0C3125 52%,#081C15 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),inset 0 -1px 0 rgba(0,0,0,.35),0 2px 6px rgba(0,0,0,.25),0 22px 40px -22px rgba(0,0,0,.7)}
[data-card="bronze"]{background-image:radial-gradient(130% 100% at 0% 0%,rgba(245,205,130,.30),rgba(245,205,130,0) 55%),linear-gradient(140deg,#4A3412 0%,#2C1F0B 55%,#1A1307 100%);box-shadow:inset 0 1px 0 rgba(255,240,210,.16),inset 0 -1px 0 rgba(0,0,0,.4),0 2px 6px rgba(0,0,0,.3),0 22px 40px -22px rgba(0,0,0,.75)}
[data-card="graphite"]{background-image:radial-gradient(130% 100% at 100% 0%,rgba(240,188,94,.20),rgba(240,188,94,0) 50%),linear-gradient(140deg,#2A2C2B 0%,#1A1C1B 55%,#101211 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),inset 0 -1px 0 rgba(0,0,0,.4),0 2px 6px rgba(0,0,0,.3),0 22px 40px -22px rgba(0,0,0,.75)}
[data-sheen-layer]{background-image:radial-gradient(60% 60% at 50% 50%,rgba(255,255,255,.16),rgba(255,255,255,0) 70%)}
[data-enter]{animation:pocket-enter 460ms ${SPRING} both}
@keyframes pocket-enter{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}
[data-fadein]{animation:pocket-fade 200ms ease-out both}
@keyframes pocket-fade{from{opacity:0}to{opacity:1}}
[data-knob]{transition:transform 220ms ${SPRING}}
[data-burst-core]{animation:pocket-pop 620ms ${SPRING} both}
@keyframes pocket-pop{0%{opacity:0;transform:scale(.4)}60%{opacity:1}100%{opacity:1;transform:scale(1)}}
[data-burst-ring]{animation:pocket-ring 900ms ${SETTLE} both}
[data-burst-ring="2"]{animation-delay:140ms}
@keyframes pocket-ring{0%{opacity:.7;transform:scale(.6)}100%{opacity:0;transform:scale(1.9)}}
[data-burst-dot]{animation:pocket-dot 760ms ${SETTLE} 80ms both}
@keyframes pocket-dot{0%{opacity:0;transform:rotate(var(--a)) translateY(0) scale(.6)}25%{opacity:1}100%{opacity:0;transform:rotate(var(--a)) translateY(-64px) scale(1)}}
[data-burst-dot="0"]{--a:0deg}[data-burst-dot="1"]{--a:60deg}[data-burst-dot="2"]{--a:120deg}[data-burst-dot="3"]{--a:180deg}[data-burst-dot="4"]{--a:240deg}[data-burst-dot="5"]{--a:300deg}
[data-sticky]{position:sticky;top:0;z-index:2}[data-sticky][data-stuck]{background-color:var(--c-raisedLo)}
`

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
${TACTILE_CSS}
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
