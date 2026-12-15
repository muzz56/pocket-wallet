import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Icon } from '../../components/Icon'
import { Avatar, Skeleton } from '../../components/bits'
import { formatSigned } from '../../lib/money'
import { SPEND_CATEGORIES, type Txn } from '../../mock/types'
import { useGetTransactionsQuery } from '../../services/api'
import { clearFilters, selectVisibleGroups, setCategory, setQuery } from './filtersSlice'
import { CATEGORY_COLORS } from './SpendingChart'

const CHIPS = ['All', ...SPEND_CATEGORIES, 'Income'] as const

function statusLabel(t: Txn) {
  if (t.status === 'pending') return t.kind === 'request' ? 'Requested · waiting' : 'Sending…'
  if (t.status === 'refunded') return 'Refunded'
  if (t.status === 'failed') return 'Failed'
  return null
}

function TxnRow({ t }: { t: Txn }) {
  const status = statusLabel(t)
  const time = new Date(t.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const isNew = Date.now() - new Date(t.createdAt).getTime() < 8000
  return (
    <li className={`flex items-center gap-3 rounded-xl px-2 py-2 ${isNew ? 'anim-flash' : ''}`}>
      <span className="relative">
        <Avatar name={t.counterparty} size="sm" />
        <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-ink-850" style={{ background: CATEGORY_COLORS[t.category] }} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{t.counterparty}</p>
        <p className="truncate text-xs text-muted">
          {status ? <span className={t.status === 'pending' ? 'text-amber-200' : 'text-sky-200'}>{status}</span> : t.category}
          {' · '}
          {t.note ? `${t.note} · ` : ''}
          {time}
        </p>
      </div>
      <p
        className={`tabular text-sm font-semibold whitespace-nowrap ${
          t.status === 'refunded' ? 'text-subtle line-through' : t.amount > 0 ? (t.status === 'pending' ? 'text-amber-200' : 'text-emerald-300') : 'text-slate-100'
        } ${t.status === 'pending' && t.kind !== 'request' ? 'opacity-70' : ''}`}
      >
        <span className="sr-only">{t.status === 'pending' && t.kind === 'request' ? 'Requested ' : t.amount > 0 ? 'Received ' : 'Spent '}</span>
        {formatSigned(t.amount)}
      </p>
    </li>
  )
}

export function TransactionList() {
  const { data: txns, isLoading, isError } = useGetTransactionsQuery()
  const filters = useAppSelector((s) => s.filters)
  const dispatch = useAppDispatch()
  const { groups, count } = selectVisibleGroups(txns, filters)

  return (
    <section aria-labelledby="txn-title" className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 id="txn-title" className="text-sm font-semibold">
          Transactions
        </h2>
        <span className="text-xs text-muted" aria-live="polite">
          {txns ? `${count} shown` : ''}
        </span>
      </div>
      <label className="relative block">
        <span className="sr-only">Search transactions</span>
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input
          type="search"
          value={filters.query}
          onChange={(e) => dispatch(setQuery(e.target.value))}
          placeholder="Search people, shops, notes"
          className="w-full rounded-xl border border-white/10 bg-ink-800 py-2.5 pr-3 pl-9 text-sm placeholder:text-subtle focus:border-indigo-400 focus:outline-none"
        />
      </label>
      <div role="group" aria-label="Category filter" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        {CHIPS.map((c) => {
          const pressed = filters.category === c
          return (
            <button
              key={c}
              type="button"
              aria-pressed={pressed}
              onClick={() => dispatch(setCategory(c))}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                pressed ? 'border-indigo-400 bg-indigo-500/25 text-white' : 'border-white/10 text-muted hover:text-white'
              }`}
            >
              {c !== 'All' && <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLORS[c] }} aria-hidden="true" />}
              {c}
            </button>
          )
        })}
      </div>

      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      )}
      {isError && <p className="text-sm text-rose-300">Couldn’t load transactions.</p>}
      {txns && count === 0 && (
        <div className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-muted">
          Nothing matches.{' '}
          <button type="button" className="text-indigo-200 underline underline-offset-2" onClick={() => dispatch(clearFilters())}>
            Clear filters
          </button>
        </div>
      )}
      {groups.map((g) => (
        <div key={g.key}>
          <h3 className="sticky top-0 z-10 -mx-1 bg-ink-850/95 px-1 py-1 text-[11px] font-semibold tracking-wide text-subtle uppercase backdrop-blur">{g.label}</h3>
          <ul className="-mx-2">
            {g.items.map((t) => (
              <TxnRow key={t.id} t={t} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
