import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BackIcon, HomeIcon } from './Icons'
import { initials } from '../lib/format'
import { STAGES, type Stage } from '../lib/types'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'whatsapp' | 'danger'
const variants: Record<Variant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-strong',
  secondary: 'bg-white border border-line text-ink hover:bg-canvas',
  whatsapp: 'bg-wa text-wa-ink font-bold hover:brightness-95',
  danger: 'bg-white border border-line text-danger hover:bg-danger-soft',
}

export function Button({
  variant = 'primary',
  className,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] px-4 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        className,
      )}
      {...p}
    />
  )
}

export function ButtonLink({
  to,
  variant = 'primary',
  className,
  children,
}: {
  to: string
  variant?: Variant
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className={cx(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] px-4 text-[15px] font-semibold transition',
        variants[variant],
        className,
      )}
    >
      {children}
    </Link>
  )
}

const fieldBase =
  'h-12 rounded-xl border border-[#DCDCE5] bg-white px-3 text-base font-medium text-ink outline-none placeholder:text-[#76768A] focus:border-accent focus:ring-2 focus:ring-accent/20'
const fieldCls = fieldBase + ' w-full'

export function Field({
  label,
  hint,
  className,
  ...p
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className={cx('flex flex-col gap-1.5 text-xs font-semibold text-body', className)}>
      {label}
      <input className={fieldCls} {...p} />
      {hint && <span className="font-normal text-muted">{hint}</span>}
    </label>
  )
}

export function SelectField({
  label,
  children,
  className,
  ...p
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className={cx('flex flex-col gap-1.5 text-xs font-semibold text-body', className)}>
      {label}
      <select className={fieldCls} {...p}>
        {children}
      </select>
    </label>
  )
}

export function TextArea({
  label,
  className,
  ...p
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className={cx('flex flex-col gap-1.5 text-xs font-semibold text-body', className)}>
      {label}
      <textarea
        className={cx(fieldCls, 'h-auto resize-y py-3 leading-relaxed')}
        rows={4}
        {...p}
      />
    </label>
  )
}

/** Plain money input. Keeps the raw string so typing feels natural. */
export function MoneyInput({
  value,
  onChange,
  label,
  className,
}: {
  value: string
  onChange: (v: string) => void
  label: string
  className?: string
}) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      className={cx(fieldBase, 'text-right', className ?? 'w-full')}
      value={value}
      placeholder="0"
      onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ''))}
    />
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx('rounded-[18px] border border-line bg-white', className)}>{children}</section>
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent"
      style={{ width: size, height: size, fontSize: size * 0.32 }}
      aria-hidden="true"
    >
      {initials(name)}
    </div>
  )
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-4 flex items-center justify-between gap-3">
      <h1 className="m-0 font-display text-[26px] font-semibold">{children}</h1>
      {action}
    </header>
  )
}

export function BackHeader({ title, to, right }: { title: string; to?: string; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="mb-4 flex items-center gap-3">
      <button
        type="button"
        aria-label="Back"
        onClick={() => (to ? nav(to) : nav(-1))}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white"
      >
        <BackIcon width={20} height={20} />
      </button>
      <h1 className="m-0 min-w-0 flex-1 truncate text-[18px] font-semibold">{title}</h1>
      {right}
      {/* Phones have no menu on these pages: one tap back to the dashboard */}
      <Link
        to="/"
        aria-label="Home"
        className="flex h-11 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-white px-2.5 text-accent md:hidden"
      >
        <HomeIcon width={18} height={18} />
        <span className="text-[10px] font-semibold leading-none">Home</span>
      </Link>
    </header>
  )
}

const stageChip: Record<Stage, string> = {
  measured: 'bg-[#F1F1F5] text-body',
  cutting: 'bg-[#F1F1F5] text-body',
  sewing: 'bg-[#F1F1F5] text-body',
  fitting: 'bg-accent-soft text-accent-ink',
  ready: 'bg-ok-soft text-ok',
  collected: 'bg-[#F1F1F5] text-muted',
}

export function StageChip({ stage, overdue }: { stage: Stage; overdue?: boolean }) {
  const label = STAGES.find((s) => s.id === stage)?.label ?? stage
  return (
    <span
      className={cx(
        'whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold',
        overdue ? 'bg-danger-soft text-danger' : stageChip[stage],
      )}
    >
      {overdue ? 'Overdue' : label}
    </span>
  )
}

export function StageBar({ stage }: { stage: Stage }) {
  const at = STAGES.findIndex((s) => s.id === stage)
  return (
    <div className="flex gap-1" aria-label={`Stage ${at + 1} of ${STAGES.length}`}>
      {STAGES.map((s, i) => (
        <span key={s.id} className={cx('h-[5px] flex-1 rounded', i <= at ? 'bg-accent' : 'bg-line')} />
      ))}
    </div>
  )
}

export function Pills<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0" role="group" aria-label={label}>
      {options.map((o) => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.id)}
            className={cx(
              'h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold',
              on ? 'border-accent bg-accent text-white' : 'border-line bg-white text-body',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="flex rounded-xl bg-[#F1F1F5] p-1" role="group" aria-label={label}>
      {options.map((o) => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.id)}
            className={cx(
              'h-10 flex-1 rounded-[9px] px-3 text-sm font-semibold',
              on ? 'bg-white text-ink shadow-sm' : 'text-muted',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Loading() {
  return (
    <div className="flex justify-center py-16" role="status" aria-label="Loading">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-line border-t-accent" />
    </div>
  )
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl bg-danger-soft p-4 text-sm text-danger" role="alert">
      <p className="m-0 font-semibold">Something went wrong</p>
      <p className="m-0 mt-1">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 font-semibold underline">
          Try again
        </button>
      )}
    </div>
  )
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[18px] border border-dashed border-[#C9C9D6] bg-white px-6 py-10 text-center">
      <p className="m-0 font-semibold">{title}</p>
      <p className="m-0 max-w-xs text-sm text-muted">{text}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/** Bottom action bar for form/detail pages (sits beside the sidebar on laptops). */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="h-40" aria-hidden="true" />
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white px-5 pt-3.5 md:left-60">
        <div className="mx-auto flex max-w-3xl flex-col gap-2.5">{children}</div>
      </div>
    </>
  )
}

export { cx }
