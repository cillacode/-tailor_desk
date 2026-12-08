import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { fetchOrders, useLoad } from '../lib/data'
import { daysUntil, dueLabel, fmtDate, isOverdue, money, orderTotals, todayISO } from '../lib/format'
import { Avatar, ButtonLink, Card, Empty, ErrorNote, Loading, StageChip } from '../components/ui'
import { ShopBadge } from '../components/Layout'
import { PlanBanner } from '../components/Plan'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export default function Dashboard() {
  const { shop } = useAuth()
  const { data: orders, error, loading, reload } = useLoad(fetchOrders, [])

  const month = todayISO().slice(0, 7)
  const list = orders ?? []
  const withTotals = list.map((o) => ({ o, t: orderTotals(o) }))
  const owing = withTotals.filter(({ t }) => t.balance > 0)
  const owed = owing.reduce((s, { t }) => s + t.balance, 0)
  const owingClients = new Set(owing.map(({ o }) => o.client_id)).size
  const received = list
    .flatMap((o) => o.payments ?? [])
    .filter((p) => p.paid_at.startsWith(month))
    .reduce((s, p) => s + Number(p.amount), 0)
  const sent = list.filter((o) => o.invoice_sent_at?.startsWith(month)).length
  const active = list.filter((o) => o.status !== 'ready' && o.status !== 'collected')
  const dueWeek = active.filter((o) => {
    const n = daysUntil(o.due_date)
    return n !== null && n <= 7
  }).length
  const ready = list.filter((o) => o.status === 'ready').length

  const dueSoon = active
    .filter((o) => o.due_date)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!))
    .slice(0, 5)
  const fittings = list
    .filter((o) => {
      const n = daysUntil(o.fitting_date)
      return n !== null && n >= 0 && n <= 7 && o.status !== 'collected'
    })
    .sort((a, b) => a.fitting_date!.localeCompare(b.fitting_date!))

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="m-0 text-[13px] text-muted">{today}</p>
          <h1 className="m-0 mt-0.5 font-display text-2xl font-semibold md:text-[28px]">
            {greeting()}
            {shop?.name ? <span className="sr-only">, {shop.name}</span> : null}
          </h1>
        </div>
        <Link to="/settings" className="flex shrink-0 flex-col items-center gap-1 md:hidden">
          <ShopBadge size={44} />
          <span className="text-[11px] font-semibold text-accent">Settings</span>
        </Link>
        <div className="hidden gap-2.5 md:flex">
          <ButtonLink to="/clients/new" variant="secondary" className="min-h-11 text-sm">
            Add client
          </ButtonLink>
          <ButtonLink to="/orders/new" className="min-h-11 text-sm">
            + New order
          </ButtonLink>
        </div>
      </header>

      {error && <ErrorNote message={error} onRetry={reload} />}
      {orders && <PlanBanner activeOrders={list.filter((o) => o.status !== 'collected').length} />}
      {loading && !orders ? (
        <Loading />
      ) : (
        <>
          <div className="grid gap-3.5 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <section className="flex flex-col gap-3.5 rounded-[20px] bg-accent p-5 text-white">
              <div>
                <p className="m-0 text-[13px] opacity-85">Money owed to you</p>
                <p className="m-0 mt-1 font-display text-[34px] font-semibold">{money(owed)}</p>
                <p className="m-0 mt-0.5 text-[13px] opacity-85">
                  Balance from {owingClients} client{owingClients === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex gap-2.5">
                <div className="flex-1 rounded-xl bg-white/15 px-3 py-2.5">
                  <p className="m-0 text-xs opacity-85">Received this month</p>
                  <p className="m-0 mt-0.5 font-semibold">{money(received)}</p>
                </div>
                <div className="flex-1 rounded-xl bg-white/15 px-3 py-2.5">
                  <p className="m-0 text-xs opacity-85">Invoices sent</p>
                  <p className="m-0 mt-0.5 font-semibold">{sent}</p>
                </div>
              </div>
            </section>
            <div className="grid grid-cols-3 gap-2.5 md:contents">
              <Stat to="/orders" n={active.length} label="In progress" />
              <Stat to="/orders" n={dueWeek} label="Due this week" />
              <Stat to="/orders?stage=ready" n={ready} label="Ready to collect" />
            </div>
          </div>

          {list.length === 0 ? (
            <Empty
              title="No orders yet"
              text="Add your first client and order. Their invoice is created for you."
              action={<ButtonLink to="/orders/new">+ New order</ButtonLink>}
            />
          ) : (
            <div className="grid items-start gap-5 md:grid-cols-[2fr_1fr]">
              <Card className="px-4 py-1.5">
                <div className="flex items-center justify-between pb-1 pt-2.5">
                  <h2 className="m-0 text-[15px] font-semibold">Due soon</h2>
                  <Link to="/orders" className="text-[13px] font-semibold text-accent">
                    See all
                  </Link>
                </div>
                {dueSoon.length === 0 && <p className="py-4 text-sm text-muted">Nothing due. Well done!</p>}
                {dueSoon.map((o) => (
                  <Link
                    key={o.id}
                    to={`/orders/${o.id}`}
                    className="flex items-center gap-3 border-b border-line-soft py-3 last:border-0"
                  >
                    <Avatar name={o.client?.name ?? '?'} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-sm font-semibold">{o.client?.name}</p>
                      <p className="m-0 mt-0.5 truncate text-xs text-muted">
                        {o.style} · {dueLabel(o)}
                      </p>
                    </div>
                    <StageChip stage={o.status} overdue={isOverdue(o)} />
                  </Link>
                ))}
              </Card>

              <Card className="flex flex-col gap-3 p-4">
                <h2 className="m-0 text-[15px] font-semibold">Fittings this week</h2>
                {fittings.length === 0 && <p className="m-0 text-sm text-muted">No fittings in the next 7 days.</p>}
                {fittings.map((o) => {
                  const d = new Date(o.fitting_date + 'T00:00:00')
                  return (
                    <Link key={o.id} to={`/orders/${o.id}`} className="flex items-center gap-3">
                      <div className="w-12 rounded-[10px] border border-line py-1.5 text-center">
                        <p className="m-0 text-[11px] uppercase text-muted">
                          {d.toLocaleDateString('en-GB', { weekday: 'short' })}
                        </p>
                        <p className="m-0 font-bold">{d.getDate()}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="m-0 truncate text-sm font-semibold">{o.client?.name}</p>
                        <p className="m-0 mt-0.5 truncate text-xs text-muted">
                          {o.style} · {fmtDate(o.fitting_date, false)}
                        </p>
                      </div>
                    </Link>
                  )
                })}
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Stat({ to, n, label }: { to: string; n: number; label: string }) {
  return (
    <Link to={to} className="rounded-[14px] border border-line bg-white p-3 md:rounded-2xl md:p-4">
      <p className="m-0 font-display text-2xl font-semibold md:text-[28px]">{n}</p>
      <p className="m-0 mt-0.5 text-xs text-muted md:text-[13px]">{label}</p>
    </Link>
  )
}
