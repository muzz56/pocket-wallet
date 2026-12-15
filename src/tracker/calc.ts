import type { Fx } from './cgApi'
import type { CoinRef, Currency, Lot, Market } from './types'

export const FALLBACK_FX: Fx = { usd: 1, cad: 1.37, eur: 0.92 }

/** Convert an amount between display currencies. */
export function convert(v: number, from: Currency, to: Currency, fx: Fx) {
  return from === to ? v : (v / fx[from]) * fx[to]
}

export interface Holding {
  coin: CoinRef
  lots: Lot[]
  qty: number
  /** All values below are in the display currency. */
  price: number | null
  value: number | null
  cost: number
  avgPrice: number
  pnl: number | null
  pnlPct: number | null
  change24h: number | null
  change24hPct: number | null
}

export interface PortfolioSummary {
  holdings: Holding[]
  value: number
  cost: number
  pnl: number
  pnlPct: number | null
  change24h: number
  change24hPct: number | null
  /** Holdings whose price has not loaded yet. */
  missing: number
}

/** Group lots by coin and value them. Coin order follows when it was first added, so colours stay put. */
export function summarise(lots: Lot[], markets: Map<string, Market>, cur: Currency, fx: Fx): PortfolioSummary {
  const groups = new Map<string, Lot[]>()
  for (const l of lots) {
    const g = groups.get(l.coin.id)
    if (g) g.push(l)
    else groups.set(l.coin.id, [l])
  }
  let value = 0
  let cost = 0
  let open = 0
  let missing = 0
  let pricedCost = 0
  const holdings: Holding[] = []
  for (const [id, g] of groups) {
    const m = markets.get(id)
    const q = g.reduce((s, l) => s + l.amount, 0)
    const c = g.reduce((s, l) => s + convert(l.amount * l.price + (l.fee ?? 0), l.currency, cur, fx), 0)
    const price = m ? m.current_price * fx[cur] : null
    const v = price !== null ? q * price : null
    const p24 = m?.price_change_percentage_24h ?? null
    const ch = v !== null && p24 !== null ? v - v / (1 + p24 / 100) : null
    if (v === null) missing++
    else {
      value += v
      pricedCost += c
      if (ch !== null) open += v - ch
      else open += v
    }
    cost += c
    holdings.push({
      coin: m ? { id, symbol: m.symbol, name: m.name, image: m.image } : g[0].coin,
      lots: g,
      qty: q,
      price,
      value: v,
      cost: c,
      avgPrice: q ? c / q : 0,
      pnl: v !== null ? v - c : null,
      pnlPct: v !== null && c > 0 ? ((v - c) / c) * 100 : null,
      change24h: ch,
      change24hPct: p24,
    })
  }
  const pnl = value - pricedCost
  return {
    holdings,
    value,
    cost,
    pnl,
    pnlPct: pricedCost > 0 ? (pnl / pricedCost) * 100 : null,
    change24h: value - open,
    change24hPct: open > 0 ? ((value - open) / open) * 100 : null,
    missing,
  }
}

/** Index of the last point at or before t (prices sorted by time). */
function at(prices: [number, number][], t: number) {
  let lo = 0
  let hi = prices.length - 1
  if (hi < 0 || prices[0][0] > t) return -1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (prices[mid][0] <= t) lo = mid
    else hi = mid - 1
  }
  return lo
}

const dayStart = (d: string) => new Date(`${d}T00:00:00`).getTime()

/**
 * Portfolio value over time: at each point, what the lots bought by then were
 * worth. Uses the first series' timestamps as the grid. Values in USD.
 */
export function performance(lots: Lot[], series: Map<string, [number, number][]>): { t: number; v: number }[] {
  const grid = [...series.values()].sort((a, b) => b.length - a.length)[0]
  if (!grid?.length) return []
  const step = Math.max(1, Math.floor(grid.length / 160))
  const out: { t: number; v: number }[] = []
  for (let i = 0; i < grid.length; i += step) {
    const t = grid[i][0]
    let v = 0
    for (const l of lots) {
      if (dayStart(l.date) > t) continue
      const s = series.get(l.coin.id)
      if (!s) continue
      const j = at(s, t)
      if (j >= 0) v += l.amount * s[j][1]
    }
    out.push({ t, v })
  }
  const last = grid[grid.length - 1]
  if (out[out.length - 1]?.t !== last[0]) {
    let v = 0
    for (const l of lots) {
      const s = series.get(l.coin.id)
      if (s?.length && dayStart(l.date) <= last[0]) v += l.amount * s[s.length - 1][1]
    }
    out.push({ t: last[0], v })
  }
  return out
}

/** Turn a 7-day hourly sparkline (ending at lastUpdated) into timestamped points. */
export function sparkSeries(m: Market): [number, number][] {
  const p = m.sparkline_in_7d?.price ?? []
  const end = new Date(m.last_updated).getTime() || Date.now()
  const stepMs = (7 * 86_400_000) / Math.max(1, p.length - 1)
  return p.map((v, i) => [end - (p.length - 1 - i) * stepMs, v])
}
