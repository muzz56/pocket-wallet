# Pocket: crypto wallet + business dashboard

**Live demo: https://muzz56.github.io/pocket-wallet/**

A React Native (Expo) crypto wallet that runs on iOS, Android and the web from one codebase, plus the business dashboard of the café it pays. On a wide screen the wallet sits in a phone frame beside the dashboard, both on one Redux store: pay the café from the wallet and the payment lands in its live feed straight away.

> **Demo, simulated prices, no real trading or funds.** The coins (Nova, Lumen, Orbit, Ember and the pUSD stablecoin), prices, addresses, people and businesses are all fictional. No price APIs, wallets, chains or backend are involved.

![Pocket on the web: the wallet in a phone frame next to the café dashboard](docs/screenshot-desktop.png)

<img src="docs/screenshot-mobile.png" alt="Pocket wallet home screen on a phone-sized screen" width="300" />

## What you can do

**Crypto wallet**
- **Portfolio** total with its 24h change, a coin list with live 1D sparklines, and an allocation donut.
- **Coin detail**: a price chart with 1D / 1W / 1M / 1Y ranges that you can drag (or hover) to scrub. It's driven by a seeded random-walk price feed that ticks every 2 seconds.
- **Buy, sell and swap**: an amount keypad (your keyboard works too on the web), a quote with fee, slippage tolerance and minimum received, and a **15 second quote expiry** with a refresh. Confirm, then watch the trade go from pending to confirmed as block confirmations count up.
- **Receive**: your address as a QR code, with copy and share. You can also simulate an incoming payment.
- **Send**: paste an address, scan one (camera on a phone, paste on the web) or pick one from the address book. The address checksum is validated as you type. Then pick an amount, choose a slow, normal or fast network fee, review, and confirm with your **PIN or biometrics**.
- **Activity**: transaction history with type, status (pending, confirmed, failed) and coin filters, plus a detail page for each transaction.
- **App lock**: a 6-digit PIN on first launch, stored as a salted hash (SecureStore on a phone). Optional Face ID / Touch ID / fingerprint unlock through `expo-local-authentication`. The app locks again when it goes to the background or the page reloads.
- **Price alerts**: per-coin toggles that toast when a coin moves 2%.

**Cash (fiat)**
- A flip card for the balance and the virtual card, send and request money to contacts, and add demo funds.
- **Pay café**: a simulated scan of the café's counter code, pick an order, pay. The payment shows up on the dashboard, tagged "Wallet".

**Business dashboard (Marigold Coffee Co.)**
- KPIs, a 7/14/30-day net revenue chart with a table view, and a live activity feed.
- Simulated walk-in customers keep the feed moving.
- Payments with **refunds** (refunding a wallet payment credits the wallet) and payouts with **instant payout**.
- On the web it sits next to the phone. On a phone, and on narrow web screens, it's the **Business** tab.

**Demo controls**: hide balances, a **flaky network** mode that fails some writes so you can watch optimistic updates roll back, simulated customers on/off, and reset demo.

## Run it on your phone with Expo Go

```bash
npm install
npx expo start
```

Scan the QR code from the terminal with the **Expo Go** app (SDK 58) on iOS or Android. The camera scanner and biometric unlock only work on a device. Expo Go can't use Face ID, so on Face ID iPhones you unlock with the PIN (Touch ID and Android fingerprint work).

Press `w` in the same terminal to open the web version. Node 20.19+ is required (`.nvmrc` pins 22).

## Stack

- **Expo SDK 58**, **React Native 0.88**, **React 19**, **TypeScript**
- **Expo Router** (file-based routes, custom headless tab bar) with `react-native-web` for the browser build
- **Redux Toolkit**
  - Slices: `market` (live prices, chart history, alerts), `security` (lock state), `activity` (filters), `transfer` (fiat send flow), `ui`
  - **RTK Query** on a **mock `baseQuery`** with latency and optional failures, talking to an in-app "server" (`src/mock/`) that simulates quotes, block confirmations and the café
  - **Optimistic updates** (`onQueryStarted` + `updateQueryData`, undone on failure) for crypto sends, cash sends and refunds
  - Listener middleware for toasts and price alerts; tag invalidation keeps the wallet and dashboard in sync
- **Expo modules**: `expo-camera` (QR scanning), `expo-local-authentication` (biometrics), `expo-secure-store` (PIN hash), `expo-crypto` (SHA-256), `expo-clipboard`, `expo-haptics`
- **react-native-svg** for hand-rolled charts (area chart with scrubbing, sparklines, donut, with colour-blind-checked coin colours) and `react-native-qrcode-svg` for the receive code
- **AsyncStorage** persistence (localStorage on the web, with cross-tab sync)
- Static web export hosted on **GitHub Pages**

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
  app/          Expo Router routes: (tabs)/ home, activity, cash, business, settings;
                coin/[symbol], trade, send, scan, receive, tx/[id], cash-transfer, pay-merchant
  components/   UI kit, charts, keypad, PIN pad, lock screen, desktop shell, icons
  features/     market, security, activity, wallet (transfer), ui slices; business dashboard
  services/     RTK Query API + mock baseQuery
  mock/         seeded data, price feed, in-app server (fiat + crypto routes)
  lib/          money and crypto formatting, address checksum, secure storage
  store/        store setup, listeners, boot, hooks
```

## About

Modelled on the crypto wallet I built at Fintelics. Coins, prices and data here are fictional.

---

Fictional data. Built with AI-assisted engineering (Claude Code).
