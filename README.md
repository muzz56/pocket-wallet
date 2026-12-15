# Pocket: a private crypto portfolio tracker

**Live app: https://muzz56.github.io/pocket-wallet/**

Pocket tracks the crypto you own with live market prices. Add your purchases and see what they're worth now, your profit or loss, how your money is spread across coins, and how the total has moved over time. It's one React Native (Expo) codebase that runs on iOS, Android and the web.

- **Your data stays on this device.** No account, no server: holdings, watchlist and alerts are saved in the browser (or the app's storage on a phone). Export them to CSV any time.
- **Not financial advice.** Tracking only; no trading, wallets or funds.
- Market data **[powered by CoinGecko](https://www.coingecko.com/en/api)**.

![Pocket on the web: portfolio total, performance chart, allocation donut and holdings](docs/tracker-desktop.png)

<img src="docs/tracker-mobile.png" alt="Pocket portfolio screen on a phone-sized screen" width="300" />

New here? Press **Try with sample portfolio** on the first screen: real coins with made-up purchases, which you can delete in Settings.

## What it does

**Portfolio**
- Total value, 24h change, total profit/loss in money and percent, and cost basis (fees included).
- **Performance over time** (1D / 1W / 1M / 1Y): the value of the lots you held at each point, priced from CoinGecko's history.
- **Allocation** donut with colour-blind-checked colours that stay with each coin.
- Holdings with a 7-day sparkline, value and return.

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
- **Expo modules**: `expo-notifications`, `expo-document-picker` (CSV import), plus the demo's camera, biometrics, secure store and haptics
- Static web export hosted on **GitHub Pages**

## Demo: wallet & merchant

A separate section of the app (the amber **Demo** button) holds a **simulated** crypto wallet and the dashboard of the café it pays. It's a skills showcase, and **everything in it is fictional**: the coins (Nova, Lumen, Orbit, Ember and the pUSD stablecoin), prices, money, addresses, people and businesses. It has its own indigo look, an amber "DEMO" banner, and an Exit button, so its pretend balances can't be mistaken for your real portfolio. Nothing there touches your tracker data.

![The demo on the web: the wallet in a phone frame next to the café dashboard](docs/demo-desktop.png)

- **Wallet**: a portfolio driven by a seeded random-walk price feed, buy/sell/swap with a 15-second quote expiry, send with address checksum validation, network fee choice and PIN or biometric confirmation, receive with a QR code, activity history, and an app lock (salted PIN hash in SecureStore, optional Face ID / fingerprint).
- **Cash**: a flip card, send and request money, and **Pay café**: the payment lands in the café's live feed.
- **Business dashboard (Marigold Coffee Co.)**: KPIs, a revenue chart with a table view, a live feed of simulated customers, refunds and instant payouts.
- **Under the hood**: RTK Query on a mock `baseQuery` with latency and optional failures, talking to an in-app "server" (`src/mock/`). Optimistic updates roll back when the "flaky network" toggle fails a write.

Modelled on the crypto wallet I built at Fintelics. Coins, prices and data in the demo are fictional.

## Deploy

GitHub Pages serves the `gh-pages` branch, which holds only the built site. There is no CI workflow. `npm run deploy` (`scripts/deploy-gh-pages.sh`) does the whole job locally:

1. Type-checks the project.
2. Runs `npx expo export -p web`. `experiments.baseUrl` in `app.json` is `/pocket-wallet` to match the Pages URL.
3. Copies `index.html` into a folder for each fixed route, and to `404.html` for the rest, so deep links and reloads load the app.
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
  components/   shared UI kit, charts, icons; demo keypad, PIN pad, lock screen, desktop shell
  features/     demo slices (market, security, activity, wallet, ui) and business dashboard
  services/     demo RTK Query API + mock baseQuery
  mock/         demo seeded data, price feed, in-app server
  store/        store setup, listeners, boot, hooks
```

---

Prices are real (from CoinGecko); everything in the demo section is fictional. Built with AI-assisted engineering (Claude Code).
