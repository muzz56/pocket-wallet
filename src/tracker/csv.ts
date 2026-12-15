import { isValidDate } from './format'
import { CURRENCIES, type Currency, type Lot } from './types'

export const CSV_HEADER = ['coin_id', 'symbol', 'name', 'amount', 'price', 'currency', 'date', 'fee', 'note'] as const

function esc(v: string | number | undefined) {
  const s = v === undefined ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(lots: Lot[]) {
  const rows = lots.map((l) => [l.coin.id, l.coin.symbol, l.coin.name, l.amount, l.price, l.currency, l.date, l.fee ?? '', l.note ?? ''].map(esc).join(','))
  return [CSV_HEADER.join(','), ...rows].join('\n') + '\n'
}

/** RFC 4180-ish parser: quoted fields, escaped quotes, CRLF. */
export function parseCsvText(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const s = text.replace(/^﻿/, '')
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

export interface ParsedRow {
  line: number
  lot?: Omit<Lot, 'id'>
  /** Symbol to look up when there is no coin_id. */
  needsLookup?: string
  error?: string
}

const num = (s: string | undefined) => {
  if (s === undefined || s.trim() === '') return undefined
  const n = Number(s.replace(/[$,\s]/g, ''))
  return Number.isFinite(n) ? n : NaN
}

/** Parse an export from Pocket (or any CSV with these column names). */
export function parseLots(text: string, fallbackCurrency: Currency): { rows: ParsedRow[]; headerError?: string } {
  const table = parseCsvText(text)
  if (!table.length) return { rows: [], headerError: 'The file is empty.' }
  const header = table[0].map((h) => h.trim().toLowerCase())
  const col = (name: string) => header.indexOf(name)
  if (col('amount') < 0 || col('price') < 0 || (col('coin_id') < 0 && col('symbol') < 0))
    return { rows: [], headerError: 'Needs a header row with amount, price and coin_id (or symbol).' }
  const rows: ParsedRow[] = table.slice(1).map((r, i) => {
    const line = i + 2
    const get = (n: string) => (col(n) >= 0 ? r[col(n)]?.trim() : undefined)
    const amount = num(get('amount'))
    const price = num(get('price'))
    const fee = num(get('fee'))
    const id = get('coin_id')?.toLowerCase()
    const symbol = get('symbol') ?? ''
    const currency = (get('currency')?.toLowerCase() || fallbackCurrency) as Currency
    const date = get('date') || new Date().toISOString().slice(0, 10)
    if (!(amount! > 0)) return { line, error: 'amount must be a number above 0' }
    if (!(price! >= 0)) return { line, error: 'price must be a number' }
    if (fee !== undefined && !(fee >= 0)) return { line, error: 'fee must be a number' }
    if (!CURRENCIES.includes(currency)) return { line, error: `currency must be USD, CAD or EUR` }
    if (!isValidDate(date)) return { line, error: 'date must be YYYY-MM-DD' }
    if (!id && !symbol) return { line, error: 'needs coin_id or symbol' }
    const lot: Omit<Lot, 'id'> = {
      coin: { id: id ?? '', symbol: symbol.toLowerCase(), name: get('name') || symbol.toUpperCase() || id || '' },
      amount: amount!,
      price: price!,
      currency,
      date,
      fee: fee || undefined,
      note: get('note') || undefined,
    }
    return id ? { line, lot } : { line, lot, needsLookup: symbol }
  })
  return { rows }
}
