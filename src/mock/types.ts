/** Fiat money is stored as integer cents to avoid floating point drift. */
export type Cents = number

/* ------------------------------------------------------------------ fiat */

export type Category =
  | 'Food & Drink'
  | 'Groceries'
  | 'Transport'
  | 'Shopping'
  | 'Bills'
  | 'Entertainment'
  | 'Transfers'
  | 'Crypto'
  | 'Income'

export interface Contact {
  id: string
  name: string
  handle: string
  kind: 'person' | 'business'
  hue: number
}

export type TxnKind = 'p2p_out' | 'p2p_in' | 'request' | 'card' | 'qr' | 'refund' | 'income' | 'top_up' | 'crypto'
export type TxnStatus = 'completed' | 'pending' | 'failed' | 'refunded'

export interface Txn {
  id: string
  createdAt: string
  /** Signed: negative leaves the wallet, positive arrives. */
  amount: Cents
  counterparty: string
  contactId?: string
  category: Category
  kind: TxnKind
  status: TxnStatus
  note?: string
  resolveAt?: string
}

export interface Wallet {
  owner: { name: string; handle: string }
  /** Cash balance in cents. Buying crypto spends it, selling adds to it. */
  balance: Cents
  card: { last4: string; number: string; expiry: string; holder: string }
}

/* ---------------------------------------------------------------- crypto */

export type AssetSymbol = 'NVA' | 'LMN' | 'ORB' | 'EMB' | 'PUSD'

export type Holdings = Record<AssetSymbol, number>

export type CryptoTxType = 'buy' | 'sell' | 'swap' | 'send' | 'receive'
export type CryptoTxStatus = 'pending' | 'confirmed' | 'failed'
export type FeeTier = 'slow' | 'normal' | 'fast'

export interface CryptoTx {
  id: string
  hash: string
  createdAt: string
  type: CryptoTxType
  status: CryptoTxStatus
  /** What left the wallet (USD for buys). */
  fromAsset: AssetSymbol | 'USD'
  fromAmount: number
  /** What arrives (USD for sells, nothing for sends). */
  toAsset?: AssetSymbol | 'USD'
  toAmount?: number
  usdValue: number
  fee: number
  feeAsset: AssetSymbol | 'USD'
  feeTier?: FeeTier
  address?: string
  label?: string
  confirmations: number
  required: number
  /** Milliseconds per simulated block. */
  blockMs: number
  failureReason?: string
}

export interface AddressBookEntry {
  label: string
  address: string
}

export interface Quote {
  id: string
  side: 'buy' | 'sell' | 'swap'
  fromAsset: AssetSymbol | 'USD'
  toAsset: AssetSymbol | 'USD'
  fromAmount: number
  /** Units of toAsset per one fromAsset. */
  rate: number
  fee: number
  feeAsset: AssetSymbol | 'USD'
  slippageBps: number
  expectedTo: number
  minTo: number
  usdValue: number
  createdAt: string
  expiresAt: string
}

/* -------------------------------------------------------------- merchant */

export type PaymentMethod = 'Pocket QR' | 'Pocket transfer' | 'Card tap'

export interface MerchantPayment {
  id: string
  createdAt: string
  amount: Cents
  customer: string
  method: PaymentMethod
  status: 'succeeded' | 'refunded'
  walletTxnId?: string
  refundedAt?: string
}

export interface Payout {
  id: string
  createdAt: string
  arrivalDate: string
  amount: Cents
  status: 'paid' | 'in_transit' | 'scheduled'
  destination: string
}

export type FeedEventType = 'payment' | 'refund' | 'payout'

export interface FeedEvent {
  id: string
  at: string
  type: FeedEventType
  amount: Cents
  title: string
  detail: string
  fromWallet: boolean
}

export interface Merchant {
  id: string
  name: string
  available: Cents
  pending: Cents
  payments: MerchantPayment[]
  payouts: Payout[]
  feed: FeedEvent[]
}

export interface Db {
  version: number
  seed: number
  seededAt: string
  wallet: Wallet
  contacts: Contact[]
  transactions: Txn[]
  merchant: Merchant
  crypto: {
    address: string
    holdings: Holdings
    txs: CryptoTx[]
    addressBook: AddressBookEntry[]
  }
}

export interface ApiError {
  status: number
  message: string
}
