import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { usePlan } from '../lib/plan'
import { openWhatsAppText } from '../lib/share'
import { BackHeader, Button, cx } from './ui'
import { ChatIcon } from './Icons'

const ngn = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG')

/** Small "Pro" / "Free" chip. Hidden while billing is off. */
export function PlanBadge({ className }: { className?: string }) {
  const plan = usePlan()
  if (!plan.billingOn) return null
  return (
    <span
      className={cx(
        'rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide',
        plan.proActive ? 'bg-accent text-white' : 'bg-line text-body',
        className,
      )}
    >
      {plan.proActive ? 'Pro' : 'Free'}
    </span>
  )
}

/** Explains Pro and how to pay. Used wherever a free shop hits a Pro feature. */
export function UpgradeCard({ title, reason }: { title: string; reason: string }) {
  const { shop } = useAuth()
  const { config } = usePlan()
  if (!config) return null
  const ask = () =>
    openWhatsAppText(
      config.owner_whatsapp,
      `Hello, I want to upgrade ${shop?.name ?? 'my shop'} to Tailor Desk Pro.`,
    )
  return (
    <div className="flex flex-col gap-3 rounded-[18px] border border-accent/25 bg-accent-soft p-4 text-accent-ink">
      <div>
        <p className="m-0 text-xs font-bold uppercase tracking-wider text-accent">Tailor Desk Pro</p>
        <p className="m-0 mt-1 font-display text-xl font-semibold text-ink">{title}</p>
        <p className="m-0 mt-1 text-sm">{reason}</p>
      </div>
      <ul className="m-0 flex flex-col gap-1 pl-5 text-sm">
        <li>Unlimited orders and clients</li>
        <li>Expenses split and monthly profit</li>
        <li>Invoices with only your shop’s name, no Tailor Desk line</li>
      </ul>
      <p className="m-0 text-sm">
        <span className="font-display text-2xl font-semibold text-ink">{ngn(config.pro_price_monthly)}</span> a month, or{' '}
        <span className="font-semibold text-ink">{ngn(config.pro_price_yearly)}</span> a year
      </p>
      {config.upgrade_note && <p className="m-0 whitespace-pre-line text-sm">{config.upgrade_note}</p>}
      {config.owner_whatsapp && (
        <Button variant="whatsapp" onClick={ask}>
          <ChatIcon width={18} height={18} /> Upgrade on WhatsApp
        </Button>
      )}
    </div>
  )
}

/** Dashboard strip for free shops and trials about to end. Hidden while billing is off. */
export function PlanBanner({ activeOrders }: { activeOrders: number }) {
  const plan = usePlan()
  if (!plan.billingOn) return null
  if (plan.proActive && plan.daysLeft > 7) return null
  const text = plan.proActive
    ? `Pro ends in ${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'}. Renew to keep unlimited orders and Expenses.`
    : `Free plan: ${Math.min(activeOrders, plan.limit)} of ${plan.limit} unfinished orders used.`
  return (
    <Link
      to="/settings#plan"
      className="flex items-center justify-between gap-3 rounded-[14px] border border-accent/20 bg-accent-soft px-4 py-3 text-sm text-accent-ink"
    >
      <span>{text}</span>
      <span className="shrink-0 font-semibold text-accent">Upgrade →</span>
    </Link>
  )
}

/** Wraps a Pro-only page. Free shops see the upgrade card instead. */
export function ProGate({ page, children }: { page: string; children: ReactNode }) {
  const plan = usePlan()
  if (plan.isPro) return <>{children}</>
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <BackHeader title={page} />
      <UpgradeCard
        title="Expenses is a Pro feature"
        reason="See where every order’s money goes (rent, savings, fabric) and what you really made each month."
      />
    </div>
  )
}
