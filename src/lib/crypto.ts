import type { AssetSymbol } from '@/mock/types'
import type { Rng } from './rng'

/**
 * Fictional "Pocket testnet" addresses: `pk1` + 30 body characters + 4 checksum
 * characters, all from a base32 alphabet without look-alikes. The checksum is
 * an FNV-1a hash of the body. Nothing here is a real chain format.
 */

export const ADDRESS_PREFIX = 'pk1'
const ALPHABET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
const BODY_LEN = 30
const CHECK_LEN = 4

function fnv1a(text: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

function checksum(body: string) {
  let h = fnv1a(ADDRESS_PREFIX + body)
  let out = ''
  for (let i = 0; i < CHECK_LEN; i++) {
    out += ALPHABET[h & 31]
    h >>>= 5
  }
  return out
}

export function makeAddress(rng: Rng | (() => number)) {
  const next = typeof rng === 'function' ? rng : rng.next
  let body = ''
  for (let i = 0; i < BODY_LEN; i++) body += ALPHABET[Math.floor(next() * 32)]
  return ADDRESS_PREFIX + body + checksum(body)
}

export type AddressCheck = { ok: true } | { ok: false; reason: string }

export function validateAddress(raw: string): AddressCheck {
  const value = raw.trim().toLowerCase()
  if (!value) return { ok: false, reason: 'Enter an address' }
  if (!value.startsWith(ADDRESS_PREFIX)) return { ok: false, reason: `Pocket addresses start with “${ADDRESS_PREFIX}”` }
  const rest = value.slice(ADDRESS_PREFIX.length)
  if (rest.length !== BODY_LEN + CHECK_LEN) return { ok: false, reason: `Should be ${ADDRESS_PREFIX.length + BODY_LEN + CHECK_LEN} characters (got ${value.length})` }
  for (const ch of rest) if (!ALPHABET.includes(ch)) return { ok: false, reason: `“${ch}” isn’t allowed in an address` }
  const body = rest.slice(0, BODY_LEN)
  if (checksum(body) !== rest.slice(BODY_LEN)) return { ok: false, reason: 'Checksum doesn’t match. Check for a typo.' }
  return { ok: true }
}

export function shortAddress(address: string) {
  return `${address.slice(0, 7)}…${address.slice(-5)}`
}

/** "pk1qx8g f2tv dw0s …" for easier reading. */
export function groupedAddress(address: string) {
  return address.replace(/(.{4})/g, '$1 ').trim()
}

export function fakeHash(next: () => number = Math.random) {
  let s = '0x'
  for (let i = 0; i < 40; i++) s += '0123456789abcdef'[Math.floor(next() * 16)]
  return s
}

/* --------------------------------------------------------------- amounts */

export const DECIMALS: Record<AssetSymbol | 'USD', number> = { USD: 2, PUSD: 2, NVA: 4, LMN: 2, ORB: 2, EMB: 4 }

export function formatAsset(amount: number, asset: AssetSymbol | 'USD', opts: { sign?: boolean } = {}) {
  if (asset === 'USD') {
    const s = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Math.abs(amount))
    return opts.sign ? `${amount < 0 ? '−' : '+'}${s}` : amount < 0 ? `−${s}` : s
  }
  const d = DECIMALS[asset]
  const s = Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: Math.min(2, d), maximumFractionDigits: d })
  const label = asset === 'PUSD' ? 'pUSD' : asset
  return `${opts.sign ? (amount < 0 ? '−' : '+') : amount < 0 ? '−' : ''}${s} ${label}`
}

export function formatUsd(amount: number, opts: { sign?: boolean; compact?: boolean } = {}) {
  const abs = Math.abs(amount)
  const digits = abs > 0 && abs < 1 ? 4 : 2
  const s = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: opts.compact ? 0 : 2,
    maximumFractionDigits: opts.compact ? 1 : digits,
    notation: opts.compact ? 'compact' : 'standard',
  }).format(abs)
  if (opts.sign) return `${amount < 0 ? '−' : '+'}${s}`
  return amount < 0 ? `−${s}` : s
}

export function formatPct(p: number) {
  return `${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(2)}%`
}

/** Round down to an asset's precision so we never promise more than we have. */
export function floorTo(amount: number, asset: AssetSymbol | 'USD') {
  const f = 10 ** DECIMALS[asset]
  return Math.floor(amount * f + 1e-9) / f
}
