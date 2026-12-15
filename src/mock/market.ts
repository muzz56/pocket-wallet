import { createRng } from '@/lib/rng'
import type { AssetSymbol } from './types'

/**
 * A pretend market. Prices are a seeded random walk (geometric Brownian
 * motion), generated backwards from a "current" price so the history always
 * ends now, then nudged forward on a timer. No real prices are used anywhere.
 */

export interface CoinMeta {
  symbol: AssetSymbol
  name: string
  /** Display label: pUSD for the stablecoin. */
  ticker: string
  basePrice: number
  /** Standard deviation of one live tick's log return. */
  tickVol: number
  color: string
  blurb: string
}

/** Categorical colours in fixed order (validated for colour-blind separation on the dark surface). */
export const COINS: CoinMeta[] = [
  { symbol: 'NVA', name: 'Nova', ticker: 'NVA', basePrice: 42.18, tickVol: 0.0022, color: '#338ced', blurb: 'A fictional layer-one coin for this demo.' },
  { symbol: 'LMN', name: 'Lumen', ticker: 'LMN', basePrice: 3.27, tickVol: 0.003, color: '#e76624', blurb: 'A made-up payments token.' },
  { symbol: 'ORB', name: 'Orbit', ticker: 'ORB', basePrice: 0.8412, tickVol: 0.004, color: '#00a888', blurb: 'An invented, very volatile coin.' },
  { symbol: 'EMB', name: 'Ember', ticker: 'EMB', basePrice: 118.6, tickVol: 0.0026, color: '#d28e05', blurb: 'A pretend governance token.' },
  { symbol: 'PUSD', name: 'Pocket Dollar', ticker: 'pUSD', basePrice: 1, tickVol: 0.0002, color: '#b0607a', blurb: 'A fictional stablecoin pegged to $1.' },
]

export const COIN: Record<AssetSymbol, CoinMeta> = Object.fromEntries(COINS.map((c) => [c.symbol, c])) as Record<AssetSymbol, CoinMeta>

export type Range = '1D' | '1W' | '1M' | '1Y'
export const RANGES: Range[] = ['1D', '1W', '1M', '1Y']

export interface Series {
  /** Epoch ms of values[0]. */
  start: number
  /** Milliseconds between points. */
  step: number
  values: number[]
}

export type CoinHistory = Record<Range, Series>
export type MarketHistory = Record<AssetSymbol, CoinHistory>

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
export const TICK_MS = 2000
/** 1D and 1W series get a fresh point every five minutes of wall time. */
export const FINE_STEP = 5 * MIN

function gaussian(next: () => number) {
  const u = Math.max(next(), 1e-12)
  const v = next()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/** Walk backwards from `end`, `n` points, per-step volatility `vol`. */
function walkBack(next: () => number, end: number, n: number, vol: number, stable: boolean) {
  const out = new Array<number>(n)
  out[n - 1] = end
  for (let i = n - 2; i >= 0; i--) {
    const prev = out[i + 1]
    out[i] = stable ? 1 + (prev - 1) * 0.6 + vol * gaussian(next) : prev * Math.exp(vol * gaussian(next))
  }
  return out
}

export function generateHistory(seed: number, now: number): MarketHistory {
  const rng = createRng(seed ^ 0x5eed)
  const history = {} as MarketHistory
  for (const c of COINS) {
    const stable = c.symbol === 'PUSD'
    // Per-step vols chosen so ranges look plausible for each coin's temperament.
    const v5m = c.tickVol * 2.2
    const fine = walkBack(rng.next, c.basePrice, 7 * 288, stable ? 0.0004 : v5m, stable)
    const end = Math.floor(now / FINE_STEP) * FINE_STEP
    const fineStart = end - (fine.length - 1) * FINE_STEP
    const month = walkBack(rng.next, c.basePrice, 181, stable ? 0.0006 : v5m * 4.9, stable)
    const year = walkBack(rng.next, c.basePrice, 366, stable ? 0.0008 : v5m * 12, stable)
    history[c.symbol] = {
      '1D': { start: end - 287 * FINE_STEP, step: FINE_STEP, values: fine.slice(-288) },
      '1W': { start: fineStart, step: HOUR, values: fine.filter((_, i) => (fine.length - 1 - i) % 12 === 0) },
      '1M': { start: end - 180 * 4 * HOUR, step: 4 * HOUR, values: month },
      '1Y': { start: end - 365 * DAY, step: DAY, values: year },
    }
    // Re-anchor 1W so its first point lines up with its step.
    const w = history[c.symbol]['1W']
    w.start = end - (w.values.length - 1) * HOUR
  }
  return history
}

/* ------------------------------------------------------------ live prices */

const prices = Object.fromEntries(COINS.map((c) => [c.symbol, c.basePrice])) as Record<AssetSymbol, number>
let liveRng = createRng((Date.now() & 0xffffff) ^ 0x9e37)

export function currentPrice(symbol: AssetSymbol | 'USD') {
  return symbol === 'USD' ? 1 : prices[symbol]
}

export function allPrices() {
  return { ...prices }
}

export function resetPrices() {
  for (const c of COINS) prices[c.symbol] = c.basePrice
  liveRng = createRng((Date.now() & 0xffffff) ^ 0x9e37)
}

/** Advance every price by one tick and return the new snapshot. */
export function tickPrices() {
  for (const c of COINS) {
    const p = prices[c.symbol]
    if (c.symbol === 'PUSD') {
      prices[c.symbol] = 1 + (p - 1) * 0.7 + c.tickVol * gaussian(liveRng.next)
    } else {
      // Tiny mean reversion keeps a long session from drifting off to zero or the moon.
      const pull = 0.0015 * Math.log(c.basePrice / p)
      prices[c.symbol] = p * Math.exp(pull + c.tickVol * gaussian(liveRng.next))
    }
  }
  return allPrices()
}
