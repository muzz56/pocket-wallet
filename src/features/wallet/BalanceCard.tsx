import { useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Icon } from '../../components/Icon'
import { Skeleton } from '../../components/bits'
import { formatMoney } from '../../lib/money'
import { useGetWalletQuery } from '../../services/api'
import { toggleHideBalance } from '../ui/uiSlice'

export function BalanceCard() {
  const { data: wallet, isLoading } = useGetWalletQuery()
  const hidden = useAppSelector((s) => s.ui.hideBalance)
  const dispatch = useAppDispatch()
  const [flipped, setFlipped] = useState(false)

  if (isLoading || !wallet) return <Skeleton className="h-48 w-full rounded-3xl" />

  const balance = hidden ? '••••••' : formatMoney(wallet.balance)

  return (
    <div className="relative">
      <div className="flip h-48">
        <div className={`flip-inner h-full ${flipped ? 'is-flipped' : ''}`}>
          {/* Front */}
          <div
            className="flip-face flip-front overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-700 p-5 shadow-xl shadow-indigo-950/60"
            inert={flipped}
          >
            <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-10 h-44 w-44 rounded-full bg-fuchsia-400/20 blur-2xl" />
            <div className="relative flex items-start justify-between">
              <div>
                <div className="flex items-center gap-1">
                  <p className="text-xs font-medium tracking-wide text-indigo-100/80 uppercase">Pocket balance</p>
                  <button
                    type="button"
                    onClick={() => dispatch(toggleHideBalance())}
                    className="-my-1 rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                    aria-label={hidden ? 'Show balance' : 'Hide balance'}
                    aria-pressed={hidden}
                  >
                    <Icon name={hidden ? 'eyeOff' : 'eye'} className="h-4 w-4" />
                  </button>
                </div>
                <p className="tabular mt-1 text-3xl font-bold tracking-tight text-white" aria-live="polite">
                  <span className="sr-only">Balance: </span>
                  {hidden ? <span aria-hidden="true">{balance}</span> : balance}
                  {hidden && <span className="sr-only">hidden</span>}
                </p>
              </div>
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold tracking-widest text-white uppercase">Demo</span>
            </div>
            <div className="relative mt-8 flex items-end justify-between text-indigo-50">
              <div>
                <p className="tabular font-mono text-sm tracking-[0.2em]">•••• {wallet.card.last4}</p>
                <p className="mt-1 text-[11px] tracking-wider text-indigo-100/70 uppercase">{wallet.card.holder}</p>
              </div>
              <p className="text-lg font-black tracking-tight italic">pocket</p>
            </div>
          </div>
          {/* Back */}
          <div
            className="flip-face flip-back overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-ink-700 via-ink-800 to-ink-900 shadow-xl shadow-black/50"
            inert={!flipped}
          >
            <div className="mt-6 h-10 bg-black/60" />
            <div className="space-y-3 p-5 pt-4">
              <div className="flex items-center gap-3">
                <div className="h-8 flex-1 rounded bg-white/85" />
                <p className="tabular rounded bg-white px-2 py-1 font-mono text-sm font-semibold text-ink-900">CVV •••</p>
              </div>
              <p className="tabular font-mono text-[15px] tracking-[0.18em] text-slate-100">{wallet.card.number}</p>
              <div className="flex justify-between text-xs text-muted">
                <span>Exp {wallet.card.expiry}</span>
                <span>Virtual card · not real</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        className="absolute right-3 -bottom-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-ink-800 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg hover:bg-ink-700"
      >
        <Icon name="flip" className="h-3.5 w-3.5" />
        {flipped ? 'Show balance' : 'Card details'}
      </button>
    </div>
  )
}
