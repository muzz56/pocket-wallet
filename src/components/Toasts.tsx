import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { dismissToast, type Toast } from '../features/ui/uiSlice'
import { Icon } from './Icon'

function ToastItem({ toast }: { toast: Toast }) {
  const dispatch = useAppDispatch()
  useEffect(() => {
    const t = setTimeout(() => dispatch(dismissToast(toast.id)), toast.tone === 'error' ? 6000 : 4000)
    return () => clearTimeout(t)
  }, [dispatch, toast.id, toast.tone])

  const tone =
    toast.tone === 'error'
      ? 'border-rose-400/40 bg-rose-950/90 text-rose-50'
      : toast.tone === 'success'
        ? 'border-emerald-400/30 bg-ink-800/95 text-slate-50'
        : 'border-indigo-400/30 bg-ink-800/95 text-slate-50'
  return (
    <li className={`anim-slide pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm shadow-xl backdrop-blur ${tone}`}>
      <span
        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
          toast.tone === 'error' ? 'bg-rose-500/30 text-rose-200' : toast.tone === 'success' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-indigo-500/25 text-indigo-200'
        }`}
        aria-hidden="true"
      >
        <Icon name={toast.tone === 'error' ? 'close' : toast.tone === 'success' ? 'check' : 'info'} className="h-3.5 w-3.5" />
      </span>
      <span className="flex-1">{toast.text}</span>
      <button type="button" onClick={() => dispatch(dismissToast(toast.id))} className="-mr-1 rounded p-0.5 text-current/60 hover:text-current" aria-label="Dismiss notification">
        <Icon name="close" className="h-4 w-4" />
      </button>
    </li>
  )
}

export function Toasts() {
  const toasts = useAppSelector((s) => s.ui.toasts)
  return (
    <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:top-auto sm:right-4 sm:bottom-4 sm:left-auto sm:justify-end">
      <ul className="flex w-full max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </ul>
    </div>
  )
}
