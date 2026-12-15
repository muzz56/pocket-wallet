import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react'
import { routes, type RouteName, type SendMoneyArgs, type RequestMoneyArgs } from '../mock/db'
import type { ApiError, Contact, FeedEvent, MerchantPayment, Payout, Txn, Wallet } from '../mock/types'
import { uid } from '../lib/rng'

/* ------------------------------------------------------------ base query */

interface MockRequest {
  route: RouteName
  body?: unknown
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * A baseQuery that never leaves the browser. It adds realistic latency,
 * optionally fails on purpose ("Flaky network" toggle) so optimistic updates
 * visibly roll back, and returns deep copies so the frozen RTK cache never
 * shares objects with the mock server.
 */
export const mockBaseQuery: BaseQueryFn<MockRequest, unknown, ApiError> = async ({ route, body }, api) => {
  const isWrite = !route.startsWith('get')
  await wait(isWrite ? 450 + Math.random() * 500 : 180 + Math.random() * 250)
  const state = api.getState() as { ui: { flakyNetwork: boolean } }
  if (isWrite && state.ui.flakyNetwork && Math.random() < 0.5) {
    return { error: { status: 503, message: 'Network hiccup (simulated). Nothing was charged.' } }
  }
  try {
    const handler = routes[route] as (arg: unknown) => unknown
    return { data: structuredClone(handler(body)) }
  } catch (e) {
    const err = e as Partial<ApiError>
    return { error: { status: err.status ?? 500, message: err.message ?? 'Something went wrong' } }
  }
}

/* ------------------------------------------------------------------- api */

export type MerchantOverview = ReturnType<typeof routes.getMerchant>
export type RevenuePoint = ReturnType<typeof routes.getRevenue>[number]

export const api = createApi({
  reducerPath: 'api',
  baseQuery: mockBaseQuery,
  tagTypes: ['Wallet', 'Transactions', 'Contacts', 'Merchant', 'Payments', 'Payouts', 'Feed'],
  endpoints: (build) => ({
    /* wallet */
    getWallet: build.query<Wallet, void>({
      query: () => ({ route: 'getWallet' }),
      providesTags: ['Wallet'],
    }),
    getContacts: build.query<Contact[], void>({
      query: () => ({ route: 'getContacts' }),
      providesTags: ['Contacts'],
    }),
    getTransactions: build.query<Txn[], void>({
      query: () => ({ route: 'getTransactions' }),
      providesTags: ['Transactions'],
    }),

    /**
     * Optimistic send: the balance drops and a pending row appears instantly.
     * On success the temp row is swapped for the server row; on failure both
     * patches are undone.
     */
    sendMoney: build.mutation<{ txn: Txn; balance: number }, SendMoneyArgs & { counterparty: string }>({
      query: ({ counterparty: _counterparty, ...body }) => ({ route: 'sendMoney', body }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const tempId = uid('tmp')
        const walletPatch = dispatch(
          api.util.updateQueryData('getWallet', undefined, (draft) => {
            draft.balance -= arg.amount
          }),
        )
        const txnPatch = dispatch(
          api.util.updateQueryData('getTransactions', undefined, (draft) => {
            draft.unshift({
              id: tempId,
              createdAt: new Date().toISOString(),
              amount: -arg.amount,
              counterparty: arg.counterparty,
              contactId: arg.contactId,
              category: 'Transfers',
              kind: arg.channel === 'qr' ? 'qr' : 'p2p_out',
              status: 'pending',
              note: arg.note,
            })
          }),
        )
        try {
          const { data } = await queryFulfilled
          dispatch(
            api.util.updateQueryData('getTransactions', undefined, (draft) => {
              const i = draft.findIndex((t) => t.id === tempId)
              if (i >= 0) draft[i] = data.txn
            }),
          )
          dispatch(
            api.util.updateQueryData('getWallet', undefined, (draft) => {
              draft.balance = data.balance
            }),
          )
        } catch {
          walletPatch.undo()
          txnPatch.undo()
        }
      },
    }),

    requestMoney: build.mutation<Txn, RequestMoneyArgs>({
      query: (body) => ({ route: 'requestMoney', body }),
      invalidatesTags: (_r, error) => (error ? [] : ['Transactions']),
    }),

    topUp: build.mutation<{ txn: Txn; balance: number }, { amount: number }>({
      query: (body) => ({ route: 'topUp', body }),
      invalidatesTags: (_r, error) => (error ? [] : ['Wallet', 'Transactions']),
    }),

    /* business */
    getMerchant: build.query<MerchantOverview, void>({
      query: () => ({ route: 'getMerchant' }),
      providesTags: ['Merchant'],
    }),
    getPayments: build.query<MerchantPayment[], void>({
      query: () => ({ route: 'getPayments' }),
      providesTags: ['Payments'],
    }),
    getRevenue: build.query<RevenuePoint[], { days: number }>({
      query: (body) => ({ route: 'getRevenue', body }),
      providesTags: ['Payments'],
    }),
    getPayouts: build.query<Payout[], void>({
      query: () => ({ route: 'getPayouts' }),
      providesTags: ['Payouts'],
    }),
    getFeed: build.query<FeedEvent[], void>({
      query: () => ({ route: 'getFeed' }),
      providesTags: ['Feed'],
    }),

    /** Optimistic refund: the row flips to "Refunded" and the balance drops at once. */
    refundPayment: build.mutation<MerchantPayment, { paymentId: string; amount: number }>({
      query: ({ paymentId }) => ({ route: 'refundPayment', body: { paymentId } }),
      async onQueryStarted({ paymentId, amount }, { dispatch, queryFulfilled }) {
        const rowPatch = dispatch(
          api.util.updateQueryData('getPayments', undefined, (draft) => {
            const p = draft.find((x) => x.id === paymentId)
            if (p) p.status = 'refunded'
          }),
        )
        const balancePatch = dispatch(
          api.util.updateQueryData('getMerchant', undefined, (draft) => {
            draft.available -= amount
          }),
        )
        try {
          await queryFulfilled
        } catch {
          rowPatch.undo()
          balancePatch.undo()
        }
      },
      // Server-side changes (wallet refund row, feed, payouts) arrive through
      // the mock server's change events, so nothing to invalidate here.
    }),

    createPayout: build.mutation<Payout, void>({
      query: () => ({ route: 'createPayout' }),
    }),
  }),
})

export const {
  useGetWalletQuery,
  useGetContactsQuery,
  useGetTransactionsQuery,
  useSendMoneyMutation,
  useRequestMoneyMutation,
  useTopUpMutation,
  useGetMerchantQuery,
  useGetPaymentsQuery,
  useGetRevenueQuery,
  useGetPayoutsQuery,
  useGetFeedQuery,
  useRefundPaymentMutation,
  useCreatePayoutMutation,
} = api
