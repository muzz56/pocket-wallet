import type { Currency } from './types'

const cache = new Map<string, Intl.NumberFormat>()
function nf(key: string, make: () => Intl.NumberFormat) {
  let f = cache.get(key)
  if (!f) {
    f = make()
    cache.set(key, f)
  }
  return f
}

export const MASK = '••••'

/** Money in the display currency. Small prices keep enough significant digits. */
export function money(v: number, cur: Currency, opts: { sign?: boolean; compact?: boolean; price?: boolean } = {}) {
  if (!Number.isFinite(v)) return '—'
  const abs = Math.abs(v)
  let f: Intl.NumberFormat
  if (opts.compact && abs >= 10_000) f = nf(`c${cur}`, () => new Intl.NumberFormat('en-US', { style: 'currency', currency: cur.toUpperCase(), notation: 'compact', maximumFractionDigits: 2 }))
  else if (opts.price && abs > 0 && abs < 1)
    f = nf(`p${cur}`, () => new Intl.NumberFormat('en-US', { style: 'currency', currency: cur.toUpperCase(), minimumSignificantDigits: 2, maximumSignificantDigits: 4 }))
  else f = nf(`m${cur}`, () => new Intl.NumberFormat('en-US', { style: 'currency', currency: cur.toUpperCase(), minimumFractionDigits: 2, maximumFractionDigits: 2 }))
  const s = f.format(abs)
  if (v < 0) return `−${s}`
  return opts.sign && v > 0 ? `+${s}` : s
}

export function pct(v: number | null | undefined, digits = 2) {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  const s = `${Math.abs(v).toFixed(digits)}%`
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s
}

export function qty(v: number, symbol?: string) {
  const abs = Math.abs(v)
  const digits = abs >= 1000 ? 2 : abs >= 1 ? 4 : 8
  const s = new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(v)
  return symbol ? `${s} ${symbol.toUpperCase()}` : s
}

export function ago(at: number | null | undefined, now = Date.now()) {
  if (!at) return 'never'
  const s = Math.max(0, Math.round((now - at) / 1000))
  if (s < 10) return 'just now'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`
  return `${Math.round(s / 86_400)} d ago`
}

export const CURRENCY_LABEL: Record<Currency, string> = { usd: 'USD', cad: 'CAD', eur: 'EUR' }

export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function isValidDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00`)
  return !Number.isNaN(d.getTime()) && d.getTime() <= Date.now() + 86_400_000 && d.getFullYear() >= 2009
}
