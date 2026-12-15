import { Card, Skeleton, Spinner } from '../../components/bits'
import { formatMoney } from '../../lib/money'
import type { Payout } from '../../mock/types'
import { useCreatePayoutMutation, useGetMerchantQuery, useGetPayoutsQuery } from '../../services/api'

const STATUS: Record<Payout['status'], { label: string; cls: string }> = {
  paid: { label: 'Paid', cls: 'bg-emerald-500/15 text-emerald-200' },
  in_transit: { label: 'In transit', cls: 'bg-sky-500/15 text-sky-200' },
  scheduled: { label: 'Scheduled', cls: 'bg-white/10 text-slate-200' },
}

const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

export function PayoutsTable() {
  const { data, isLoading } = useGetPayoutsQuery()
  const { data: merchant } = useGetMerchantQuery()
  const [payout, { isLoading: paying }] = useCreatePayoutMutation()
  const canPay = (merchant?.available ?? 0) > 0

  return (
    <Card
      id="payouts-title"
      title="Payouts"
      action={
        <button
          type="button"
          onClick={() => payout()}
          disabled={!canPay || paying}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-ink-600 disabled:text-subtle"
        >
          {paying && <Spinner className="h-3.5 w-3.5" />}
          Instant payout{merchant && canPay ? ` · ${formatMoney(merchant.available)}` : ''}
        </button>
      }
    >
      {isLoading ? (
        <Skeleton className="h-48" />
      ) : (
        <div className="relative -mx-4 overflow-x-auto sm:-mx-5">
          <table className="w-full text-sm">
            <caption className="sr-only">Payouts to the demo bank account</caption>
            <thead>
              <tr className="text-left text-xs text-muted">
                <th scope="col" className="py-2 pl-4 font-medium sm:pl-5">
                  Status
                </th>
                <th scope="col" className="py-2 font-medium">
                  Arrives
                </th>
                <th scope="col" className="hidden py-2 font-medium sm:table-cell">
                  Destination
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium sm:pr-5">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {data?.slice(0, 7).map((p) => (
                <tr key={p.id} className="border-t border-white/5">
                  <td className="py-2.5 pl-4 sm:pl-5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[p.status].cls}`}>{STATUS[p.status].label}</span>
                  </td>
                  <td className="tabular py-2.5 text-slate-200">{day(p.arrivalDate)}</td>
                  <td className="hidden py-2.5 text-muted sm:table-cell">{p.destination}</td>
                  <td className="tabular py-2.5 pr-4 text-right font-semibold sm:pr-5">{formatMoney(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
