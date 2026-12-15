/** All money is stored as integer cents to avoid floating point drift. */
export type Cents = number

export type Category =
  | 'Food & Drink'
  | 'Groceries'
  | 'Transport'
  | 'Shopping'
  | 'Bills'
  | 'Entertainment'
  | 'Transfers'
  | 'Income'

export const SPEND_CATEGORIES: Category[] = [
  'Food & Drink',
  'Groceries',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Transfers',
]

export interface Contact {
  id: string
  name: string
  handle: string
  kind: 'person' | 'business'
  /** Index into the avatar palette. */
  hue: number
}

export type TxnKind = 'p2p_out' | 'p2p_in' | 'request' | 'card' | 'qr' | 'refund' | 'income' | 'top_up'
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
  /** For pending requests: when the simulated contact pays. */
  resolveAt?: string
}

export interface Wallet {
  owner: { name: string; handle: string }
  balance: Cents
  card: { last4: string; number: string; expiry: string; holder: string }
}

export type PaymentMethod = 'Pocket QR' | 'Pocket transfer' | 'Card tap'

export interface MerchantPayment {
  id: string
  createdAt: string
  amount: Cents
  customer: string
  method: PaymentMethod
  status: 'succeeded' | 'refunded'
  /** Set when the payment came from the demo wallet, so refunds can flow back. */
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
}

export interface ApiError {
  status: number
  message: string
}
