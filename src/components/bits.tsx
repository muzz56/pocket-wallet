import type { ReactNode } from 'react'
import { Icon } from './Icon'

const AVATAR_COLORS = [
  'from-indigo-400 to-violet-500',
  'from-sky-400 to-indigo-500',
  'from-emerald-400 to-teal-500',
  'from-amber-400 to-orange-500',
  'from-pink-400 to-rose-500',
  'from-fuchsia-400 to-purple-500',
  'from-cyan-400 to-sky-600',
  'from-lime-400 to-emerald-600',
]

export function initials(name: string) {
  return name
    .replace(/[^A-Za-z ]/g, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
}

export function hueFor(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h % AVATAR_COLORS.length
}

export function Avatar({ name, hue, size = 'md' }: { name: string; hue?: number; size?: 'sm' | 'md' | 'lg' }) {
  const s = size === 'sm' ? 'h-8 w-8 text-[11px]' : size === 'lg' ? 'h-14 w-14 text-lg' : 'h-10 w-10 text-sm'
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white ${s} ${AVATAR_COLORS[(hue ?? hueFor(name)) % AVATAR_COLORS.length]}`}
    >
      {initials(name)}
    </span>
  )
}

export function DemoBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-300/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap text-amber-200 uppercase ${className}`}
      title="Everything here is simulated. No real money moves."
    >
      <span aria-hidden="true">●</span> Demo money
    </span>
  )
}

export function Switch({
  checked,
  onChange,
  label,
  icon,
  hideLabelOnMobile,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  icon?: ReactNode
  hideLabelOnMobile?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
        checked ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-100' : 'border-white/10 bg-white/5 text-muted hover:text-white'
      }`}
      title={label}
    >
      {icon}
      <span className={hideLabelOnMobile ? 'sr-only sm:not-sr-only' : ''}>{label}</span>
      <span
        aria-hidden="true"
        className={`relative h-4 w-7 rounded-full transition-colors ${checked ? 'bg-indigo-400' : 'bg-ink-500'}`}
      >
        <span
          className={`absolute top-0.5 left-0 h-3 w-3 rounded-full bg-white transition-transform motion-reduce:transition-none ${checked ? 'translate-x-3.5' : 'translate-x-0.5'}`}
        />
      </span>
    </button>
  )
}

export function Card({ title, action, children, className = '', id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section aria-labelledby={id} className={`min-w-0 rounded-2xl border border-white/[0.07] bg-ink-850/80 p-4 shadow-lg shadow-black/20 sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && (
            <h2 id={id} className="text-sm font-semibold text-slate-100">
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={`animate-spin motion-reduce:animate-none ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-white/[0.06] motion-reduce:animate-none ${className}`} />
}

export function EmptyState({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-dashed border-white/10 p-4 text-sm text-muted">
      <Icon name="info" className="h-4 w-4" /> {text}
    </p>
  )
}

export function timeAgo(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 0) return 'soon'
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return `${d} d ago`
}
