import { useState } from 'react'
import { useAppDispatch, useAppSelector, useMediaQuery } from './app/hooks'
import { resetDemo } from './app/store'
import { Icon } from './components/Icon'
import { DemoBadge, Switch } from './components/bits'
import { Toasts } from './components/Toasts'
import { BusinessDashboard } from './features/business/BusinessDashboard'
import { setFlakyNetwork, setView, type View } from './features/ui/uiSlice'
import { WalletApp } from './features/wallet/WalletApp'

function ResetButton() {
  const [confirming, setConfirming] = useState(false)
  if (confirming)
    return (
      <span className="inline-flex items-center gap-1">
        <button
          type="button"
          autoFocus
          onClick={() => {
            setConfirming(false)
            resetDemo()
          }}
          className="min-h-9 rounded-full bg-rose-500/90 px-3 text-xs font-semibold text-white hover:bg-rose-500"
        >
          Reset everything
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="min-h-9 rounded-full px-2 text-xs text-muted hover:text-white">
          Cancel
        </button>
      </span>
    )
  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-100 hover:bg-white/10"
    >
      <Icon name="reset" className="h-4 w-4" />
      <span className="max-sm:sr-only">Reset demo</span>
    </button>
  )
}

const TABS: { id: View; label: string; icon: 'wallet' | 'store' }[] = [
  { id: 'wallet', label: 'Wallet', icon: 'wallet' },
  { id: 'business', label: 'Business', icon: 'store' },
]

export default function App() {
  const dispatch = useAppDispatch()
  const view = useAppSelector((s) => s.ui.view)
  const flaky = useAppSelector((s) => s.ui.flakyNetwork)
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  const onTabKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const next = view === 'wallet' ? 'business' : 'wallet'
    dispatch(setView(next))
    document.getElementById(`tab-${next}`)?.focus()
  }

  const wallet = (
    <div className="mx-auto h-full w-full md:max-h-[844px] md:w-[390px] overflow-clip md:rounded-[44px] md:border-[10px] md:border-ink-700 md:shadow-2xl md:shadow-indigo-950/70 md:ring-1 md:ring-white/10">
      <WalletApp />
    </div>
  )

  return (
    <div className="app-bg flex h-dvh flex-col lg:h-auto lg:min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded bg-indigo-500 px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <header className="shrink-0 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur lg:sticky lg:top-0 lg:z-20">
        <div className="mx-auto flex max-w-[1600px] items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-6">
          <div className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-7 w-7" />
            <span className="text-base font-bold tracking-tight">Pocket</span>
          </div>
          <DemoBadge className="max-[359px]:hidden" />
          <p className="hidden text-xs text-muted xl:block">One Redux store, two apps: a wallet and the café it pays.</p>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <Switch checked={flaky} onChange={(v) => dispatch(setFlakyNetwork(v))} label="Flaky network" icon={<Icon name="bolt" className="h-3.5 w-3.5" />} hideLabelOnMobile />
            <ResetButton />
          </div>
        </div>
        {!isDesktop && (
          <div className="px-3 pb-2.5 sm:px-6">
            <div role="tablist" aria-label="Choose a view" className="mx-auto grid max-w-md grid-cols-2 rounded-xl bg-ink-850 p-1" onKeyDown={onTabKey}>
              {TABS.map((t) => (
                <button
                  key={t.id}
                  id={`tab-${t.id}`}
                  role="tab"
                  aria-selected={view === t.id}
                  aria-controls="main"
                  tabIndex={view === t.id ? 0 : -1}
                  onClick={() => dispatch(setView(t.id))}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors ${
                    view === t.id ? 'bg-indigo-500 text-white shadow' : 'text-muted hover:text-white'
                  }`}
                >
                  <Icon name={t.icon} className="h-4 w-4" />
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      <main
        id="main"
        role={isDesktop ? undefined : 'tabpanel'}
        aria-labelledby={isDesktop ? undefined : `tab-${view}`}
        className="mx-auto min-h-0 w-full max-w-[1600px] flex-1 lg:flex-none"
      >
        {isDesktop ? (
          <div className="grid grid-cols-[390px_minmax(0,1fr)] gap-8 px-6 py-6">
            <div className="sticky top-[76px] h-[min(844px,calc(100dvh-100px))]">
              <p className="mb-2 text-center text-xs font-medium tracking-wide text-subtle uppercase">Customer wallet</p>
              <div className="h-[calc(100%-1.75rem)]">{wallet}</div>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium tracking-wide text-subtle uppercase">Merchant dashboard</p>
              <BusinessDashboard />
            </div>
          </div>
        ) : view === 'wallet' ? (
          <div className="h-full md:px-6 md:py-4">{wallet}</div>
        ) : (
          <div className="thin-scroll h-full overflow-y-auto px-3 py-4 sm:px-6">
            <BusinessDashboard />
          </div>
        )}
      </main>
      <Toasts />
    </div>
  )
}
