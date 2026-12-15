import { nanoid } from '@reduxjs/toolkit'
import type { CoinRef, Lot, Market, PriceAlert } from './types'

const BTC: CoinRef = { id: 'bitcoin', symbol: 'btc', name: 'Bitcoin' }
const ETH: CoinRef = { id: 'ethereum', symbol: 'eth', name: 'Ethereum' }
const SOL: CoinRef = { id: 'solana', symbol: 'sol', name: 'Solana' }
const LINK: CoinRef = { id: 'chainlink', symbol: 'link', name: 'Chainlink' }
const USDC: CoinRef = { id: 'usd-coin', symbol: 'usdc', name: 'USDC' }

export const SAMPLE_IDS = ['bitcoin', 'ethereum', 'solana', 'chainlink', 'usd-coin', 'dogecoin', 'cardano', 'avalanche-2']

const lot = (coin: CoinRef, amount: number, price: number, date: string, fee?: number, note?: string): Lot => ({
  id: nanoid(10),
  coin,
  amount,
  price,
  currency: 'usd',
  date,
  fee,
  note,
})

const daysAgo = (n: number) => {
  const d = new Date(Date.now() - n * 86_400_000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const round3 = (v: number) => Number(v.toPrecision(3))

/**
 * A made-up example portfolio of real coins. Buy prices are set relative to the live price
 * (some up, some down) so the example shows a realistic mix whatever the market is doing.
 * Alerts sit 8% either side of the live price when it's known.
 */
export function samplePortfolio(markets: Market[] | undefined) {
  const price = (id: string) => markets?.find((m) => m.id === id)?.current_price
  /** Buy price: live price × ratio, or the fallback when prices haven't loaded. */
  const buy = (id: string, ratio: number, fallback: number) => {
    const p = price(id)
    return p ? round3(p * ratio) : fallback
  }
  const lots: Lot[] = [
    lot(BTC, 0.12, buy('bitcoin', 0.64, 42_150), daysAgo(340), 6.5, 'Sample'),
    lot(BTC, 0.05, buy('bitcoin', 0.93, 61_800), daysAgo(150), 3, 'Sample'),
    lot(ETH, 1.8, buy('ethereum', 0.78, 2_310), daysAgo(300), 4, 'Sample'),
    lot(ETH, 0.6, buy('ethereum', 1.12, 3_420), daysAgo(60), 2, 'Sample'),
    lot(SOL, 22, buy('solana', 0.71, 96.4), daysAgo(260), 1.5, 'Sample'),
    lot(LINK, 140, buy('chainlink', 1.18, 14.2), daysAgo(120), undefined, 'Sample'),
    lot(USDC, 800, 1, daysAgo(200), undefined, 'Sample'),
  ]
  const watchlist: CoinRef[] = [
    { id: 'dogecoin', symbol: 'doge', name: 'Dogecoin' },
    { id: 'cardano', symbol: 'ada', name: 'Cardano' },
    { id: 'avalanche-2', symbol: 'avax', name: 'Avalanche' },
  ]
  const alerts: PriceAlert[] = []
  const btc = price('bitcoin')
  const eth = price('ethereum')
  const now = new Date().toISOString()
  if (btc) alerts.push({ id: nanoid(10), coin: BTC, direction: 'above', target: Math.round(btc * 1.08), currency: 'usd', createdAt: now })
  if (eth) alerts.push({ id: nanoid(10), coin: ETH, direction: 'below', target: Math.round(eth * 0.92), currency: 'usd', createdAt: now })
  // Logos from the live data, when we have it.
  for (const l of lots) l.coin = { ...l.coin, image: markets?.find((m) => m.id === l.coin.id)?.image }
  for (const w of watchlist) w.image = markets?.find((m) => m.id === w.id)?.image
  return { lots, watchlist, alerts }
}
