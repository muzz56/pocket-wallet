import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { Card, Skeleton } from '../../components/bits'
import { formatMoney } from '../../lib/money'
import type { MerchantPayment } from '../../mock/types'
import { useGetPaymentsQuery, useRefundPaymentMutation } from '../../services/api'

function RefundCell({ p }: { p: MerchantPayment }) {
  const [confirming, setConfirming] = useState(false)
  const [refund] = useRefundPaymentMutation()

  if (p.status === 'refunded') return <span className="text-xs text-subtle">Refunded</span>
  if (confirming)
    return (
      <span className="inline-flex items-center gap-1">
        <button
          type="button"
          autoFocus
          onClick={() => {
            setConfirming(false)
            refund({ paymentId: p.id, amount: p.amount })
          }}
          className="rounded-md bg-rose-500/90 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-500"
          aria-label={`Confirm refund of ${formatMoney(p.amount)} to ${p.customer}`}
        >
          Confirm
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="rounded-md px-2 py-1 text-xs text-muted hover:text-white">
          Cancel
        </button>
      </span>
    )
  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-xs text-slate-200 hover:border-rose-400/50 hover:text-rose-200"
      aria-label={`Refund ${formatMoney(p.amount)} to ${p.customer}`}
    >
      <Icon name="refund" className="h-3.5 w-3.5" /> Refund
    </button>
  )
}

export function PaymentsTable() {
  const { data, isLoading } = useGetPaymentsQuery()
  const [limit, setLimit] = useState(8)
  const [walletOnly, setWalletOnly] = useState(false)
  const rows = (data ?? []).filter((p) => !walletOnly || p.walletTxnId)

  return (
    <Card
      id="payments-title"
      title="Payments"
      action={
        <button
          type="button"
          aria-pressed={walletOnly}
          onClick={() => setWalletOnly((v) => !v)}
          className={`rounded-full border px-2.5 py-1 text-xs font-medium ${walletOnly ? 'border-indigo-400 bg-indigo-500/25 text-white' : 'border-white/10 text-muted hover:text-white'}`}
        >
          From the wallet only
        </button>
      }
    >
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-muted">No wallet payments yet. Use Send or Scan &amp; pay in the wallet to pay Marigold Coffee Co.</p>
      ) : (
        <div className="relative -mx-4 overflow-x-auto sm:-mx-5">
          <table className="w-full text-sm">
            <caption className="sr-only">Recent payments to Marigold Coffee Co.</caption>
            <thead>
              <tr className="text-left text-xs text-muted">
                <th scope="col" className="py-2 pl-4 font-medium sm:pl-5">
                  Customer
                </th>
                <th scope="col" className="hidden py-2 font-medium sm:table-cell">
                  Method
                </th>
                <th scope="col" className="hidden py-2 font-medium md:table-cell">
                  Time
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Amount
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium sm:pr-5">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, limit).map((p) => (
                <tr key={p.id} className={`border-t border-white/5 ${p.walletTxnId ? 'bg-indigo-500/[0.06]' : ''}`}>
                  <td className="py-2.5 pl-4 sm:pl-5">
                    <span className="font-medium">{p.customer}</span>
                    {p.walletTxnId && <span className="ml-1.5 rounded bg-indigo-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-100 uppercase">Wallet</span>}
                    <span className="block text-xs text-muted sm:hidden">{p.method}</span>
                  </td>
                  <td className="hidden py-2.5 text-muted sm:table-cell">{p.method}</td>
                  <td className="tabular hidden py-2.5 text-muted md:table-cell">
                    {new Date(p.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </td>
                  <td className={`tabular py-2.5 text-right font-semibold ${p.status === 'refunded' ? 'text-subtle line-through' : ''}`}>{formatMoney(p.amount)}</td>
                  <td className="py-2.5 pr-4 text-right whitespace-nowrap sm:pr-5">
                    <RefundCell p={p} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + 10)} className="mt-3 w-full rounded-xl border border-white/10 py-2 text-xs font-medium text-indigo-200 hover:bg-white/5">
          Show more ({rows.length - limit} older)
        </button>
      )}
    </Card>
  )
}
