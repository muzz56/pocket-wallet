import type { Cents } from '../mock/types'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const usdCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function formatMoney(cents: Cents): string {
  return usd.format(cents / 100)
}

export function formatSigned(cents: Cents): string {
  const s = usd.format(Math.abs(cents) / 100)
  return cents < 0 ? `−${s}` : `+${s}`
}

export function formatCompact(cents: Cents): string {
  return usdCompact.format(cents / 100)
}

/** Turns keypad digits ("1250") into cents (1250 → $12.50). */
export function digitsToCents(digits: string): Cents {
  return digits ? parseInt(digits, 10) : 0
}
