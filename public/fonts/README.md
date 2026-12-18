# Web fonts

WOFF2 copies of the two typefaces the app bundles through `@expo-google-fonts`,
served from a fixed URL so `index.html` can preload them before the JavaScript runs.
`src/lib/webTheme.ts` declares them, with the bundled TTF files as a fallback source.

- **IBM Plex Sans** 400/500/600/700: the original fonts converted to WOFF2 with no
  other change (Plex has the Reserved Font Name "Plex", so it is not subset).
  `fonttools ttLib.woff2 compress -o <name>.woff2 <name>.ttf`
- **Manrope** 500/600/700/800: subset to Latin, Latin-1, general punctuation,
  currency, arrows and math symbols, keeping every OpenType feature (tabular figures).
  `pyftsubset <name>.ttf --unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2070-209F,U+20AC,U+2122,U+2190-21FF,U+2200-22FF,U+FEFF,U+FFFD" --layout-features='*' --flavor=woff2`

Both are licensed under the SIL Open Font License 1.1: see `OFL-IBMPlexSans.txt`
and `OFL-Manrope.txt`.
