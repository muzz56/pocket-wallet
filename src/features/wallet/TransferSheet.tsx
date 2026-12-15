import { useEffect, useMemo, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Sheet } from '../../components/Sheet'
import { Icon } from '../../components/Icon'
import { Avatar, Spinner } from '../../components/bits'
import { digitsToCents, formatMoney } from '../../lib/money'
import { useGetContactsQuery, useGetTransactionsQuery, useGetWalletQuery, useRequestMoneyMutation, useSendMoneyMutation } from '../../services/api'
import type { Contact } from '../../mock/types'
import { closeSheet } from '../ui/uiSlice'
import { chooseContact, goToStep, pressKey, resetTransfer, setNote } from './transferSlice'

export function TransferSheet() {
  const dispatch = useAppDispatch()
  const { mode, step, contactId, digits, note } = useAppSelector((s) => s.transfer)
  const { data: contacts = [] } = useGetContactsQuery()
  const contact = contacts.find((c) => c.id === contactId)

  const close = () => {
    dispatch(closeSheet())
    dispatch(resetTransfer())
  }

  const title = step === 'contact' ? (mode === 'send' ? 'Send money' : 'Request money') : step === 'amount' ? 'Amount' : 'Review'
  const onBack = step === 'amount' ? () => dispatch(goToStep('contact')) : step === 'confirm' ? () => dispatch(goToStep('amount')) : undefined

  return (
    <Sheet title={title} onClose={close} onBack={onBack} focusKey={step}>
      {step === 'contact' && <ContactPicker contacts={contacts} mode={mode} />}
      {step === 'amount' && contact && <AmountStep contact={contact} mode={mode} digits={digits} note={note} />}
      {step === 'confirm' && contact && <ConfirmStep contact={contact} mode={mode} amount={digitsToCents(digits)} note={note} onDone={close} />}
    </Sheet>
  )
}

/* ------------------------------------------------------------ contacts */

function ContactPicker({ contacts, mode }: { contacts: Contact[]; mode: 'send' | 'request' }) {
  const dispatch = useAppDispatch()
  const [q, setQ] = useState('')
  const { data: txns = [] } = useGetTransactionsQuery()

  const recent = useMemo(() => {
    const seen: string[] = []
    for (const t of txns) {
      if (t.contactId && (t.kind === 'p2p_out' || t.kind === 'p2p_in' || t.kind === 'request') && !seen.includes(t.contactId)) seen.push(t.contactId)
      if (seen.length === 5) break
    }
    return seen
      .map((id) => contacts.find((c) => c.id === id))
      .filter((c): c is Contact => Boolean(c) && (mode === 'send' || c!.kind === 'person'))
  }, [txns, contacts, mode])

  const query = q.trim().toLowerCase()
  const eligible = contacts.filter((c) => mode === 'send' || c.kind === 'person')
  const matches = eligible.filter((c) => !query || c.name.toLowerCase().includes(query) || c.handle.includes(query))
  const businesses = matches.filter((c) => c.kind === 'business')
  const people = matches.filter((c) => c.kind === 'person')

  return (
    <div className="space-y-4">
      <label className="relative block">
        <span className="sr-only">Search contacts</span>
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-subtle" />
        <input
          data-autofocus
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Name or @handle"
          className="w-full rounded-xl border border-white/10 bg-ink-900 py-2.5 pr-3 pl-9 text-sm placeholder:text-subtle focus:border-indigo-400 focus:outline-none"
        />
      </label>

      {!query && recent.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Recent</h3>
          <ul className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
            {recent.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => dispatch(chooseContact(c.id))} className="flex w-16 flex-col items-center gap-1 rounded-xl p-1.5 hover:bg-white/5">
                  <Avatar name={c.name} hue={c.hue} />
                  <span className="w-full truncate text-center text-[11px] text-slate-200">{c.name.split(' ')[0]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {businesses.length > 0 && <ContactGroup title="Businesses" items={businesses} />}
      {people.length > 0 && <ContactGroup title="People" items={people} />}
      {matches.length === 0 && <p className="py-6 text-center text-sm text-muted">No one matches “{q}”.</p>}
    </div>
  )
}

function ContactGroup({ title, items }: { title: string; items: Contact[] }) {
  const dispatch = useAppDispatch()
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">{title}</h3>
      <ul>
        {items.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => dispatch(chooseContact(c.id))} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5">
              <Avatar name={c.name} hue={c.hue} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{c.name}</span>
                <span className="block truncate text-xs text-muted">
                  {c.handle}
                  {c.kind === 'business' && ' · shows up on the Business dashboard'}
                </span>
              </span>
              <Icon name="arrowRight" className="h-4 w-4 text-subtle" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* -------------------------------------------------------------- keypad */

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'] as const

function AmountStep({ contact, mode, digits, note }: { contact: Contact; mode: 'send' | 'request'; digits: string; note: string }) {
  const dispatch = useAppDispatch()
  const { data: wallet } = useGetWalletQuery()
  const amount = digitsToCents(digits)
  const overBalance = mode === 'send' && wallet !== undefined && amount > wallet.balance
  const canContinue = amount > 0 && !overBalance

  const press = (k: string) => {
    if (k === '00') {
      dispatch(pressKey('0'))
      dispatch(pressKey('0'))
    } else dispatch(pressKey(k))
  }

  // Physical keyboard support while the keypad is showing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^\d$/.test(e.key)) {
        e.preventDefault()
        dispatch(pressKey(e.key))
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        dispatch(pressKey('back'))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch])

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3">
        <Avatar name={contact.name} hue={contact.hue} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            {mode === 'send' ? 'To' : 'From'} {contact.name}
          </p>
          <p className="text-xs text-muted">{contact.handle}</p>
        </div>
      </div>

      <div className="py-2 text-center">
        <output aria-live="polite" className={`tabular block text-5xl font-bold tracking-tight ${amount ? 'text-white' : 'text-subtle'}`}>
          {formatMoney(amount)}
        </output>
        <p className={`mt-1 h-5 text-xs ${overBalance ? 'text-rose-300' : 'text-muted'}`} role={overBalance ? 'alert' : undefined}>
          {overBalance ? `More than your ${formatMoney(wallet!.balance)} balance` : mode === 'send' && wallet ? `Balance ${formatMoney(wallet.balance)}` : 'They’ll get a request to pay you'}
        </p>
      </div>

      <label className="block">
        <span className="sr-only">Note (optional)</span>
        <input
          value={note}
          onChange={(e) => dispatch(setNote(e.target.value))}
          placeholder="What’s it for? (optional)"
          maxLength={60}
          className="w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5 text-sm placeholder:text-subtle focus:border-indigo-400 focus:outline-none"
        />
      </label>

      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Amount keypad">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            data-autofocus={k === '1' ? true : undefined}
            onClick={() => press(k)}
            aria-label={k === 'back' ? 'Delete last digit' : k === '00' ? 'Double zero' : k}
            className="tabular h-12 rounded-xl text-xl font-medium text-slate-100 transition-colors hover:bg-white/[0.06] active:bg-white/10"
          >
            {k === 'back' ? <Icon name="backspace" className="mx-auto h-6 w-6" /> : k}
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={!canContinue}
        onClick={() => dispatch(goToStep('confirm'))}
        className="mt-1 h-12 rounded-2xl bg-indigo-500 text-sm font-semibold text-white shadow-lg shadow-indigo-900/50 transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-ink-600 disabled:text-subtle disabled:shadow-none"
      >
        Review
      </button>
    </div>
  )
}

/* ------------------------------------------------------------- confirm */

function ConfirmStep({ contact, mode, amount, note, onDone }: { contact: Contact; mode: 'send' | 'request'; amount: number; note: string; onDone: () => void }) {
  const [sendMoney] = useSendMoneyMutation()
  const [requestMoney, { isLoading }] = useRequestMoneyMutation()

  const submit = async () => {
    if (mode === 'send') {
      // Optimistic: close right away; the list and balance already show it.
      sendMoney({ contactId: contact.id, counterparty: contact.name, amount, note, channel: 'p2p' })
      onDone()
    } else {
      const res = await requestMoney({ contactId: contact.id, amount, note })
      if (!('error' in res)) onDone()
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-white/[0.04] p-5 text-center">
        <Avatar name={contact.name} hue={contact.hue} size="lg" />
        <p className="text-sm text-muted">{mode === 'send' ? 'You’re sending' : 'You’re requesting'}</p>
        <p className="tabular text-4xl font-bold">{formatMoney(amount)}</p>
        <p className="text-sm">
          {mode === 'send' ? 'to' : 'from'} <span className="font-semibold">{contact.name}</span>
        </p>
        {note && <p className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-300">“{note}”</p>}
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Fee</dt>
          <dd>$0.00</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Arrives</dt>
          <dd>{mode === 'send' ? 'Instantly' : 'When they pay (a few seconds here)'}</dd>
        </div>
      </dl>
      <p className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-xs text-amber-100/90">Demo money only. Nothing leaves your browser.</p>
      <button
        type="button"
        data-autofocus
        onClick={submit}
        disabled={isLoading}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-indigo-500 text-sm font-semibold text-white shadow-lg shadow-indigo-900/50 transition hover:bg-indigo-400 disabled:opacity-70"
      >
        {isLoading && <Spinner />}
        {mode === 'send' ? `Send ${formatMoney(amount)}` : `Request ${formatMoney(amount)}`}
      </button>
    </div>
  )
}
