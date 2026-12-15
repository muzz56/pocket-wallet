import { useMemo, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useAppDispatch, useAppSelector, usePrefersReducedMotion } from '../../app/hooks'
import { Skeleton } from '../../components/bits'
import { formatMoney } from '../../lib/money'
import { SPEND_CATEGORIES, type Category } from '../../mock/types'
import { useGetTransactionsQuery } from '../../services/api'
import { setCategory } from './filtersSlice'

/** Categorical slots in fixed order (validated for CVD on the dark card surface). */
export const CATEGORY_COLORS: Record<Category, string> = {
  'Food & Drink': '#338ced',
  Groceries: '#e76624',
  Transport: '#00a888',
  Shopping: '#d28e05',
  Bills: '#e24d8b',
  Entertainment: '#0aac23',
  Transfers: '#9887ef',
  Income: '#94a3b8',
}

const pct = (v: number, total: number) => {
  const p = (v / total) * 100
  return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`
}

export function SpendingChart() {
  const { data: txns, isLoading } = useGetTransactionsQuery()
  const active = useAppSelector((s) => s.filters.category)
  const dispatch = useAppDispatch()
  const reduced = usePrefersReducedMotion()
  const [showTable, setShowTable] = useState(false)

  const { slices, total } = useMemo(() => {
    const since = Date.now() - 30 * 86_400_000
    const sums = new Map<Category, number>()
    for (const t of txns ?? []) {
      if (t.amount >= 0 || t.status === 'failed' || t.status === 'refunded') continue
      if (new Date(t.createdAt).getTime() < since) continue
      sums.set(t.category, (sums.get(t.category) ?? 0) - t.amount)
    }
    const slices = SPEND_CATEGORIES.filter((c) => sums.get(c)).map((c) => ({ name: c, value: sums.get(c)! }))
    return { slices, total: slices.reduce((s, x) => s + x.value, 0) }
  }, [txns])

  if (isLoading) return <Skeleton className="h-56 w-full rounded-2xl" />

  return (
    <section aria-labelledby="spend-title" className="rounded-2xl border border-white/[0.07] bg-ink-800/70 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="spend-title" className="text-sm font-semibold">
          Spending · last 30 days
        </h2>
        <button type="button" onClick={() => setShowTable((v) => !v)} className="rounded-md px-2 py-1 text-xs text-indigo-200 hover:bg-white/5" aria-pressed={showTable}>
          {showTable ? 'Chart' : 'Table'}
        </button>
      </div>

      {showTable ? (
        <table className="w-full text-sm">
          <caption className="sr-only">Spending by category, last 30 days</caption>
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="py-1 font-medium">Category</th>
              <th className="py-1 text-right font-medium">Spent</th>
              <th className="py-1 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {slices.map((s) => (
              <tr key={s.name} className="border-t border-white/5">
                <td className="py-1.5">{s.name}</td>
                <td className="py-1.5 text-right">{formatMoney(s.value)}</td>
                <td className="py-1.5 text-right text-muted">{pct(s.value, total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="flex items-center gap-3">
          <div className="relative h-36 w-36 shrink-0" role="img" aria-label={`Spending donut chart. Total ${formatMoney(total)}. ${slices.map((s) => `${s.name} ${formatMoney(s.value)}`).join(', ')}.`}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="68%"
                  outerRadius="100%"
                  paddingAngle={2}
                  cornerRadius={4}
                  stroke="var(--color-ink-800)"
                  strokeWidth={2}
                  isAnimationActive={!reduced}
                  onClick={(d) => dispatch(setCategory((d as unknown as { name: Category }).name))}
                >
                  {slices.map((s) => (
                    <Cell key={s.name} fill={CATEGORY_COLORS[s.name]} opacity={active === 'All' || active === s.name ? 1 : 0.35} style={{ cursor: 'pointer', outline: 'none' }} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => formatMoney(Number(v))}
                  contentStyle={{ background: '#0b0a1f', border: '1px solid rgb(255 255 255 / 0.12)', borderRadius: 10, fontSize: 12 }}
                  itemStyle={{ color: '#e2e8f0' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
              <span className="text-[10px] tracking-wide text-muted uppercase">Spent</span>
              <span className="tabular text-sm font-semibold">{formatMoney(total)}</span>
            </div>
          </div>
          <ul className="min-w-0 flex-1 space-y-0.5" aria-label="Filter transactions by category">
            {slices.map((s) => {
              const pressed = active === s.name
              return (
                <li key={s.name}>
                  <button
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => dispatch(setCategory(pressed ? 'All' : s.name))}
                    className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs transition-colors ${pressed ? 'bg-white/10' : 'hover:bg-white/5'}`}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: CATEGORY_COLORS[s.name] }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-slate-200">{s.name}</span>
                    <span className="tabular text-muted">{pct(s.value, total)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
