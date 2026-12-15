import { createRng, uid } from '../lib/rng'
import { formatMoney } from '../lib/money'
import { createSeedDb, DB_VERSION, MERCHANT_ID } from './seed'
import type { ApiError, Cents, Db, FeedEvent, MerchantPayment, PaymentMethod, Txn } from './types'

/**
 * A pretend backend that lives in the browser. It owns the "server" state,
 * persists it to localStorage, and tells subscribers which RTK Query tags went
 * stale. Nothing here talks to a network.
 */

export const STORAGE_KEY = 'pocket.db.v1'

export type Tag = 'Wallet' | 'Transactions' | 'Contacts' | 'Merchant' | 'Payments' | 'Payouts' | 'Feed'
export const ALL_TAGS: Tag[] = ['Wallet', 'Transactions', 'Contacts', 'Merchant', 'Payments', 'Payouts', 'Feed']

export interface ServerNotice {
  tone: 'success' | 'info'
  text: string
}
type Listener = (tags: Tag[], notice?: ServerNotice) => void

const listeners = new Set<Listener>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
let db: Db = load()

function load(): Db {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Db
      if (parsed?.version === DB_VERSION && parsed.wallet && parsed.merchant) return parsed
    }
  } catch {
    // Corrupt or blocked storage: fall through to a fresh seed.
  }
  const fresh = createSeedDb()
  persist(fresh)
  return fresh
}

function persist(state: Db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage full or disabled: the demo still works for this session.
  }
}

function commit(tags: Tag[], notice?: ServerNotice) {
  persist(db)
  listeners.forEach((fn) => fn(tags, notice))
}

export function subscribe(fn: Listener) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function fail(status: number, message: string): never {
  throw { status, message } satisfies ApiError
}

function syncScheduledPayout() {
  const next = db.merchant.payouts.find((p) => p.status === 'scheduled')
  if (next) next.amount = Math.max(0, db.merchant.available)
}

function pushFeed(event: Omit<FeedEvent, 'id' | 'at'>) {
  db.merchant.feed.unshift({ id: uid('f'), at: new Date().toISOString(), ...event })
  db.merchant.feed = db.merchant.feed.slice(0, 40)
}

function addMerchantPayment(amount: Cents, customer: string, method: PaymentMethod, walletTxnId?: string) {
  const payment: MerchantPayment = {
    id: uid('p'),
    createdAt: new Date().toISOString(),
    amount,
    customer,
    method,
    status: 'succeeded',
    walletTxnId,
  }
  db.merchant.payments.unshift(payment)
  db.merchant.available += amount
  syncScheduledPayout()
  pushFeed({
    type: 'payment',
    amount,
    title: `${customer} paid`,
    detail: walletTxnId ? `${method} · from the wallet` : method,
    fromWallet: Boolean(walletTxnId),
  })
  return payment
}

/* ---------------------------------------------------------------- requests */

function scheduleRequest(txn: Txn) {
  if (txn.status !== 'pending' || !txn.resolveAt || timers.has(txn.id)) return
  const wait = Math.max(0, new Date(txn.resolveAt).getTime() - Date.now())
  timers.set(
    txn.id,
    setTimeout(() => {
      timers.delete(txn.id)
      const live = db.transactions.find((t) => t.id === txn.id)
      if (!live || live.status !== 'pending') return
      live.status = 'completed'
      live.createdAt = new Date().toISOString()
      delete live.resolveAt
      db.wallet.balance += live.amount
      commit(['Wallet', 'Transactions'], {
        tone: 'success',
        text: `${live.counterparty} paid your request for ${formatMoney(live.amount)}`,
      })
    }, wait),
  )
}

function scheduleAllRequests() {
  db.transactions.forEach(scheduleRequest)
}

/* ------------------------------------------------------------------ routes */

export interface SendMoneyArgs {
  contactId: string
  amount: Cents
  note?: string
  channel: 'p2p' | 'qr'
}
export interface RequestMoneyArgs {
  contactId: string
  amount: Cents
  note?: string
}

export const routes = {
  getWallet: () => db.wallet,
  getContacts: () => db.contacts,
  getTransactions: () => db.transactions,

  sendMoney: ({ contactId, amount, note, channel }: SendMoneyArgs) => {
    const contact = db.contacts.find((c) => c.id === contactId)
    if (!contact) fail(404, 'Contact not found')
    if (!Number.isInteger(amount) || amount <= 0) fail(422, 'Enter an amount above $0.00')
    if (amount > db.wallet.balance) fail(422, 'Not enough demo money for that')
    const isBusiness = contact.kind === 'business'
    const txn: Txn = {
      id: uid('t'),
      createdAt: new Date().toISOString(),
      amount: -amount,
      counterparty: contact.name,
      contactId,
      category: isBusiness ? 'Food & Drink' : 'Transfers',
      kind: channel === 'qr' ? 'qr' : 'p2p_out',
      status: 'completed',
      note: note?.trim() || undefined,
    }
    db.transactions.unshift(txn)
    db.wallet.balance -= amount
    if (isBusiness && contactId === MERCHANT_ID) {
      addMerchantPayment(amount, `${db.wallet.owner.name.split(' ')[0]} Q.`, channel === 'qr' ? 'Pocket QR' : 'Pocket transfer', txn.id)
    }
    commit(isBusiness ? ['Wallet', 'Transactions', 'Merchant', 'Payments', 'Payouts', 'Feed'] : ['Wallet', 'Transactions'])
    return { txn, balance: db.wallet.balance }
  },

  requestMoney: ({ contactId, amount, note }: RequestMoneyArgs) => {
    const contact = db.contacts.find((c) => c.id === contactId)
    if (!contact) fail(404, 'Contact not found')
    if (contact.kind !== 'person') fail(422, 'Requests go to people, not businesses')
    if (!Number.isInteger(amount) || amount <= 0) fail(422, 'Enter an amount above $0.00')
    const txn: Txn = {
      id: uid('t'),
      createdAt: new Date().toISOString(),
      amount,
      counterparty: contact.name,
      contactId,
      category: 'Income',
      kind: 'request',
      status: 'pending',
      note: note?.trim() || undefined,
      resolveAt: new Date(Date.now() + 4000 + Math.random() * 4000).toISOString(),
    }
    db.transactions.unshift(txn)
    scheduleRequest(txn)
    commit(['Transactions'])
    return txn
  },

  topUp: ({ amount }: { amount: Cents }) => {
    if (amount <= 0 || amount > 100_000) fail(422, 'Top-ups are between $0.01 and $1,000')
    const txn: Txn = {
      id: uid('t'),
      createdAt: new Date().toISOString(),
      amount,
      counterparty: 'Demo top-up',
      category: 'Income',
      kind: 'top_up',
      status: 'completed',
      note: 'Pretend money added',
    }
    db.transactions.unshift(txn)
    db.wallet.balance += amount
    commit(['Wallet', 'Transactions'])
    return { txn, balance: db.wallet.balance }
  },

  getMerchant: () => {
    const m = db.merchant
    const since = Date.now() - 7 * 86_400_000
    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)
    let today = 0
    let todayCount = 0
    let weekCount = 0
    let weekRefunds = 0
    for (const p of m.payments) {
      const t = new Date(p.createdAt).getTime()
      if (t < since) break
      weekCount++
      if (p.status === 'refunded') weekRefunds += p.amount
      if (t >= startOfDay.getTime() && p.status === 'succeeded') {
        today += p.amount
        todayCount++
      }
    }
    return { id: m.id, name: m.name, available: m.available, pending: m.pending, today, todayCount, weekCount, weekRefunds }
  },

  getPayments: () => db.merchant.payments.slice(0, 60),

  getRevenue: ({ days }: { days: number }) => {
    const buckets: { date: string; label: string; gross: number; refunds: number }[] = []
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - (days - 1))
    const index = new Map<string, number>()
    for (let i = 0; i < days; i++) {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      const key = d.toDateString()
      index.set(key, i)
      buckets.push({
        date: d.toISOString(),
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        gross: 0,
        refunds: 0,
      })
    }
    for (const p of db.merchant.payments) {
      const i = index.get(new Date(p.createdAt).toDateString())
      if (i === undefined) continue
      buckets[i].gross += p.amount
      if (p.status === 'refunded') buckets[i].refunds += p.amount
    }
    return buckets
  },

  getPayouts: () => db.merchant.payouts,
  getFeed: () => db.merchant.feed,

  refundPayment: ({ paymentId }: { paymentId: string }) => {
    const p = db.merchant.payments.find((x) => x.id === paymentId)
    if (!p) fail(404, 'Payment not found')
    if (p.status === 'refunded') fail(409, 'Already refunded')
    if (p.amount > db.merchant.available) fail(422, 'Available balance is too low to refund this')
    p.status = 'refunded'
    p.refundedAt = new Date().toISOString()
    db.merchant.available -= p.amount
    syncScheduledPayout()
    const tags: Tag[] = ['Merchant', 'Payments', 'Payouts', 'Feed']
    let notice: ServerNotice | undefined
    if (p.walletTxnId) {
      const original = db.transactions.find((t) => t.id === p.walletTxnId)
      if (original) original.status = 'refunded'
      db.transactions.unshift({
        id: uid('t'),
        createdAt: new Date().toISOString(),
        amount: p.amount,
        counterparty: db.merchant.name,
        contactId: MERCHANT_ID,
        category: 'Income',
        kind: 'refund',
        status: 'completed',
        note: 'Refund',
      })
      db.wallet.balance += p.amount
      tags.push('Wallet', 'Transactions')
      notice = { tone: 'info', text: `${db.merchant.name} refunded ${formatMoney(p.amount)} to your wallet` }
    }
    pushFeed({ type: 'refund', amount: -p.amount, title: `Refunded ${p.customer}`, detail: p.method, fromWallet: Boolean(p.walletTxnId) })
    commit(tags, notice)
    return p
  },

  createPayout: () => {
    const m = db.merchant
    if (m.available <= 0) fail(422, 'Nothing available to pay out yet')
    const amount = m.available
    const now = Date.now()
    const index = m.payouts.findIndex((p) => p.status === 'scheduled')
    m.payouts.splice(index + 1, 0, {
      id: uid('po'),
      createdAt: new Date(now).toISOString(),
      arrivalDate: new Date(now + 30 * 60_000).toISOString(),
      amount,
      status: 'in_transit',
      destination: 'Demo Bank •••• 4821 (instant)',
    })
    m.available = 0
    m.pending += amount
    syncScheduledPayout()
    pushFeed({ type: 'payout', amount: -amount, title: 'Instant payout started', detail: 'To Demo Bank •••• 4821', fromWallet: false })
    commit(['Merchant', 'Payouts', 'Feed'])
    return m.payouts[index + 1]
  },
}

export type Routes = typeof routes
export type RouteName = keyof Routes

/* -------------------------------------------------------------- simulation */

const CUSTOMERS = ['Maya', 'Leo', 'Priya', 'Sam', 'Noor', 'Diego', 'Hana', 'Theo', 'Ines', 'Kofi', 'Ruby', 'Felix', 'Zara', 'Omar']
const simRng = createRng(Date.now() & 0xffff)

/** Walk-in customers paying the café every so often, so the feed feels live. */
export function startCustomerSimulation(isEnabled: () => boolean) {
  let handle: ReturnType<typeof setTimeout>
  const tick = () => {
    handle = setTimeout(() => {
      if (isEnabled() && document.visibilityState === 'visible') {
        const name = `${simRng.pick(CUSTOMERS)} ${String.fromCharCode(65 + simRng.int(0, 25))}.`
        addMerchantPayment(simRng.int(7, 40) * 50, name, simRng.pick(['Card tap', 'Pocket QR', 'Card tap'] as const))
        commit(['Merchant', 'Payments', 'Payouts', 'Feed'])
      }
      tick()
    }, 9000 + simRng.next() * 9000)
  }
  tick()
  return () => clearTimeout(handle)
}

/* ------------------------------------------------------------ housekeeping */

export function resetDb() {
  timers.forEach(clearTimeout)
  timers.clear()
  db = createSeedDb()
  commit(ALL_TAGS)
}

/** Another tab changed the demo: adopt its state and refresh everything. */
export function adoptExternalChange(raw: string | null) {
  if (!raw) return
  try {
    const parsed = JSON.parse(raw) as Db
    if (parsed?.version !== DB_VERSION) return
    db = parsed
    scheduleAllRequests()
    listeners.forEach((fn) => fn(ALL_TAGS))
  } catch {
    // Ignore malformed writes.
  }
}

scheduleAllRequests()
