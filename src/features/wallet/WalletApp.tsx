import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Icon, type IconName } from '../../components/Icon'
import { Avatar, DemoBadge, Spinner } from '../../components/bits'
import { useGetWalletQuery, useTopUpMutation } from '../../services/api'
import { openSheet } from '../ui/uiSlice'
import { BalanceCard } from './BalanceCard'
import { QrSheet } from './QrSheet'
import { SpendingChart } from './SpendingChart'
import { TransactionList } from './TransactionList'
import { TransferSheet } from './TransferSheet'
import { startTransfer } from './transferSlice'

function Action({ icon, label, onClick, busy }: { icon: IconName; label: string; onClick: () => void; busy?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={busy} className="group flex flex-col items-center gap-1.5 rounded-2xl py-1 text-xs font-medium text-slate-200 disabled:opacity-60">
      <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-ink-800 text-indigo-200 transition group-hover:border-indigo-400/50 group-hover:bg-ink-700 group-hover:text-white">
        {busy ? <Spinner className="h-5 w-5" /> : <Icon name={icon} />}
      </span>
      {label}
    </button>
  )
}

export function WalletApp() {
  const dispatch = useAppDispatch()
  const sheet = useAppSelector((s) => s.ui.sheet)
  const { data: wallet } = useGetWalletQuery()
  const [topUp, { isLoading: toppingUp }] = useTopUpMutation()

  const start = (mode: 'send' | 'request') => {
    dispatch(startTransfer({ mode }))
    dispatch(openSheet(mode))
  }

  const firstName = wallet?.owner.name.split(' ')[0] ?? ''

  return (
    <div className="relative flex h-full flex-col overflow-clip bg-ink-850">
      <div inert={sheet !== null} className="thin-scroll flex-1 overflow-y-auto overscroll-contain">
        <header className="flex items-center gap-3 px-4 pt-4 pb-3">
          <Avatar name={wallet?.owner.name ?? 'A Q'} hue={0} />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">Good to see you</p>
            <h1 className="truncate text-base font-semibold">{firstName ? `Hi, ${firstName}` : 'Hi'}</h1>
          </div>
          <DemoBadge className="max-md:hidden" />
        </header>

        <div className="space-y-6 px-4 pb-8">
          <BalanceCard />

          <nav aria-label="Wallet actions" className="grid grid-cols-4 gap-1 pt-1">
            <Action icon="send" label="Send" onClick={() => start('send')} />
            <Action icon="request" label="Request" onClick={() => start('request')} />
            <Action icon="qr" label="Scan & pay" onClick={() => dispatch(openSheet('qr'))} />
            <Action icon="plus" label="Add $100" busy={toppingUp} onClick={() => topUp({ amount: 10_000 })} />
          </nav>

          <SpendingChart />
          <TransactionList />
          <p className="pt-2 text-center text-[11px] text-subtle">Pocket is a demo. Every person, shop and dollar here is made up.</p>
        </div>
      </div>

      {(sheet === 'send' || sheet === 'request') && <TransferSheet />}
      {sheet === 'qr' && <QrSheet />}
    </div>
  )
}
