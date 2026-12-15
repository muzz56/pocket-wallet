import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'
import { createSeedDb, DB_VERSION } from './seed'
import type { ApiError, Db } from './types'

/**
 * The core of a pretend backend that lives on the device. It owns the "server"
 * state, persists it (AsyncStorage: localStorage on the web), and tells
 * subscribers which RTK Query tags went stale. Nothing here talks to a network.
 */

export const STORAGE_KEY = 'pocket.db.v2'

export type Tag =
  | 'Wallet'
  | 'Transactions'
  | 'Contacts'
  | 'Merchant'
  | 'Payments'
  | 'Payouts'
  | 'Feed'
  | 'Holdings'
  | 'CryptoTxs'
  | 'Addresses'
export const ALL_TAGS: Tag[] = ['Wallet', 'Transactions', 'Contacts', 'Merchant', 'Payments', 'Payouts', 'Feed', 'Holdings', 'CryptoTxs', 'Addresses']

export interface ServerNotice {
  tone: 'success' | 'info' | 'error'
  text: string
}
type Listener = (tags: Tag[], notice?: ServerNotice) => void
type HydrateHook = () => void

const listeners = new Set<Listener>()
const hydrateHooks = new Set<HydrateHook>()
let db: Db = createSeedDb()
let hydrated = false

export function getDb() {
  return db
}

function isValid(parsed: Db | null): parsed is Db {
  return Boolean(parsed && parsed.version === DB_VERSION && parsed.wallet && parsed.merchant && parsed.crypto)
}

/** Load saved state (or seed fresh data). Call once before the first request. */
export async function hydrateDb() {
  if (hydrated) return
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as Db) : null
    db = isValid(parsed) ? parsed : createSeedDb()
  } catch {
    db = createSeedDb()
  }
  hydrated = true
  persist()
  hydrateHooks.forEach((fn) => fn())
}

/** Server modules register timers to resume (pending requests, confirmations). */
export function onHydrate(fn: HydrateHook) {
  hydrateHooks.add(fn)
}

let writing: Promise<void> = Promise.resolve()
function persist() {
  const snapshot = JSON.stringify(db)
  // Serialise writes so an older snapshot never lands after a newer one.
  writing = writing.then(() => AsyncStorage.setItem(STORAGE_KEY, snapshot)).catch(() => undefined)
}

export function commit(tags: Tag[], notice?: ServerNotice) {
  persist()
  listeners.forEach((fn) => fn(tags, notice))
}

export function subscribe(fn: Listener) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function fail(status: number, message: string): never {
  throw { status, message } satisfies ApiError
}

export function replaceDb(next: Db) {
  db = next
  hydrateHooks.forEach((fn) => fn())
}

export function resetDb() {
  replaceDb(createSeedDb())
  commit(ALL_TAGS)
}

/* Open the web demo in two tabs: a change in one shows up in the other. */
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return
    try {
      const parsed = JSON.parse(e.newValue) as Db
      if (!isValid(parsed)) return
      replaceDb(parsed)
      listeners.forEach((fn) => fn(ALL_TAGS))
    } catch {
      // Ignore malformed writes.
    }
  })
}
