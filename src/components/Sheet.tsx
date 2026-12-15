import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * Bottom sheet scoped to its positioned parent (the phone). A modal dialog:
 * focus moves in, Tab is trapped, Escape closes, focus returns on close.
 */
export function Sheet({
  title,
  onClose,
  children,
  onBack,
  labelledBy = 'sheet-title',
  focusKey,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  onBack?: () => void
  labelledBy?: string
  /** Change it (e.g. per step) to move focus to the new step's first control. */
  focusKey?: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    return () => {
      if (previous && document.contains(previous)) previous.focus()
    }
  }, [])

  useEffect(() => {
    const node = ref.current
    const first = node?.querySelector<HTMLElement>('[data-autofocus]') ?? node?.querySelector<HTMLElement>(FOCUSABLE)
    first?.focus({ preventScroll: true })
  }, [focusKey])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end">
      <div className="anim-fade absolute inset-0 bg-ink-950/70 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onKeyDown={onKeyDown}
        className="anim-sheet relative flex max-h-[92%] flex-col rounded-t-3xl border-t border-white/10 bg-ink-850 shadow-2xl"
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/15" aria-hidden="true" />
        <div className="flex items-center gap-2 px-4 pt-2 pb-3">
          {onBack ? (
            <button type="button" onClick={onBack} className="-ml-1 rounded-full p-2 text-muted hover:bg-white/5 hover:text-white" aria-label="Back">
              <Icon name="back" />
            </button>
          ) : (
            <span className="w-2" />
          )}
          <h2 id={labelledBy} className="flex-1 text-base font-semibold">
            {title}
          </h2>
          <button type="button" onClick={onClose} className="-mr-1 rounded-full p-2 text-muted hover:bg-white/5 hover:text-white" aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-5">{children}</div>
      </div>
    </div>
  )
}
