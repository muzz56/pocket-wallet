import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Card, Skeleton, timeAgo } from '../../components/bits'
import { formatSigned } from '../../lib/money'
import type { FeedEvent } from '../../mock/types'
import { useGetFeedQuery } from '../../services/api'

function useTick(ms: number) {
  const [, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), ms)
    return () => clearInterval(t)
  }, [ms])
}

const ICONS = { payment: 'request', refund: 'refund', payout: 'bank' } as const

function FeedRow({ e }: { e: FeedEvent }) {
  const fresh = Date.now() - new Date(e.at).getTime() < 6000
  return (
    <li className={`flex items-center gap-3 rounded-xl px-2 py-2 ${fresh ? 'anim-slide anim-flash' : ''} ${e.fromWallet ? 'bg-indigo-500/[0.08] ring-1 ring-indigo-400/25' : ''}`}>
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${
          e.type === 'payment' ? 'bg-emerald-500/15 text-emerald-300' : e.type === 'refund' ? 'bg-rose-500/15 text-rose-300' : 'bg-sky-500/15 text-sky-300'
        }`}
        aria-hidden="true"
      >
        <Icon name={ICONS[e.type]} className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {e.title}
          {e.fromWallet && <span className="ml-1.5 rounded bg-indigo-500/30 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-indigo-100 uppercase">Wallet</span>}
        </p>
        <p className="truncate text-xs text-muted">
          {e.detail} · <time dateTime={e.at}>{timeAgo(e.at)}</time>
        </p>
      </div>
      <p className={`tabular text-sm font-semibold whitespace-nowrap ${e.amount > 0 ? 'text-emerald-300' : 'text-slate-300'}`}>{formatSigned(e.amount)}</p>
    </li>
  )
}

export function LiveFeed({ live }: { live: boolean }) {
  const { data, isLoading } = useGetFeedQuery()
  useTick(20_000)

  return (
    <Card
      id="feed-title"
      title={
        <span className="inline-flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${live ? 'live-dot bg-emerald-400' : 'bg-subtle'}`} aria-hidden="true" />
          Live activity
        </span>
      }
      action={<span className="text-xs text-muted">{live ? 'Customers walking in' : 'Paused'}</span>}
      className="flex flex-col"
    >
      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : (
        <ul role="log" aria-live="polite" aria-relevant="additions" aria-label="Live payments, refunds and payouts" className="thin-scroll -mx-2 max-h-[22rem] space-y-1 overflow-y-auto">
          {data?.slice(0, 20).map((e) => (
            <FeedRow key={e.id} e={e} />
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-subtle">Pay Marigold from the wallet (Send or Scan &amp; pay) and it appears here, tagged “Wallet”.</p>
    </Card>
  )
}
