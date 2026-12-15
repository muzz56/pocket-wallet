import { DECIMALS, fakeHash, floorTo, formatAsset, validateAddress } from '@/lib/crypto'
import { uid } from '@/lib/rng'
import { COIN, currentPrice } from './market'
import { commit, fail, getDb, onHydrate, type Tag } from './server'
import type { AssetSymbol, CryptoTx, FeeTier, Quote, Txn } from './types'

/**
 * Simulated custodial crypto ledger: quotes that expire, trades and transfers
 * that sit "pending" while fake blocks confirm them, and occasional failures
 * when the Flaky network toggle is on. No chain, wallet or price API is used.
 */

export interface ServerCtx {
  flaky: boolean
}

const QUOTE_TTL_MS = 15_000
const TRADE_FEE = 0.0075
const SWAP_FEE = 0.005
const SPREAD = 0.002
const FEE_USD: Record<FeeTier, number> = { slow: 0.04, normal: 0.15, fast: 0.45 }
const BLOCK_MS: Record<FeeTier, number> = { slow: 2600, normal: 1300, fast: 650 }

const quotes = new Map<string, Quote>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const db = getDb

type Asset = AssetSymbol | 'USD'

function round(amount: number, asset: Asset) {
  const f = 10 ** DECIMALS[asset]
  return Math.round(amount * f) / f
}

function balanceOf(asset: Asset) {
  return asset === 'USD' ? db().wallet.balance / 100 : db().crypto.holdings[asset]
}

function adjust(asset: Asset, delta: number) {
  if (asset === 'USD') db().wallet.balance = Math.round(db().wallet.balance + delta * 100)
  else db().crypto.holdings[asset] = round(db().crypto.holdings[asset] + delta, asset)
}

function cashTxn(amountUsd: number, counterparty: string, note: string): Txn {
  const t: Txn = {
    id: uid('t'),
    createdAt: new Date().toISOString(),
    amount: Math.round(amountUsd * 100),
    counterparty,
    category: 'Crypto',
    kind: 'crypto',
    status: 'completed',
    note,
  }
  db().transactions.unshift(t)
  return t
}

export function networkFee(asset: AssetSymbol, tier: FeeTier) {
  const raw = FEE_USD[tier] / currentPrice(asset)
  return Math.max(10 ** -DECIMALS[asset], round(raw, asset))
}

/* --------------------------------------------------------- confirmations */

function settle(tx: CryptoTx) {
  tx.status = 'confirmed'
  const tags: Tag[] = ['CryptoTxs', 'Holdings']
  if (tx.toAsset && tx.toAmount && tx.type !== 'send') {
    adjust(tx.toAsset, tx.toAmount)
    if (tx.toAsset === 'USD') {
      cashTxn(tx.toAmount, `Sold ${COIN[tx.fromAsset as AssetSymbol].ticker}`, 'Crypto sale')
      tags.push('Wallet', 'Transactions')
    }
  }
  const what =
    tx.type === 'send'
      ? `Sent ${formatAsset(tx.fromAmount, tx.fromAsset)}`
      : tx.type === 'receive'
        ? `Received ${formatAsset(tx.toAmount ?? 0, tx.toAsset ?? 'USD')}`
        : tx.type === 'buy'
          ? `Bought ${formatAsset(tx.toAmount ?? 0, tx.toAsset ?? 'USD')}`
          : tx.type === 'sell'
            ? `Sold ${formatAsset(tx.fromAmount, tx.fromAsset)}`
            : `Swapped to ${formatAsset(tx.toAmount ?? 0, tx.toAsset ?? 'USD')}`
  commit(tags, { tone: 'success', text: `${what}: confirmed` })
}

function failTx(tx: CryptoTx, reason: string) {
  tx.status = 'failed'
  tx.failureReason = reason
  if (tx.type !== 'receive') {
    adjust(tx.fromAsset, tx.fromAmount)
    if (tx.feeAsset === tx.fromAsset && tx.type === 'send') adjust(tx.feeAsset, tx.fee)
  }
  const tags: Tag[] = ['CryptoTxs', 'Holdings']
  if (tx.fromAsset === 'USD') {
    cashTxn(tx.fromAmount, `Refund · ${COIN[tx.toAsset as AssetSymbol]?.ticker ?? 'crypto'} buy`, 'Failed trade, money returned')
    tags.push('Wallet', 'Transactions')
  }
  commit(tags, { tone: 'error', text: `Transaction failed: ${reason}` })
}

/** Fail on purpose at this confirmation count (only when the network is "flaky"). */
const failAt = new Map<string, number>()

function schedule(tx: CryptoTx) {
  if (tx.status !== 'pending' || timers.has(tx.id)) return
  timers.set(
    tx.id,
    setTimeout(() => {
      timers.delete(tx.id)
      const live = db().crypto.txs.find((t) => t.id === tx.id)
      if (!live || live.status !== 'pending') return
      if (failAt.get(live.id) === live.confirmations) {
        failAt.delete(live.id)
        failTx(live, 'The simulated network dropped it. Funds returned.')
        return
      }
      live.confirmations += 1
      if (live.confirmations >= live.required) settle(live)
      else {
        commit(['CryptoTxs'])
        schedule(live)
      }
    }, tx.blockMs),
  )
}

function resumeAll() {
  timers.forEach(clearTimeout)
  timers.clear()
  db().crypto.txs.forEach(schedule)
}
onHydrate(resumeAll)

function createTx(partial: Omit<CryptoTx, 'id' | 'hash' | 'createdAt' | 'status' | 'confirmations'>, ctx: ServerCtx) {
  const tx: CryptoTx = { id: uid('ct'), hash: fakeHash(), createdAt: new Date().toISOString(), status: 'pending', confirmations: 0, ...partial }
  db().crypto.txs.unshift(tx)
  if (ctx.flaky && Math.random() < 0.3) failAt.set(tx.id, Math.floor(Math.random() * tx.required))
  schedule(tx)
  return tx
}

/* ------------------------------------------------------------------ routes */

export interface QuoteArgs {
  side: Quote['side']
  fromAsset: Asset
  toAsset: Asset
  fromAmount: number
  slippageBps: number
}

export interface SendCryptoArgs {
  asset: AssetSymbol
  to: string
  amount: number
  feeTier: FeeTier
  label?: string
}

export const cryptoRoutes = {
  getHoldings: () => ({ holdings: db().crypto.holdings, address: db().crypto.address }),
  getCryptoTxs: () => db().crypto.txs.slice(0, 120),
  getAddressBook: () => db().crypto.addressBook,

  requestQuote: ({ side, fromAsset, toAsset, fromAmount, slippageBps }: QuoteArgs) => {
    if (!(fromAmount > 0)) fail(422, 'Enter an amount above zero')
    if (fromAsset === toAsset) fail(422, 'Pick two different assets')
    if (side === 'buy' && fromAsset !== 'USD') fail(422, 'Buys are paid in USD')
    if (side === 'sell' && toAsset !== 'USD') fail(422, 'Sales pay out in USD')
    if (fromAmount > balanceOf(fromAsset) + 1e-9) fail(422, `Not enough ${fromAsset === 'USD' ? 'cash' : COIN[fromAsset].ticker} for that`)
    const fromPrice = currentPrice(fromAsset)
    const toPrice = currentPrice(toAsset)
    const rate = (fromPrice / toPrice) * (1 - SPREAD)
    const usdValue = fromAmount * fromPrice
    const feeRate = side === 'swap' ? SWAP_FEE : TRADE_FEE
    const gross = fromAmount * rate
    const fee = round(gross * feeRate, toAsset)
    const expectedTo = floorTo(gross - fee, toAsset)
    const minTo = floorTo(expectedTo * (1 - slippageBps / 10_000), toAsset)
    const now = Date.now()
    const quote: Quote = {
      id: uid('q'),
      side,
      fromAsset,
      toAsset,
      fromAmount,
      rate,
      fee,
      feeAsset: toAsset,
      slippageBps,
      expectedTo,
      minTo,
      usdValue,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + QUOTE_TTL_MS).toISOString(),
    }
    quotes.set(quote.id, quote)
    return quote
  },

  executeQuote: ({ quoteId }: { quoteId: string }, ctx: ServerCtx) => {
    const q = quotes.get(quoteId)
    if (!q) fail(404, 'That quote is gone. Get a new one.')
    if (Date.now() > new Date(q.expiresAt).getTime()) fail(410, 'Quote expired. Refresh to get a new price.')
    if (q.fromAmount > balanceOf(q.fromAsset) + 1e-9) fail(422, 'Your balance changed. Get a new quote.')
    // Fill at the live price; refuse if it slipped past the tolerance.
    const liveRate = (currentPrice(q.fromAsset) / currentPrice(q.toAsset)) * (1 - SPREAD)
    const feeRate = q.side === 'swap' ? SWAP_FEE : TRADE_FEE
    const gross = q.fromAmount * liveRate
    const fee = round(gross * feeRate, q.toAsset)
    const filled = floorTo(gross - fee, q.toAsset)
    if (filled < q.minTo) fail(409, 'Price moved past your slippage tolerance. Get a new quote.')
    quotes.delete(quoteId)
    adjust(q.fromAsset, -q.fromAmount)
    const tags: Tag[] = ['CryptoTxs', 'Holdings']
    if (q.fromAsset === 'USD') {
      cashTxn(-q.fromAmount, `Bought ${COIN[q.toAsset as AssetSymbol].ticker}`, 'Crypto purchase')
      tags.push('Wallet', 'Transactions')
    }
    const tx = createTx(
      {
        type: q.side,
        fromAsset: q.fromAsset,
        fromAmount: q.fromAmount,
        toAsset: q.toAsset,
        toAmount: filled,
        usdValue: q.usdValue,
        fee,
        feeAsset: q.toAsset,
        required: 3,
        blockMs: 1100,
      },
      ctx,
    )
    commit(tags)
    return tx
  },

  sendCrypto: ({ asset, to, amount, feeTier, label }: SendCryptoArgs, ctx: ServerCtx) => {
    const check = validateAddress(to)
    if (!check.ok) fail(422, check.reason)
    const address = to.trim().toLowerCase()
    if (address === db().crypto.address) fail(422, 'That’s your own address')
    if (!(amount > 0)) fail(422, 'Enter an amount above zero')
    const fee = networkFee(asset, feeTier)
    if (amount + fee > db().crypto.holdings[asset] + 1e-9) fail(422, `Not enough ${COIN[asset].ticker} to cover the amount and network fee`)
    adjust(asset, -(amount + fee))
    const book = db().crypto.addressBook.find((a) => a.address === address)
    const tx = createTx(
      {
        type: 'send',
        fromAsset: asset,
        fromAmount: amount,
        usdValue: amount * currentPrice(asset),
        fee,
        feeAsset: asset,
        feeTier,
        address,
        label: label ?? book?.label,
        required: 6,
        blockMs: BLOCK_MS[feeTier],
      },
      ctx,
    )
    commit(['CryptoTxs', 'Holdings'])
    return tx
  },

  /** "Someone" sends you coins, so Receive has something to show. */
  simulateDeposit: ({ asset }: { asset: AssetSymbol }, ctx: ServerCtx) => {
    const usd = 20 + Math.random() * 80
    const amount = floorTo(usd / currentPrice(asset), asset)
    const book = db().crypto.addressBook
    const from = book[Math.floor(Math.random() * (book.length - 1))]
    const tx = createTx(
      {
        type: 'receive',
        fromAsset: asset,
        fromAmount: 0,
        toAsset: asset,
        toAmount: amount,
        usdValue: amount * currentPrice(asset),
        fee: 0,
        feeAsset: asset,
        address: from.address,
        label: from.label,
        required: 6,
        blockMs: 1000,
      },
      { flaky: ctx.flaky && false },
    )
    commit(['CryptoTxs'], { tone: 'info', text: `Incoming ${formatAsset(amount, asset)} from ${from.label}` })
    return tx
  },
}

export function clearCryptoTimers() {
  timers.forEach(clearTimeout)
  timers.clear()
  quotes.clear()
  failAt.clear()
}
