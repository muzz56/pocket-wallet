import { useEffect, useMemo, useState } from 'react'
import { useAppDispatch } from '../../app/hooks'
import { Sheet } from '../../components/Sheet'
import { FakeQr } from '../../components/FakeQr'
import { Icon } from '../../components/Icon'
import { Avatar } from '../../components/bits'
import { formatMoney } from '../../lib/money'
import { MERCHANT_ID, MERCHANT_NAME } from '../../mock/seed'
import { useGetWalletQuery, useSendMoneyMutation } from '../../services/api'
import { closeSheet, openSheet } from '../ui/uiSlice'
import { setDigits, startTransfer } from './transferSlice'

const BILLS = [475, 650, 925, 1280, 1615, 840]

export function QrSheet() {
  const dispatch = useAppDispatch()
  const [tab, setTab] = useState<'scan' | 'mine'>('scan')
  const close = () => dispatch(closeSheet())

  return (
    <Sheet title="Scan to pay" onClose={close} focusKey={tab}>
      <div role="tablist" aria-label="QR mode" className="mb-4 grid grid-cols-2 rounded-xl bg-ink-900 p-1 text-sm">
        {(
          [
            ['scan', 'Pay a merchant'],
            ['mine', 'My code'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            id={`qr-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`qr-panel-${id}`}
            onClick={() => setTab(id)}
            className={`rounded-lg py-2 font-medium transition-colors ${tab === id ? 'bg-indigo-500 text-white' : 'text-muted hover:text-white'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`qr-panel-${tab}`} aria-labelledby={`qr-tab-${tab}`}>
        {tab === 'scan' ? <ScanPanel onDone={close} /> : <MyCodePanel />}
      </div>
    </Sheet>
  )
}

function ScanPanel({ onDone }: { onDone: () => void }) {
  const dispatch = useAppDispatch()
  const [found, setFound] = useState(false)
  const bill = useMemo(() => BILLS[Math.floor(Math.random() * BILLS.length)], [])
  const { data: wallet } = useGetWalletQuery()
  const [sendMoney] = useSendMoneyMutation()
  const short = wallet !== undefined && bill > wallet.balance

  useEffect(() => {
    const t = setTimeout(() => setFound(true), 1400)
    return () => clearTimeout(t)
  }, [])

  const pay = () => {
    sendMoney({ contactId: MERCHANT_ID, counterparty: MERCHANT_NAME, amount: bill, note: 'Counter 2', channel: 'qr' })
    onDone()
  }

  const editAmount = () => {
    dispatch(startTransfer({ mode: 'send', contactId: MERCHANT_ID }))
    dispatch(setDigits(String(bill)))
    dispatch(openSheet('send'))
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative grid aspect-square w-full max-w-[240px] place-items-center overflow-hidden rounded-3xl bg-gradient-to-br from-ink-700 to-ink-900">
        <FakeQr seed={404} label={`Demo QR code for ${MERCHANT_NAME}. Not scannable.`} className={`h-36 w-36 transition-opacity duration-500 ${found ? 'opacity-100' : 'opacity-70'}`} />
        {/* viewfinder corners */}
        {['top-3 left-3 border-t-4 border-l-4 rounded-tl-xl', 'top-3 right-3 border-t-4 border-r-4 rounded-tr-xl', 'bottom-3 left-3 border-b-4 border-l-4 rounded-bl-xl', 'bottom-3 right-3 border-b-4 border-r-4 rounded-br-xl'].map((c) => (
          <span key={c} aria-hidden="true" className={`absolute h-8 w-8 ${found ? 'border-emerald-400' : 'border-indigo-300'} ${c}`} />
        ))}
        {!found && <span aria-hidden="true" className="scan-line absolute inset-x-6 h-0.5 rounded bg-indigo-300 shadow-[0_0_12px_2px_rgb(165_180_252/0.7)]" />}
      </div>
      <p className="text-xs text-muted" aria-live="polite">
        {found ? 'Code found' : 'Pretending to look through your camera…'}
      </p>

      {found && (
        <div className="anim-slide w-full space-y-3">
          <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3">
            <Avatar name={MERCHANT_NAME} hue={3} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{MERCHANT_NAME}</p>
              <p className="text-xs text-muted">Counter 2 · bill ready</p>
            </div>
            <p className="tabular text-lg font-semibold">{formatMoney(bill)}</p>
          </div>
          {short && (
            <p role="alert" className="text-center text-xs text-rose-300">
              Not enough demo money. Add some first.
            </p>
          )}
          <button
            type="button"
            data-autofocus
            onClick={pay}
            disabled={short}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-ink-600 disabled:text-subtle"
          >
            <Icon name="check" className="h-4 w-4" /> Pay {formatMoney(bill)}
          </button>
          <button type="button" onClick={editAmount} className="w-full rounded-2xl py-2 text-sm text-indigo-200 hover:bg-white/5">
            Pay a different amount
          </button>
          <p className="text-center text-[11px] text-subtle">Watch the Business dashboard: this payment lands in its live feed.</p>
        </div>
      )}
    </div>
  )
}

function MyCodePanel() {
  const { data: wallet } = useGetWalletQuery()
  return (
    <div className="flex flex-col items-center gap-3 pb-2 text-center">
      <div className="rounded-3xl bg-white p-3">
        <FakeQr seed={7} label="Your demo receive code. Not scannable." className="h-44 w-44" />
      </div>
      <p className="text-base font-semibold">{wallet?.owner.name}</p>
      <p className="text-sm text-muted">{wallet?.owner.handle}</p>
      <p className="max-w-[16rem] text-xs text-subtle">A pretend code for receiving demo money. It doesn’t encode anything a real phone could use.</p>
    </div>
  )
}
