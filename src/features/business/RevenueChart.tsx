import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { usePrefersReducedMotion } from '../../app/hooks'
import { Card, Skeleton } from '../../components/bits'
import { formatCompact, formatMoney } from '../../lib/money'
import { useGetRevenueQuery } from '../../services/api'

const RANGES = [7, 14, 30] as const

export function RevenueChart() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(14)
  const [showTable, setShowTable] = useState(false)
  const { data, isLoading } = useGetRevenueQuery({ days })
  const reduced = usePrefersReducedMotion()

  const points = (data ?? []).map((p) => ({ ...p, net: p.gross - p.refunds }))
  const total = points.reduce((s, p) => s + p.net, 0)
  const best = points.reduce((b, p) => (p.net > b.net ? p : b), points[0] ?? { net: 0, label: '' })

  return (
    <Card
      id="revenue-title"
      title="Net revenue"
      className="flex flex-col"
      action={
        <div className="flex items-center gap-2">
          <div role="group" aria-label="Date range" className="flex rounded-lg bg-ink-900 p-0.5 text-xs">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={days === r}
                onClick={() => setDays(r)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${days === r ? 'bg-indigo-500 text-white' : 'text-muted hover:text-white'}`}
              >
                {r}D
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable} className="rounded-md px-2 py-1 text-xs text-indigo-200 hover:bg-white/5">
            {showTable ? 'Chart' : 'Table'}
          </button>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="tabular text-2xl font-bold">{formatMoney(total)}</p>
        <p className="text-xs text-muted">
          last {days} days{best?.label ? ` · best day ${best.label} (${formatMoney(best.net)})` : ''}
        </p>
      </div>
      {isLoading ? (
        <Skeleton className="h-56" />
      ) : showTable ? (
        <div className="thin-scroll relative max-h-56 overflow-y-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Daily revenue, last {days} days</caption>
            <thead className="sticky top-0 bg-ink-850 text-left text-xs text-muted">
              <tr>
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 text-right font-medium">Gross</th>
                <th className="py-1 text-right font-medium">Refunds</th>
                <th className="py-1 text-right font-medium">Net</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {[...points].reverse().map((p) => (
                <tr key={p.date} className="border-t border-white/5">
                  <td className="py-1.5">{p.label}</td>
                  <td className="py-1.5 text-right">{formatMoney(p.gross)}</td>
                  <td className="py-1.5 text-right text-muted">{p.refunds ? `−${formatMoney(p.refunds)}` : '—'}</td>
                  <td className="py-1.5 text-right font-medium">{formatMoney(p.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-56 min-h-56 @3xl:h-auto @3xl:flex-1" role="img" aria-label={`Area chart of daily net revenue over the last ${days} days, totalling ${formatMoney(total)}. Use the Table button for exact numbers.`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 6, right: 6, bottom: 0, left: -6 }}>
              <defs>
                <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#818cf8" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#818cf8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="rgb(255 255 255 / 0.06)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#a5a3d1', fontSize: 11 }} minTickGap={24} />
              <YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: '#a5a3d1', fontSize: 11 }} tickFormatter={(v) => formatCompact(Number(v))} />
              <Tooltip
                cursor={{ stroke: '#a5b4fc', strokeWidth: 1, strokeDasharray: '3 3' }}
                formatter={(v) => [formatMoney(Number(v)), 'Net']}
                labelStyle={{ color: '#cbd5e1' }}
                contentStyle={{ background: '#0b0a1f', border: '1px solid rgb(255 255 255 / 0.12)', borderRadius: 10, fontSize: 12 }}
                itemStyle={{ color: '#e0e7ff' }}
              />
              <Area
                type="monotone"
                dataKey="net"
                stroke="#a5b4fc"
                strokeWidth={2}
                fill="url(#rev-fill)"
                isAnimationActive={!reduced}
                activeDot={{ r: 5, stroke: '#0b0a1f', strokeWidth: 2, fill: '#c7d2fe' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}
