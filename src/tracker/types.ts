export type Currency = 'usd' | 'cad' | 'eur'
export const CURRENCIES: Currency[] = ['usd', 'cad', 'eur']

/** Minimal coin identity, enough to show it before prices load. */
export interface CoinRef {
  id: string
  symbol: string
  name: string
  image?: string
}

/** One purchase. Prices are kept in the currency they were entered in. */
export interface Lot {
  id: string
  coin: CoinRef
  amount: number
  price: number
  currency: Currency
  /** YYYY-MM-DD */
  date: string
  fee?: number
  note?: string
}

export interface PriceAlert {
  id: string
  coin: CoinRef
  direction: 'above' | 'below'
  target: number
  currency: Currency
  createdAt: string
  /** Set when it fires; it stays off until re-armed. */
  triggeredAt?: string
}

export interface TrackerPrefs {
  currency: Currency
  hideBalances: boolean
  notifications: boolean
  /** Light, dark or follow the system (web; the phone app is dark). Dark until the visitor picks one. */
  theme: 'system' | 'light' | 'dark'
  /** True once the visitor has picked a theme in Settings; until then Pocket opens dark. */
  themeSet?: boolean
  /** Optional free CoinGecko Demo key, kept on this device only. */
  apiKey: string
}

/** The fields we use from CoinGecko's /coins/markets. */
export interface Market {
  id: string
  symbol: string
  name: string
  image: string
  current_price: number
  market_cap: number | null
  market_cap_rank: number | null
  total_volume: number | null
  high_24h: number | null
  low_24h: number | null
  price_change_percentage_24h: number | null
  ath: number | null
  circulating_supply: number | null
  last_updated: string
  sparkline_in_7d?: { price: number[] }
}

export interface SearchCoin {
  id: string
  name: string
  symbol: string
  market_cap_rank: number | null
  thumb: string
  large: string
}

export type ChartDays = 1 | 7 | 30 | 365
