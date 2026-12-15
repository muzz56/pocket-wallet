import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * CoinGecko client for the free, keyless public API (about 5 calls a minute per
 * IP). Every request goes through one queue with a small token bucket, responses
 * are cached in memory and on the device for at most 24 hours (CoinGecko's
 * terms ask for a refresh at least daily), and a 429 backs off with growing
 * delays while cached data keeps the app usable.
 */

const BASE = 'https://api.coingecko.com/api/v3'
const PREFIX = 'cg:'
export const MAX_AGE = 24 * 60 * 60 * 1000

export type NetEvent = { kind: 'ok'; at: number } | { kind: 'offline' } | { kind: 'limited'; until: number }

export interface CgResult<T> {
  data: T
  /** When this data was fetched from CoinGecko. */
  at: number
  /** True when the network failed or we are rate-limited and this is older cached data. */
  stale: boolean
}

export class CgError extends Error {
  constructor(
    public status: number | 'offline' | 'limited',
    message: string,
  ) {
    super(message)
  }
}

interface Entry {
  at: number
  data: unknown
}

const mem = new Map<string, Entry>()
const inflight = new Map<string, Promise<CgResult<unknown>>>()
let onNet: (e: NetEvent) => void = () => undefined
let getKey: () => string = () => ''

// Token bucket: a short burst for the first screen, then about one call per 15 s.
let tokens = 3
let lastRefill = Date.now()
let cooldownUntil = 0
let backoffMs = 0
let chain: Promise<unknown> = Promise.resolve()

function bucket() {
  return getKey() ? { capacity: 10, refillMs: 700 } : { capacity: 3, refillMs: 15_000 }
}

export function configureCg(opts: { onNet: (e: NetEvent) => void; getKey: () => string }) {
  onNet = opts.onNet
  getKey = opts.getKey
}

export function cooldownLeft() {
  return Math.max(0, cooldownUntil - Date.now())
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function takeToken() {
  for (;;) {
    const { capacity, refillMs } = bucket()
    const now = Date.now()
    const gained = Math.floor((now - lastRefill) / refillMs)
    if (gained > 0) {
      tokens = Math.min(capacity, tokens + gained)
      lastRefill += gained * refillMs
    }
    if (tokens > 0) {
      tokens -= 1
      return
    }
    await sleep(refillMs - (now - lastRefill) + 20)
  }
}

async function readCache(path: string): Promise<Entry | undefined> {
  const hit = mem.get(path)
  if (hit) return hit
  try {
    const raw = await AsyncStorage.getItem(PREFIX + path)
    if (!raw) return undefined
    const entry = JSON.parse(raw) as Entry
    if (Date.now() - entry.at > MAX_AGE) return undefined
    mem.set(path, entry)
    return entry
  } catch {
    return undefined
  }
}

function writeCache(path: string, entry: Entry, persist: boolean) {
  mem.set(path, entry)
  if (persist) AsyncStorage.setItem(PREFIX + path, JSON.stringify(entry)).catch(() => undefined)
}

/** Drop cached responses older than 24 hours. */
export async function pruneCache() {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX))
    const pairs = await AsyncStorage.multiGet(keys)
    const old = pairs.filter(([, v]) => {
      try {
        return !v || Date.now() - (JSON.parse(v) as Entry).at > MAX_AGE
      } catch {
        return true
      }
    })
    if (old.length) await AsyncStorage.multiRemove(old.map(([k]) => k))
  } catch {
    // Storage unavailable: nothing to prune.
  }
}

export async function clearCgCache() {
  mem.clear()
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX))
    await AsyncStorage.multiRemove(keys)
  } catch {
    // ignore
  }
}

function staleOr<T>(entry: Entry | undefined, err: CgError): CgResult<T> {
  if (entry && Date.now() - entry.at <= MAX_AGE) return { data: entry.data as T, at: entry.at, stale: true }
  throw err
}

/** Browsers report connectivity; native fetch failures are treated as offline. */
function likelyOnline() {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine !== false
}

/** Back off exponentially (60 s, doubling, max 10 min), honouring Retry-After when sent. */
function limited<T>(retryAfterMs: number, entry: Entry | undefined): CgResult<T> {
  backoffMs = Math.min(Math.max(60_000, backoffMs * 2), 10 * 60_000)
  cooldownUntil = Date.now() + Math.max(backoffMs, Number.isFinite(retryAfterMs) ? retryAfterMs : 0)
  tokens = 0
  onNet({ kind: 'limited', until: cooldownUntil })
  return staleOr<T>(entry, new CgError('limited', 'CoinGecko rate limit reached. Retrying soon.'))
}

async function network<T>(path: string, ttl: number, persist: boolean): Promise<CgResult<T>> {
  const cached = await readCache(path)
  if (cached && Date.now() - cached.at < ttl) return { data: cached.data as T, at: cached.at, stale: false }
  if (Date.now() < cooldownUntil) return staleOr<T>(cached, new CgError('limited', 'CoinGecko rate limit reached. Retrying soon.'))

  // Serialise network calls so the bucket is respected across screens.
  const run = chain.then(async (): Promise<CgResult<T>> => {
    // Another caller may have filled the cache while we waited.
    const again = mem.get(path)
    if (again && Date.now() - again.at < ttl) return { data: again.data as T, at: again.at, stale: false }
    if (Date.now() < cooldownUntil) return staleOr<T>(again ?? cached, new CgError('limited', 'CoinGecko rate limit reached. Retrying soon.'))
    await takeToken()
    const key = getKey()
    const url = `${BASE}${path}${key ? `${path.includes('?') ? '&' : '?'}x_cg_demo_api_key=${encodeURIComponent(key)}` : ''}`
    let res: Response
    try {
      res = await fetch(url, { headers: { Accept: 'application/json' } })
    } catch {
      // CoinGecko's 429 responses carry no CORS header, so in a browser a rate limit
      // surfaces as a network error. If the browser says it's online, treat it as one.
      if (likelyOnline()) return limited<T>(0, again ?? cached)
      onNet({ kind: 'offline' })
      return staleOr<T>(again ?? cached, new CgError('offline', 'You are offline and nothing is cached yet.'))
    }
    if (res.status === 429) return limited<T>(Number(res.headers.get('retry-after')) * 1000, again ?? cached)
    if (!res.ok) {
      const err = new CgError(res.status, `CoinGecko returned ${res.status}`)
      if (res.status >= 500) return staleOr<T>(again ?? cached, err)
      throw err
    }
    const data = (await res.json()) as T
    backoffMs = 0
    const at = Date.now()
    writeCache(path, { at, data }, persist)
    onNet({ kind: 'ok', at })
    return { data, at, stale: false }
  })
  chain = run.catch(() => undefined)
  return run
}

/** GET a CoinGecko path, from cache when fresh enough. Concurrent calls for one path share a request. */
export function cgGet<T>(path: string, ttl: number, persist = true): Promise<CgResult<T>> {
  const pending = inflight.get(path)
  if (pending) return pending as Promise<CgResult<T>>
  const p = network<T>(path, ttl, persist).finally(() => inflight.delete(path))
  inflight.set(path, p as Promise<CgResult<unknown>>)
  return p
}
