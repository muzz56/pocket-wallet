import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react'
import { CgError, cgGet, cooldownLeft } from './cg'
import type { ChartDays, Market, SearchCoin } from './types'

interface CgArgs {
  path: string
  ttl: number
}
export interface CgMeta {
  at: number
  stale: boolean
}
export interface CgFail {
  status: number | 'offline' | 'limited'
  message: string
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (clearTimeout(t), resolve()), { once: true })
  })

/** When rate-limited with nothing cached, wait out the cooldown and try again (up to 3 tries) rather than failing. */
const cgBaseQuery: BaseQueryFn<CgArgs, unknown, CgFail, unknown, CgMeta> = async ({ path, ttl }, api) => {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await cgGet(path, ttl)
      return { data: r.data, meta: { at: r.at, stale: r.stale } }
    } catch (e) {
      const err = e instanceof CgError ? e : new CgError('offline', String(e))
      if (err.status === 'limited' && attempt < 2 && !api.signal.aborted) {
        await wait(cooldownLeft() + 500, api.signal)
        if (!api.signal.aborted) continue
      }
      return { error: { status: err.status, message: err.message } }
    }
  }
}

const MIN = 60_000
export const CHART_TTL: Record<ChartDays, number> = { 1: 5 * MIN, 7: 30 * MIN, 30: 2 * 60 * MIN, 365: 12 * 60 * MIN }

export interface Timed<T> {
  data: T
  at: number
  stale: boolean
}
const timed = <T,>(data: T, meta: CgMeta | undefined): Timed<T> => ({ data, at: meta?.at ?? Date.now(), stale: meta?.stale ?? false })

/** Exchange rates as units of each currency per 1 USD. */
export type Fx = Record<'usd' | 'cad' | 'eur', number>

/**
 * Live data from CoinGecko's public API. Prices are always fetched in USD and
 * converted with CoinGecko's own exchange rates, so one request serves every
 * display currency.
 */
export const cgApi = createApi({
  reducerPath: 'cg',
  baseQuery: cgBaseQuery,
  keepUnusedDataFor: 300,
  endpoints: (build) => ({
    markets: build.query<Timed<Market[]>, string[]>({
      query: (ids) => ({
        path: `/coins/markets?vs_currency=usd&ids=${[...ids].sort().join(',')}&order=market_cap_desc&per_page=250&page=1&sparkline=true&price_change_percentage=24h`,
        ttl: MIN,
      }),
      transformResponse: (data: Market[], meta: CgMeta | undefined) => timed(data, meta),
    }),
    topMarkets: build.query<Timed<Market[]>, void>({
      query: () => ({ path: '/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&sparkline=true&price_change_percentage=24h', ttl: 5 * MIN }),
      transformResponse: (data: Market[], meta: CgMeta | undefined) => timed(data, meta),
    }),
    search: build.query<SearchCoin[], string>({
      query: (q) => ({ path: `/search?query=${encodeURIComponent(q.trim().toLowerCase())}`, ttl: 24 * 60 * MIN - MIN }),
      transformResponse: (data: { coins: SearchCoin[] }) => data.coins.slice(0, 25),
    }),
    chart: build.query<Timed<[number, number][]>, { id: string; days: ChartDays }>({
      query: ({ id, days }) => ({ path: `/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${days}`, ttl: CHART_TTL[days] }),
      transformResponse: (data: { prices: [number, number][] }, meta: CgMeta | undefined) => timed(data.prices, meta),
    }),
    fx: build.query<Fx, void>({
      query: () => ({ path: '/exchange_rates', ttl: 6 * 60 * MIN }),
      transformResponse: (data: { rates: Record<string, { value: number }> }) => {
        const usd = data.rates.usd.value
        return { usd: 1, cad: data.rates.cad.value / usd, eur: data.rates.eur.value / usd }
      },
    }),
  }),
})

export const { useMarketsQuery, useTopMarketsQuery, useSearchQuery, useChartQuery, useFxQuery } = cgApi
