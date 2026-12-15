import { createRng, type Rng } from '../lib/rng'
import type { Category, Contact, Db, FeedEvent, MerchantPayment, Payout, Txn } from './types'

/**
 * Seeded generator for the whole demo world. Every person, business and amount
 * here is invented. Dates are anchored to the day the demo is first opened so
 * the data always looks recent.
 */

export const DB_VERSION = 1
export const DEFAULT_SEED = 20261215
export const MERCHANT_ID = 'c_marigold'
export const MERCHANT_NAME = 'Marigold Coffee Co.'

const FIRST = ['Maya', 'Leo', 'Priya', 'Sam', 'Noor', 'Diego', 'Hana', 'Theo', 'Ines', 'Kofi', 'Ruby', 'Felix', 'Zara', 'Omar', 'Lena', 'Jun', 'Aria', 'Ezra', 'Tess', 'Malik']
const LAST = ['Okafor', 'Brandt', 'Nair', 'Whitaker', 'Haddad', 'Alvarez', 'Sato', 'Marsh', 'Duarte', 'Mensah', 'Castell', 'Lindqvist', 'Pereira', 'Kowal', 'Achebe', 'Moreau']

const SHOPS: Record<Exclude<Category, 'Transfers' | 'Income'>, { names: string[]; min: number; max: number }> = {
  'Food & Drink': { names: [MERCHANT_NAME, 'Copperkettle Diner', 'Paper Lantern Ramen', 'Sprig Salad Bar'], min: 450, max: 4200 },
  Groceries: { names: ['Mossbank Grocers', 'Fig & Thistle Market'], min: 1800, max: 12500 },
  Transport: { names: ['Zephyr Rides', 'Cityline Transit Pass', 'Quickfuel Station'], min: 275, max: 5800 },
  Shopping: { names: ['Thimble & Thread', 'Driftwood Books', 'Gadgetry Outlet'], min: 1500, max: 18000 },
  Bills: { names: ['Pinecone Utilities', 'Juniper Mobile', 'Skyloft Internet'], min: 3500, max: 11000 },
  Entertainment: { names: ['Lanternfish Cinema', 'Glowworm Streaming', 'Tidepool Arcade'], min: 899, max: 4500 },
}

const NOTES = ['Dinner split', 'Concert tickets', 'Groceries', 'Rent share', 'Birthday gift', 'Coffee run', 'Cab home', 'Book club', 'Pizza night', 'Climbing pass']

const DAY = 86_400_000

function at(base: number, daysAgo: number, rng: Rng) {
  const d = new Date(base - daysAgo * DAY)
  d.setHours(rng.int(7, 21), rng.int(0, 59), rng.int(0, 59), 0)
  return d
}

function makeContacts(rng: Rng): Contact[] {
  const used = new Set<string>()
  const people: Contact[] = []
  while (people.length < 12) {
    const first = rng.pick(FIRST)
    const last = rng.pick(LAST)
    const name = `${first} ${last}`
    if (used.has(first)) continue
    used.add(first)
    people.push({
      id: `c_${first.toLowerCase()}`,
      name,
      handle: `@${first.toLowerCase()}${last[0].toLowerCase()}`,
      kind: 'person',
      hue: people.length % 8,
    })
  }
  return [
    { id: MERCHANT_ID, name: MERCHANT_NAME, handle: '@marigoldcoffee', kind: 'business', hue: 3 },
    ...people.sort((a, b) => a.name.localeCompare(b.name)),
  ]
}

function makeTransactions(rng: Rng, now: number, contacts: Contact[]): Txn[] {
  const txns: Txn[] = []
  let n = 0
  const id = () => `t_seed_${(n++).toString(36)}`
  const people = contacts.filter((c) => c.kind === 'person')
  const categories = Object.keys(SHOPS) as (keyof typeof SHOPS)[]

  for (let day = 0; day < 60; day++) {
    const count = rng.int(0, 3)
    for (let i = 0; i < count; i++) {
      const category = rng.pick(categories)
      if (category === 'Bills' && !rng.chance(0.15)) continue
      const shop = SHOPS[category]
      const name = rng.pick(shop.names)
      txns.push({
        id: id(),
        createdAt: at(now, day, rng).toISOString(),
        amount: -rng.int(shop.min, shop.max),
        counterparty: name,
        contactId: name === MERCHANT_NAME ? MERCHANT_ID : undefined,
        category,
        kind: name === MERCHANT_NAME ? 'qr' : 'card',
        status: 'completed',
      })
    }
    if (rng.chance(0.22)) {
      const p = rng.pick(people)
      const out = rng.chance(0.55)
      txns.push({
        id: id(),
        createdAt: at(now, day, rng).toISOString(),
        amount: (out ? -1 : 1) * rng.int(5, 90) * 100,
        counterparty: p.name,
        contactId: p.id,
        category: out ? 'Transfers' : 'Income',
        kind: out ? 'p2p_out' : 'p2p_in',
        status: 'completed',
        note: rng.pick(NOTES),
      })
    }
    const date = new Date(now - day * DAY)
    if (date.getDate() === 1 || date.getDate() === 15) {
      date.setHours(9, 0, 0, 0)
      txns.push({
        id: id(),
        createdAt: date.toISOString(),
        amount: 248_500,
        counterparty: 'Bluefin Design Studio',
        category: 'Income',
        kind: 'income',
        status: 'completed',
        note: 'Payroll',
      })
    }
  }
  return txns
    .filter((t) => new Date(t.createdAt).getTime() <= now)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

function makeMerchant(rng: Rng, now: number) {
  const payments: MerchantPayment[] = []
  let n = 0
  const methods = ['Card tap', 'Card tap', 'Pocket QR', 'Pocket QR', 'Pocket transfer'] as const
  for (let day = 0; day < 30; day++) {
    const weekday = new Date(now - day * DAY).getDay()
    const busy = weekday === 0 || weekday === 6 ? 1.35 : 1
    const count = Math.round(rng.int(9, 22) * busy)
    for (let i = 0; i < count; i++) {
      const created = at(now, day, rng)
      if (created.getTime() > now) continue
      const refunded = rng.chance(0.03)
      payments.push({
        id: `p_seed_${(n++).toString(36)}`,
        createdAt: created.toISOString(),
        amount: rng.int(7, 56) * 50,
        customer: `${rng.pick(FIRST)} ${rng.pick(LAST)[0]}.`,
        method: rng.pick(methods),
        status: refunded ? 'refunded' : 'succeeded',
        refundedAt: refunded ? new Date(created.getTime() + 3_600_000).toISOString() : undefined,
      })
    }
  }
  payments.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const net = (from: number, to: number) =>
    payments
      .filter((p) => {
        const t = new Date(p.createdAt).getTime()
        return p.status === 'succeeded' && t >= from && t < to
      })
      .reduce((s, p) => s + p.amount, 0)

  // Payouts every two days, covering the two days before.
  const payouts: Payout[] = []
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const today = startOfToday.getTime()
  for (let k = 1; k <= 7; k++) {
    const created = today - (k * 2 - 1) * DAY + 6 * 3_600_000
    const amount = net(created - 2 * DAY, created)
    payouts.push({
      id: `po_seed_${k}`,
      createdAt: new Date(created).toISOString(),
      arrivalDate: new Date(created + DAY).toISOString(),
      amount,
      status: k === 1 ? 'in_transit' : 'paid',
      destination: 'Demo Bank •••• 4821',
    })
  }
  const lastCovered = today - DAY + 6 * 3_600_000
  const available = net(lastCovered, now + 1)
  payouts.unshift({
    id: 'po_seed_next',
    createdAt: new Date(today + DAY + 6 * 3_600_000).toISOString(),
    arrivalDate: new Date(today + 2 * DAY + 6 * 3_600_000).toISOString(),
    amount: available,
    status: 'scheduled',
    destination: 'Demo Bank •••• 4821',
  })

  const feed: FeedEvent[] = payments.slice(0, 8).map((p) => ({
    id: `f_${p.id}`,
    at: p.createdAt,
    type: 'payment',
    amount: p.amount,
    title: `${p.customer} paid`,
    detail: p.method,
    fromWallet: false,
  }))

  return {
    id: MERCHANT_ID,
    name: MERCHANT_NAME,
    available,
    pending: payouts[1].amount,
    payments,
    payouts,
    feed,
  }
}

export function createSeedDb(seed = DEFAULT_SEED, now = Date.now()): Db {
  const rng = createRng(seed)
  const contacts = makeContacts(rng)
  return {
    version: DB_VERSION,
    seed,
    seededAt: new Date(now).toISOString(),
    wallet: {
      owner: { name: 'Avery Quinn', handle: '@averyq' },
      balance: 248_120,
      card: { last4: '4242', number: 'DEMO 0000 0000 4242', expiry: '09/29', holder: 'AVERY QUINN' },
    },
    contacts,
    transactions: makeTransactions(rng, now, contacts),
    merchant: makeMerchant(rng, now),
  }
}
