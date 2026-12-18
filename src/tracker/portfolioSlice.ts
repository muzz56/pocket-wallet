import { createSlice, nanoid, type PayloadAction } from '@reduxjs/toolkit'
import type { CoinRef, Currency, Lot, PriceAlert, TrackerPrefs } from './types'

export const TRACKER_STORAGE_KEY = 'pocket.tracker.v1'

export interface PortfolioState {
  lots: Lot[]
  watchlist: CoinRef[]
  alerts: PriceAlert[]
  prefs: TrackerPrefs
  loaded: boolean
}

export const defaultPrefs: TrackerPrefs = { currency: 'usd', hideBalances: false, notifications: false, theme: 'dark', apiKey: '' }
const initialState: PortfolioState = { lots: [], watchlist: [], alerts: [], prefs: defaultPrefs, loaded: false }

/** Keep a coin's name and logo current wherever it appears. */
function refreshRef(state: PortfolioState, ref: CoinRef) {
  for (const l of state.lots) if (l.coin.id === ref.id) l.coin = { ...l.coin, ...ref }
  for (const w of state.watchlist) if (w.id === ref.id) Object.assign(w, ref)
  for (const a of state.alerts) if (a.coin.id === ref.id) a.coin = { ...a.coin, ...ref }
}

const portfolioSlice = createSlice({
  name: 'portfolio',
  initialState,
  reducers: {
    portfolioLoaded(_state, action: PayloadAction<Partial<PortfolioState> | null>) {
      const p = action.payload ?? {}
      const prefs = { ...defaultPrefs, ...(p.prefs ?? {}) }
      // Earlier builds saved theme 'system' without the visitor choosing it. Only a choice made in Settings counts.
      if (!prefs.themeSet) prefs.theme = 'dark'
      return {
        lots: p.lots ?? [],
        watchlist: p.watchlist ?? [],
        alerts: p.alerts ?? [],
        prefs,
        loaded: true,
      }
    },
    addLot: {
      reducer(state, action: PayloadAction<Lot>) {
        state.lots.push(action.payload)
        refreshRef(state, action.payload.coin)
      },
      prepare(lot: Omit<Lot, 'id'>) {
        return { payload: { ...lot, id: nanoid(10) } }
      },
    },
    updateLot(state, action: PayloadAction<Lot>) {
      const i = state.lots.findIndex((l) => l.id === action.payload.id)
      if (i >= 0) state.lots[i] = action.payload
    },
    removeLot(state, action: PayloadAction<string>) {
      state.lots = state.lots.filter((l) => l.id !== action.payload)
    },
    importLots(state, action: PayloadAction<{ lots: Omit<Lot, 'id'>[]; replace: boolean }>) {
      const incoming = action.payload.lots.map((l) => ({ ...l, id: nanoid(10) }))
      state.lots = action.payload.replace ? incoming : [...state.lots, ...incoming]
    },
    toggleWatch(state, action: PayloadAction<CoinRef>) {
      const i = state.watchlist.findIndex((w) => w.id === action.payload.id)
      if (i >= 0) state.watchlist.splice(i, 1)
      else state.watchlist.push(action.payload)
    },
    addAlert: {
      reducer(state, action: PayloadAction<PriceAlert>) {
        state.alerts.push(action.payload)
      },
      prepare(a: Omit<PriceAlert, 'id' | 'createdAt'>) {
        return { payload: { ...a, id: nanoid(10), createdAt: new Date().toISOString() } }
      },
    },
    removeAlert(state, action: PayloadAction<string>) {
      state.alerts = state.alerts.filter((a) => a.id !== action.payload)
    },
    alertTriggered(state, action: PayloadAction<string>) {
      const a = state.alerts.find((x) => x.id === action.payload)
      if (a) a.triggeredAt = new Date().toISOString()
    },
    rearmAlert(state, action: PayloadAction<string>) {
      const a = state.alerts.find((x) => x.id === action.payload)
      if (a) delete a.triggeredAt
    },
    coinRefsSeen(state, action: PayloadAction<CoinRef[]>) {
      for (const r of action.payload) refreshRef(state, r)
    },
    setCurrency(state, action: PayloadAction<Currency>) {
      state.prefs.currency = action.payload
    },
    toggleHideBalances(state) {
      state.prefs.hideBalances = !state.prefs.hideBalances
    },
    setNotifications(state, action: PayloadAction<boolean>) {
      state.prefs.notifications = action.payload
    },
    setTheme(state, action: PayloadAction<TrackerPrefs['theme']>) {
      state.prefs.theme = action.payload
      state.prefs.themeSet = true
    },
    setApiKey(state, action: PayloadAction<string>) {
      state.prefs.apiKey = action.payload.trim()
    },
    loadSample(state, action: PayloadAction<Pick<PortfolioState, 'lots' | 'watchlist' | 'alerts'>>) {
      state.lots = action.payload.lots
      state.watchlist = action.payload.watchlist
      state.alerts = action.payload.alerts
    },
    clearPortfolio(state) {
      state.lots = []
      state.watchlist = []
      state.alerts = []
    },
  },
})

export const {
  portfolioLoaded,
  addLot,
  updateLot,
  removeLot,
  importLots,
  toggleWatch,
  addAlert,
  removeAlert,
  alertTriggered,
  rearmAlert,
  coinRefsSeen,
  setCurrency,
  toggleHideBalances,
  setNotifications,
  setApiKey,
  setTheme,
  loadSample,
  clearPortfolio,
} = portfolioSlice.actions
export default portfolioSlice.reducer

/** Every coin the app needs live prices for: holdings, watchlist and alerts. */
export function trackedIds(s: Pick<PortfolioState, 'lots' | 'watchlist' | 'alerts'>) {
  const ids = new Set<string>()
  for (const l of s.lots) ids.add(l.coin.id)
  for (const w of s.watchlist) ids.add(w.id)
  for (const a of s.alerts) ids.add(a.coin.id)
  return [...ids].sort()
}
