import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Avatar, Skeleton, Switch } from '../../components/bits'
import { formatMoney } from '../../lib/money'
import { useGetMerchantQuery } from '../../services/api'
import { setLiveCustomers } from '../ui/uiSlice'
import { LiveFeed } from './LiveFeed'
import { PaymentsTable } from './PaymentsTable'
import { PayoutsTable } from './PayoutsTable'
import { RevenueChart } from './RevenueChart'

function Kpi({ label, value, hint }: { label: string; value?: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-ink-850/80 p-4">
      <p className="text-xs text-muted">{label}</p>
      {value === undefined ? <Skeleton className="mt-2 h-7 w-24" /> : <p className="tabular mt-1 text-xl font-bold tracking-tight sm:text-2xl">{value}</p>}
      {hint && <p className="mt-0.5 truncate text-[11px] text-subtle">{hint}</p>}
    </div>
  )
}

export function BusinessDashboard() {
  const dispatch = useAppDispatch()
  const live = useAppSelector((s) => s.ui.liveCustomers)
  const { data: m } = useGetMerchantQuery()

  return (
    <div className="@container space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <Avatar name="Marigold Coffee" hue={3} />
        <div className="min-w-[11rem] flex-1">
          <h1 className="truncate text-lg font-semibold">{m?.name ?? 'Marigold Coffee Co.'}</h1>
          <p className="text-xs text-muted">Pocket Business · fictional café</p>
        </div>
        <Switch checked={live} onChange={(v) => dispatch(setLiveCustomers(v))} label="Simulate customers" />
      </header>

      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
        <Kpi label="Available" value={m && formatMoney(m.available)} hint="Ready to pay out" />
        <Kpi label="Today" value={m && formatMoney(m.today)} hint={m ? `${m.todayCount} payments` : undefined} />
        <Kpi label="In transit" value={m && formatMoney(m.pending)} hint="On its way to the bank" />
        <Kpi label="Refunds · 7 days" value={m && formatMoney(m.weekRefunds)} hint={m ? `of ${m.weekCount} payments` : undefined} />
      </div>

      <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_20rem]">
        <RevenueChart />
        <LiveFeed live={live} />
      </div>

      <div className="grid gap-4 @6xl:grid-cols-2">
        <PaymentsTable />
        <PayoutsTable />
      </div>
    </div>
  )
}
