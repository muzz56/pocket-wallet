import AsyncStorage from '@react-native-async-storage/async-storage'
import { combineReducers, configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit'
import { setupListeners } from '@reduxjs/toolkit/query'
import { AppState, Platform } from 'react-native'
import { formatAsset, formatPct } from '@/lib/crypto'
import { formatMoney } from '@/lib/money'
import { biometricsAvailable, clearSecurity, getBiometricsPref, hasPin } from '@/lib/secure'
import { hydrateDb, resetDb, startCustomerSimulation, subscribe } from '@/mock/db'
import { COIN, COINS, generateHistory, resetPrices, TICK_MS, tickPrices, allPrices } from '@/mock/market'
import { DEFAULT_SEED } from '@/mock/seed'
import type { AssetSymbol } from '@/mock/types'
import { api } from '@/services/api'
import activityReducer, { clearActivityFilters } from '@/features/crypto/activitySlice'
import marketReducer, { alertsLoaded, marketReady, rearmAlert, ticked } from '@/features/market/marketSlice'
import securityReducer, { lock, needsSetup, securityLoaded } from '@/features/security/securitySlice'
import uiReducer, { prefsLoaded, pushToast, resetUi, selectPrefs, UI_STORAGE_KEY } from '@/features/ui/uiSlice'
import transferReducer, { resetTransfer } from '@/features/wallet/transferSlice'
import { configureCg, pruneCache } from '@/tracker/cg'
import { cgApi } from '@/tracker/cgApi'
import { convert, FALLBACK_FX } from '@/tracker/calc'
import { money } from '@/tracker/format'
import netReducer, { netEvent } from '@/tracker/netSlice'
import { notify } from '@/tracker/notify'
import portfolioReducer, { addAlert, alertTriggered, coinRefsSeen, portfolioLoaded, rearmAlert as rearmTrackerAlert, trackedIds, TRACKER_STORAGE_KEY } from '@/tracker/portfolioSlice'
import type { CoinRef } from '@/tracker/types'

const rootReducer = combineReducers({
  ui: uiReducer,
  market: marketReducer,
  security: securityReducer,
  activity: activityReducer,
  transfer: transferReducer,
  [api.reducerPath]: api.reducer,
  portfolio: portfolioReducer,
  net: netReducer,
  [cgApi.reducerPath]: cgApi.reducer,
})

/* ------------------------------------------------ side effects as listeners */

const listener = createListenerMiddleware()

listener.startListening({
  matcher: api.endpoints.sendMoney.matchFulfilled,
  effect: (action, { dispatch }) => {
    const { counterparty, amount } = action.meta.arg.originalArgs
    dispatch(pushToast({ tone: 'success', text: `Sent ${formatMoney(amount)} to ${counterparty}` }))
  },
})
listener.startListening({
  matcher: api.endpoints.requestMoney.matchFulfilled,
  effect: (action, { dispatch }) => {
    dispatch(pushToast({ tone: 'info', text: `Requested ${formatMoney(action.payload.amount)} from ${action.payload.counterparty}` }))
  },
})
listener.startListening({
  matcher: api.endpoints.refundPayment.matchFulfilled,
  effect: (action, { dispatch }) => {
    dispatch(pushToast({ tone: 'success', text: `Refunded ${formatMoney(action.payload.amount)} to ${action.payload.customer}` }))
  },
})
listener.startListening({
  matcher: api.endpoints.createPayout.matchFulfilled,
  effect: (action, { dispatch }) => {
    dispatch(pushToast({ tone: 'success', text: `Instant payout of ${formatMoney(action.payload.amount)} on its way` }))
  },
})
listener.startListening({
  matcher: api.endpoints.topUp.matchFulfilled,
  effect: (action, { dispatch }) => {
    dispatch(pushToast({ tone: 'success', text: `Added ${formatMoney(action.payload.txn.amount)} demo cash` }))
  },
})
listener.startListening({
  matcher: api.endpoints.sendCrypto.matchFulfilled,
  effect: (action, { dispatch }) => {
    dispatch(pushToast({ tone: 'info', text: `Sending ${formatAsset(action.payload.fromAmount, action.payload.fromAsset)}: waiting for confirmations` }))
  },
})

/** Every failed write says why; optimistic ones also say they rolled back. */
listener.startListening({
  matcher: isAnyOf(
    api.endpoints.sendMoney.matchRejected,
    api.endpoints.requestMoney.matchRejected,
    api.endpoints.refundPayment.matchRejected,
    api.endpoints.createPayout.matchRejected,
    api.endpoints.topUp.matchRejected,
    api.endpoints.sendCrypto.matchRejected,
    api.endpoints.executeQuote.matchRejected,
    api.endpoints.simulateDeposit.matchRejected,
  ),
  effect: (action, { dispatch }) => {
    const payload = (action as { payload?: { message?: string } }).payload
    const optimistic =
      api.endpoints.sendMoney.matchRejected(action) || api.endpoints.refundPayment.matchRejected(action) || api.endpoints.sendCrypto.matchRejected(action)
        ? ' Changes rolled back.'
        : ''
    dispatch(pushToast({ tone: 'error', text: `${payload?.message ?? 'Request failed.'}${optimistic}` }))
  },
})

/** Price alerts: a toast when an armed coin moves ±2% from where it was armed. */
const ALERT_PCT = 2
listener.startListening({
  actionCreator: ticked,
  effect: (_action, { getState, dispatch }) => {
    const state = getState() as RootState
    if (!state.ui.priceAlerts || !state.ui.demoActive) return
    for (const c of COINS) {
      const ref = state.market.alertRef[c.symbol]
      if (!state.market.alerts[c.symbol] || !ref) continue
      const pct = ((state.market.prices[c.symbol] - ref) / ref) * 100
      if (Math.abs(pct) >= ALERT_PCT) {
        dispatch(pushToast({ tone: 'info', text: `Price alert: ${c.name} ${formatPct(pct)} since you armed it (simulated)` }))
        dispatch(rearmAlert(c.symbol))
      }
    }
  },
})

/* ------------------------------------------------------------ real tracker */

/** Live prices arrived: refresh coin names/logos and fire any price alert that crossed. */
listener.startListening({
  matcher: isAnyOf(cgApi.endpoints.markets.matchFulfilled, cgApi.endpoints.topMarkets.matchFulfilled),
  effect: (action, { getState, dispatch }) => {
    const state = getState() as RootState
    const rows = ((action as unknown as { payload: unknown }).payload as { data: import('@/tracker/types').Market[]; stale: boolean }).data
    const byId = new Map(rows.map((m) => [m.id, m]))
    const known: CoinRef[] = [...state.portfolio.lots.map((l) => l.coin), ...state.portfolio.watchlist, ...state.portfolio.alerts.map((a) => a.coin)]
    const changed = new Map<string, CoinRef>()
    for (const r of known) {
      const m = byId.get(r.id)
      if (m && (r.image !== m.image || r.name !== m.name || r.symbol !== m.symbol)) changed.set(m.id, { id: m.id, symbol: m.symbol, name: m.name, image: m.image })
    }
    if (changed.size) dispatch(coinRefsSeen([...changed.values()]))

    fireAlerts(state, byId, dispatch)
  },
})

/** A new or re-armed alert is checked straight away against the prices already loaded. */
listener.startListening({
  matcher: isAnyOf(addAlert, rearmTrackerAlert),
  effect: (_action, { getState, dispatch }) => {
    const state = getState() as RootState
    const rows = cgApi.endpoints.markets.select(trackedIds(state.portfolio))(state).data?.data
    if (rows) fireAlerts(state, new Map(rows.map((m) => [m.id, m])), dispatch)
  },
})

function fireAlerts(state: RootState, byId: Map<string, import('@/tracker/types').Market>, dispatch: (a: unknown) => unknown) {
  const fx = cgApi.endpoints.fx.select()(state).data ?? FALLBACK_FX
  for (const a of state.portfolio.alerts) {
    if (a.triggeredAt) continue
    const m = byId.get(a.coin.id)
    if (!m) continue
    const price = convert(m.current_price, 'usd', a.currency, fx)
    const hit = a.direction === 'above' ? price >= a.target : price <= a.target
    if (!hit) continue
    dispatch(alertTriggered(a.id))
    const text = `${m.name} is ${a.direction} ${money(a.target, a.currency, { price: true })}: now ${money(price, a.currency, { price: true })}`
    dispatch(pushToast({ tone: 'info', text: `Price alert · ${text}` }))
    if (state.portfolio.prefs.notifications) notify('Pocket price alert', text)
  }
}

/* -------------------------------------------------------------------- store */

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefault) =>
    getDefault({ serializableCheck: { warnAfter: 128 }, immutableCheck: { warnAfter: 128 } }).prepend(listener.middleware).concat(api.middleware, cgApi.middleware),
})

setupListeners(store.dispatch)

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

// The mock server says which tags changed; RTK Query refetches what is on screen.
subscribe((tags, notice) => {
  store.dispatch(api.util.invalidateTags(tags))
  if (notice && store.getState().ui.demoActive) store.dispatch(pushToast(notice))
})

/* --------------------------------------------------------------------- boot */

const ALERTS_KEY = 'pocket.alerts.v1'
let booted: Promise<void> | null = null
let tickHandle: ReturnType<typeof setInterval> | null = null

function startTicker() {
  if (tickHandle) clearInterval(tickHandle)
  tickHandle = setInterval(() => {
    // Simulated prices only move while the demo is open and the tab is visible.
    if (!store.getState().ui.demoActive || (typeof document !== 'undefined' && document.hidden)) return
    store.dispatch(ticked({ prices: tickPrices(), at: Date.now() }))
  }, TICK_MS)
}

/* --------------------------------------------------------------- tracker boot */

configureCg({
  onNet: (e) => store.dispatch(netEvent(e)),
  getKey: () => store.getState().portfolio.prefs.apiKey,
})

let appBooted: Promise<void> | null = null

/** Load the tracker's on-device data. The demo boots separately, only when opened. */
export function bootApp() {
  appBooted ??= (async () => {
    pruneCache()
    let saved = null
    try {
      const raw = await AsyncStorage.getItem(TRACKER_STORAGE_KEY)
      saved = raw ? JSON.parse(raw) : null
    } catch {
      saved = null
    }
    store.dispatch(portfolioLoaded(saved))
    let last = ''
    let timer: ReturnType<typeof setTimeout> | null = null
    store.subscribe(() => {
      const { loaded: _loaded, ...p } = store.getState().portfolio
      const next = JSON.stringify(p)
      if (next === last) return
      last = next
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => AsyncStorage.setItem(TRACKER_STORAGE_KEY, next).catch(() => undefined), 250)
    })
  })()
  return appBooted
}

/* ------------------------------------------------------------------ demo boot */

/** Load the demo's saved state, prefs and lock status, then start its simulated feeds. Safe to call twice. */
export function bootDemo() {
  booted ??= (async () => {
    const [prefsRaw, alertsRaw] = await Promise.all([AsyncStorage.getItem(UI_STORAGE_KEY), AsyncStorage.getItem(ALERTS_KEY), hydrateDb()])
    try {
      if (prefsRaw) store.dispatch(prefsLoaded(JSON.parse(prefsRaw)))
    } catch {
      // Ignore bad prefs.
    }
    store.dispatch(marketReady({ history: generateHistory(DEFAULT_SEED, Date.now()), prices: allPrices() }))
    try {
      if (alertsRaw) store.dispatch(alertsLoaded(JSON.parse(alertsRaw)))
    } catch {
      // Ignore bad alert prefs.
    }
    const [pin, bioAvail, bioPref] = await Promise.all([hasPin(), biometricsAvailable(), getBiometricsPref()])
    store.dispatch(securityLoaded({ hasPin: pin, biometricsAvailable: bioAvail, biometricsEnabled: bioPref }))
    startTicker()
    startCustomerSimulation(() => store.getState().ui.liveCustomers && store.getState().ui.demoActive)
    persistPrefs()
  })()
  return booted
}

function persistPrefs() {
  let lastPrefs = ''
  let lastAlerts = ''
  store.subscribe(() => {
    const s = store.getState()
    const prefs = JSON.stringify(selectPrefs(s.ui))
    if (prefs !== lastPrefs) {
      lastPrefs = prefs
      AsyncStorage.setItem(UI_STORAGE_KEY, prefs).catch(() => undefined)
    }
    const alerts = JSON.stringify(s.market.alerts)
    if (alerts !== lastAlerts) {
      lastAlerts = alerts
      AsyncStorage.setItem(ALERTS_KEY, alerts).catch(() => undefined)
    }
  })
}

// Lock the wallet when the phone app goes to the background.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (next) => {
    if (next === 'background') store.dispatch(lock())
  })
}

export async function resetDemo() {
  store.dispatch(resetUi())
  store.dispatch(resetTransfer())
  store.dispatch(clearActivityFilters())
  resetPrices()
  store.dispatch(marketReady({ history: generateHistory(DEFAULT_SEED, Date.now()), prices: allPrices() }))
  store.dispatch(alertsLoaded({ NVA: true, ORB: true }))
  resetDb()
  await clearSecurity()
  store.dispatch(needsSetup())
  store.dispatch(pushToast({ tone: 'info', text: 'Demo reset: fresh fictional data. Pick a new PIN.' }))
}

export function coinName(symbol: AssetSymbol) {
  return COIN[symbol].name
}
