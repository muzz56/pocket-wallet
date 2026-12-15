import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { COINS, FINE_STEP, type MarketHistory, type Range } from '@/mock/market'
import type { AssetSymbol, Holdings } from '@/mock/types'

/**
 * Live prices and chart history. The ticker (see store) feeds `ticked` every
 * two seconds; the last point of each fine series follows the live price and a
 * new point is appended every five minutes of wall time.
 */

export interface MarketState {
  ready: boolean
  prices: Record<AssetSymbol, number>
  history: MarketHistory | null
  /** Price when an alert was armed, per coin. */
  alertRef: Partial<Record<AssetSymbol, number>>
  alerts: Partial<Record<AssetSymbol, boolean>>
  lastTick: number
}

const initialState: MarketState = {
  ready: false,
  prices: Object.fromEntries(COINS.map((c) => [c.symbol, c.basePrice])) as Record<AssetSymbol, number>,
  history: null,
  alertRef: {},
  alerts: { NVA: true, ORB: true },
  lastTick: 0,
}

const marketSlice = createSlice({
  name: 'market',
  initialState,
  reducers: {
    marketReady(state, action: PayloadAction<{ history: MarketHistory; prices: Record<AssetSymbol, number> }>) {
      state.history = action.payload.history
      state.prices = action.payload.prices
      state.ready = true
      for (const c of COINS) if (state.alerts[c.symbol]) state.alertRef[c.symbol] = action.payload.prices[c.symbol]
    },
    ticked(state, action: PayloadAction<{ prices: Record<AssetSymbol, number>; at: number }>) {
      const { prices, at } = action.payload
      state.prices = prices
      state.lastTick = at
      if (!state.history) return
      for (const c of COINS) {
        const p = prices[c.symbol]
        for (const range of ['1D', '1W'] as const) {
          const s = state.history[c.symbol][range]
          const lastAt = s.start + (s.values.length - 1) * s.step
          if (range === '1D' && at - lastAt >= FINE_STEP) {
            s.values.push(p)
            s.values.shift()
            s.start += s.step
          } else {
            s.values[s.values.length - 1] = p
          }
        }
        const m = state.history[c.symbol]['1M']
        m.values[m.values.length - 1] = p
        const y = state.history[c.symbol]['1Y']
        y.values[y.values.length - 1] = p
      }
    },
    setAlert(state, action: PayloadAction<{ symbol: AssetSymbol; on: boolean }>) {
      const { symbol, on } = action.payload
      state.alerts[symbol] = on
      if (on) state.alertRef[symbol] = state.prices[symbol]
      else delete state.alertRef[symbol]
    },
    rearmAlert(state, action: PayloadAction<AssetSymbol>) {
      state.alertRef[action.payload] = state.prices[action.payload]
    },
    alertsLoaded(state, action: PayloadAction<Partial<Record<AssetSymbol, boolean>>>) {
      state.alerts = action.payload
      for (const c of COINS) if (action.payload[c.symbol]) state.alertRef[c.symbol] = state.prices[c.symbol]
    },
  },
})

export const { marketReady, ticked, setAlert, rearmAlert, alertsLoaded } = marketSlice.actions
export default marketSlice.reducer

/* ---------------------------------------------------------------- selectors */

type S = { market: MarketState }

export const selectPrices = (s: S) => s.market.prices

export function seriesFor(s: S, symbol: AssetSymbol, range: Range) {
  return s.market.history?.[symbol][range] ?? null
}

/** Price 24 h ago, from the first point of the 1D series. */
export const selectOpen24h = createSelector([(s: S) => s.market.history], (h) => {
  const out = {} as Record<AssetSymbol, number>
  for (const c of COINS) out[c.symbol] = h ? h[c.symbol]['1D'].values[0] : c.basePrice
  return out
})

export function change24h(price: number, open: number) {
  return open ? ((price - open) / open) * 100 : 0
}

export const makeSelectPortfolio = () =>
  createSelector([selectPrices, selectOpen24h, (_: S, holdings: Holdings | undefined) => holdings], (prices, open, holdings) => {
    let total = 0
    let total24 = 0
    const rows = COINS.map((c) => {
      const amount = holdings?.[c.symbol] ?? 0
      const value = amount * prices[c.symbol]
      total += value
      total24 += amount * open[c.symbol]
      return { coin: c, amount, value, price: prices[c.symbol], change: change24h(prices[c.symbol], open[c.symbol]) }
    })
    return { rows, total, change: total - total24, changePct: total24 ? ((total - total24) / total24) * 100 : 0 }
  })
