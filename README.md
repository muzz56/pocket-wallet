# Pocket: a private crypto portfolio tracker

**Live app: https://muzz56.github.io/pocket-wallet/**

Pocket tracks the crypto you own with live market prices. Add your purchases and see what they're worth now, your profit or loss, how your money is spread across coins, and how the total has moved over time. It's one React Native (Expo) codebase that runs on iOS, Android and the web.

- **Your data stays on this device.** No account, no server: holdings, watchlist and alerts are saved in the browser (or the app's storage on a phone). Export them to CSV any time.
- **Not financial advice.** Tracking only; no trading, wallets or funds.
- Market data **[powered by CoinGecko](https://www.coingecko.com/en/api)**.

![Pocket on the web: portfolio total, performance chart, allocation donut and holdings](docs/tracker-desktop.png)

<img src="docs/tracker-mobile.png" alt="Pocket portfolio screen on a phone-sized screen" width="300" />

New here? Press **Load a sample portfolio** on the first screen: real coins with made-up purchases, which you can delete in Settings.

## What it does

**Portfolio**
- Total value, 24h change, total profit/loss in money and percent, and cost basis (fees included).
- **Performance over time** (1D / 1W / 1M / 1Y): the value of the lots you held at each point, priced from CoinGecko's history.
- **Allocation** donut with colour-blind-checked colours that stay with each coin.
- Holdings with a 7-day sparkline, value and return.
- Every gain or loss is shown with an arrow and a +/− sign as well as colour, so it reads the same with colour-blindness or in greyscale.

**Holdings**
- Search any coin CoinGecko lists, then add the amount, buy price, date and an optional fee and note.
- **Several lots per coin**, each kept in the currency you paid in (USD, CAD or EUR) and converted for display.
- **CSV import and export.** Exports one row per lot. Imports Pocket's own files or any CSV with the same columns, with a preview, per-line errors, and symbol lookup when a row has no CoinGecko id.

**Coins and markets**
- Coin detail: a price chart (1D / 1W / 1M / 1Y) you can drag or hover to read, market cap, volume, 24h range, all-time high, plus your position and lots.
- **Watchlist** and a **Top 50** by market cap.

**Price alerts**
- Above or below a target, in your display currency. Alerts are checked when prices refresh (about every 2 minutes) while Pocket is open, and straight away when you create one. Each fires once and can be re-armed.
- In-app toasts, plus **browser notifications** on the web or **local notifications** on a phone through `expo-notifications`.

**Settings**
- Appearance: **Dark / Light / System** on the web. Pocket opens dark until you pick one, and remembers your choice (the phone app is dark).
- Display currency: **USD / CAD / EUR**.
- **Privacy mode** hides balances and amounts (prices stay visible).
- An optional free CoinGecko Demo API key for faster refreshes, stored only on the device.

## Live prices, caching and rate limits

Pocket calls CoinGecko's **free public API with no key**, straight from the browser (it allows CORS). That API is shared by everyone, limited to a few calls a minute per IP, and meant for light use, so Pocket is careful with it:

- **One request covers all your coins.** Prices for every holding, watchlist coin and alert come from a single `/coins/markets` call, refreshed every 2 minutes, only while the app is visible. The 1D and 1W performance charts reuse the 7-day sparklines from that call.
- **Everything is cached**, in memory and on the device, for at most 24 hours: prices for a minute, charts for 5 minutes to 12 hours depending on range, exchange rates for 6 hours, and searches for a day. Search waits until you stop typing.
- **A request queue with a token bucket** paces calls (a short burst, then about one every 15 seconds), and identical requests in flight are shared.
- **Backoff:** on a rate limit (HTTP 429), Pocket waits 60 seconds, doubling up to 10 minutes, and honours `Retry-After`. Queries retry by themselves once the wait is over. In a browser CoinGecko's 429 has no CORS header, so it shows up as a network error. When the browser reports it's online, Pocket treats that as a rate limit, not as being offline.
- **Offline or limited:** cached data stays on screen with a banner saying how old it is and when Pocket will retry. Every screen shows when prices were last updated.

With your own free [CoinGecko Demo key](https://www.coingecko.com/en/api/pricing) (Settings → CoinGecko API), the queue allows more calls. Pocket has no keys of its own and no backend.

Market data is provided by CoinGecko and remains its property. Pocket isn't affiliated with or endorsed by CoinGecko. Prices can be delayed or wrong, and crypto is volatile.

## Design

Pocket has its own identity, separate from my portfolio site: money green on cool, green-tinted greys.

- **Logo:** a pocket with a stitched hem and a rising line, drawn on a 32-unit grid so it holds up as a favicon. It's also used for the app icon, the favicon and the link preview image (`public/og.png`).
- **Colour:** the tokens live in one file, `src/theme.ts`. Dark mode is a green-tinted near-black (`#0C1210`), light mode a cool off-white. On the web every colour is a CSS variable, so the theme switches with no re-render. Every text colour meets WCAG AA (4.5:1) on every surface in both themes. Gains and losses use a green and a red picked to stay apart for colour-blind readers, and always come with an arrow and a sign.
- **Type:** Manrope for headings and big figures, IBM Plex Sans for everything else. Both are self-hosted (no font CDN) and set with tabular figures, so columns of money line up. On the web they're served as WOFF2 from `public/fonts/`, and the two faces the first screen needs are preloaded.
- **Charts:** hand-drawn SVG with round-number axes, a crosshair and tooltip that work with a mouse, touch or the arrow keys, and allocation colours checked for colour-blind separation.
- **States:** a first-run screen with three steps and a preview, skeletons shaped like the content while prices load, offline and rate-limit banners, and empty states for the watchlist and alerts.
- **Accessibility:** visible focus rings, 44px touch targets, screen-reader labels on charts and rows, and reduced motion respected.

### Tactile fintech

The components and motion are meant to feel like cards and money you can almost touch:

- **Cards:** your total value sits on a lit money card. On a desktop with a mouse it tilts a few degrees toward the pointer, with a moving sheen. Tap or click it to flip it over for a quick summary (largest holding, best and worst 24h). In the demo, the crypto and cash cards sit in a stack you swipe through on a phone (the browser's own scroll snapping), with dots to jump between them.
- **Money:** balances and amounts roll digit by digit to their new value, in tabular figures so nothing shifts sideways. Screen readers get the plain number.
- **Depth:** cards and panels are layered surfaces with baked-in gradients, a light top rim and soft shadows. There is no live backdrop blur, so phones stay smooth.
- **Buttons:** chunky, with a lip underneath. Pressing one pushes it down onto its lip (a `translateY` plus a shadow on a pseudo-element that fades out). Quick actions are round, icon-first keys.
- **Lists:** demo transactions and the café's payments are grouped by day under headers that stick while you scroll. New rows slide in at the top; nothing animates on first load or when you change a filter.
- **Motion:** springy for cards, quick fades between screens, and one signature moment: when you send cash or pay the café, a check springs in with a ring and a burst of sparks, and the amount rolls up.

All of it animates only `transform` and `opacity`. With reduced motion on, cards don't tilt, flips become a crossfade and the burst is static. The motion is CSS, driven by `data-*` attributes, so React never re-renders per frame. The pieces live in `src/components/tactile.tsx` and the `TACTILE_CSS` block in `src/lib/webTheme.ts`.

The demo section deliberately looks different (see below). Before and after screenshots are in [`docs/design/`](docs/design/):

| Before | After |
| --- | --- |
| <img src="docs/design/before-empty-1440.png" alt="Old first screen: centred hero with an icon grid, cyan logo" width="420" /> | <img src="docs/design/after-empty-1440.png" alt="New first screen: headline, three numbered steps, and a preview card" width="420" /> |
| <img src="docs/design/before-portfolio-1440.png" alt="Old portfolio screen" width="420" /> | <img src="docs/design/after-portfolio-1440.png" alt="New portfolio screen with arrows on every change" width="420" /> |
| <img src="docs/design/before-demo-1440.png" alt="Old demo in indigo" width="420" /> | <img src="docs/design/after-demo-1440-unlocked.png" alt="New demo: striped simulation band and ochre accents" width="420" /> |

<img src="docs/design/after-portfolio-1440-light.png" alt="Portfolio screen in the light theme" width="420" /> <img src="docs/design/after-portfolio-375-light.png" alt="Portfolio screen on a phone in the light theme" width="160" />

## Run it on your phone with Expo Go

```bash
npm install
npx expo start
```

Scan the QR code from the terminal with the **Expo Go** app (SDK 58) on iOS or Android. Press `w` in the same terminal to open the web version. Node 20.19+ is required (`.nvmrc` pins 22).

## Stack

- **Expo SDK 58**, **React Native 0.88**, **React 19**, **TypeScript**
- **Expo Router** (file-based routes, headless tabs: a bottom bar on phones and a sidebar on wide screens) with `react-native-web` for the browser build
- **Redux Toolkit**
  - `portfolio` slice (lots, watchlist, alerts, preferences), saved to AsyncStorage (localStorage on the web)
  - **RTK Query** on a custom `baseQuery` over a small CoinGecko client (`src/tracker/cg.ts`): queue, token bucket, cache, backoff and stale fallback
  - Listener middleware checks price alerts whenever prices arrive and keeps coin names and logos current
- **react-native-svg** for hand-rolled charts: an area chart with scrubbing and axes, sparklines and a donut
- **Lucide** icons, and Manrope + IBM Plex Sans from `@expo-google-fonts`, bundled with the app
- **Expo modules**: `expo-notifications`, `expo-document-picker` (CSV import), plus the demo's camera, biometrics, secure store and haptics
- Static web export hosted on **GitHub Pages**

## Demo: wallet & merchant

A separate section of the app (the striped **Demo** card or tab) holds a **simulated** crypto wallet and the dashboard of the café it pays. It's a skills showcase, and **everything in it is fictional**: the coins (Nova, Lumen, Orbit, Ember and the pUSD stablecoin), prices, money, addresses, people and businesses. It always uses its own look, whatever the tracker's theme: dark, ochre instead of green, and a hazard-striped **SIMULATION** band across the top, plus an Exit button. Its pretend balances can't be mistaken for your real portfolio. Nothing there touches your tracker data.

![The demo on the web: the wallet in a phone frame next to the café dashboard](docs/demo-desktop.png)

- **Wallet**: a portfolio driven by a seeded random-walk price feed, buy/sell/swap with a 15-second quote expiry, send with address checksum validation, network fee choice and PIN or biometric confirmation, receive with a QR code, activity history, and an app lock (salted PIN hash in SecureStore, optional Face ID / fingerprint).
- **Cash**: a flip card, send and request money, and **Pay café**: the payment lands in the café's live feed.
- **Business dashboard (Marigold Coffee Co.)**: KPIs, a revenue chart with a table view, a live feed of simulated customers, refunds and instant payouts.
- **Under the hood**: RTK Query on a mock `baseQuery` with latency and optional failures, talking to an in-app "server" (`src/mock/`). Optimistic updates roll back when the "flaky network" toggle fails a write.

Modelled on the crypto wallet I built at Fintelics. Coins, prices and data in the demo are fictional.

## Deploy

GitHub Pages serves the `gh-pages` branch, which holds only the built site. There is no CI workflow. `npm run deploy` (`scripts/deploy-gh-pages.sh`) does the whole job locally:

1. Type-checks the project.
2. Runs `npx expo export -p web`. `experiments.baseUrl` in `app.json` is `/pocket-wallet` to match the Pages URL. `public/index.html` is the page template (title, link-preview tags, preloads for two fonts, and a small script that sets the theme before the first paint: dark, unless the visitor saved another choice). The other files in `public/` (`og.png`, `apple-touch-icon.png`, the WOFF2 fonts in `fonts/`) are copied to the site root.
3. Copies `index.html` to `<route>/index.html` and `<route>.html` for each fixed route (so `/markets` loads directly instead of redirecting to `/markets/`), and to `404.html` for the rest, so deep links and reloads load the app.
4. Adds `.nojekyll`.
5. Force-pushes `dist/` to `gh-pages`.

## Project layout

```
src/
  app/          Expo Router routes
    (tracker)/  Portfolio, Markets, Alerts, Settings tabs
    asset/[id]  coin detail · lot (add/edit) · alert (new) · csv (import/export)
    demo/       the simulated wallet & merchant: (tabs)/, coin/, trade, send, scan, receive, tx/, ...
  tracker/      CoinGecko client + RTK Query API, portfolio slice, P/L maths, CSV, notifications, UI
  theme.ts      design tokens: colours (both themes), spacing, radii, type scale
  lib/webTheme  injects the theme's CSS variables and @font-face rules on the web
  components/   shared UI kit, tactile cards and rolling numbers, charts, icons, logo; demo cards, keypad, PIN pad, lock screen, desktop shell
  features/     demo slices (market, security, activity, wallet, ui) and business dashboard
  services/     demo RTK Query API + mock baseQuery
  mock/         demo seeded data, price feed, in-app server
  store/        store setup, listeners, boot, hooks
```

---

Prices are real (from CoinGecko); everything in the demo section is fictional. Built with AI-assisted engineering (Claude Code).
