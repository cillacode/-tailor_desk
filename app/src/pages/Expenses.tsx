import { useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchOrders, useLoad } from '../lib/data'
import { ExpensesNotSetUp, fetchAllocations, fetchCategories, pct, shareOf } from '../lib/expenses'
import { money, orderTotals } from '../lib/format'
import { ButtonLink, Card, Empty, ErrorNote, Loading, PageTitle, cx } from '../components/ui'
import { BackIcon } from '../components/Icons'
import ExpensesSetupNote from '../components/ExpensesSetupNote'

async function load() {
  try {
    const [orders, cats, allocs] = await Promise.all([fetchOrders(), fetchCategories(), fetchAllocations()])
    return { orders, cats, allocs, notSetUp: false }
  } catch (e) {
    if (e instanceof ExpensesNotSetUp) return { orders: [], cats: [], allocs: [], notSetUp: true }
    throw e
  }
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

export default function Expenses() {
  const { data, error, loading, reload } = useLoad(load, [])
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))

  if (loading && !data) return <Loading />
  if (error || !data) return <ErrorNote message={error ?? 'Could not load expenses'} onRetry={reload} />
  if (data.notSetUp)
    return (
      <div className="flex flex-col gap-4">
        <PageTitle>Expenses</PageTitle>
        <ExpensesSetupNote />
      </div>
    )

  const key = monthKey(month)
  const catName = new Map(data.cats.map((c) => [c.id, c.name]))
  const orders = data.orders.filter((o) => monthKey(new Date(o.created_at)) === key)

  const byCategory = new Map<string, number>()
  let orderValue = 0
  let splitValue = 0
  let allocatedValue = 0
  const rows = orders.map((o) => {
    const total = orderTotals(o).total
    const paid = orderTotals(o).paid
    const lines = data.allocs.filter((a) => a.order_id === o.id)
    const usedPct = lines.reduce((s, a) => s + a.percent, 0)
    orderValue += total
    if (lines.length) {
      splitValue += total
      for (const a of lines) {
        const name = (a.category_id && catName.get(a.category_id)) || a.name
        const amt = shareOf(total, a.percent)
        byCategory.set(name, (byCategory.get(name) ?? 0) + amt)
        allocatedValue += amt
      }
    }
    return { o, total, paid, usedPct, split: lines.length > 0 }
  })
  const notSplit = orderValue - splitValue
  const profit = splitValue - allocatedValue
  const categories = [...byCategory.entries()].sort((a, b) => b[1] - a[1])
  const biggest = Math.max(1, ...categories.map(([, v]) => v))

  const label = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const isThisMonth = key === monthKey(new Date())
  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        action={
          <Link
            to="/expenses/categories"
            className="flex h-11 items-center rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-accent"
          >
            My split
          </Link>
        }
      >
        Expenses
      </PageTitle>

      <div className="flex items-center justify-between rounded-[14px] border border-line bg-white p-1.5">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => shift(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-canvas"
        >
          <BackIcon width={18} height={18} />
        </button>
        <span className="text-[15px] font-semibold">{label}</span>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => shift(1)}
          disabled={isThisMonth}
          className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-canvas disabled:opacity-30"
        >
          <BackIcon width={18} height={18} className="rotate-180" />
        </button>
      </div>

      {data.cats.length === 0 && (
        <div className="flex flex-col gap-2 rounded-[18px] bg-accent-soft p-4 text-sm text-accent-ink">
          <p className="m-0 font-semibold">Set your usual split first</p>
          <p className="m-0">
            Decide what share of every order goes to rent, savings, electricity and so on. Each order then starts with
            it.
          </p>
          <ButtonLink to="/expenses/categories" className="mt-1 self-start min-h-11 text-sm">
            Set up my split
          </ButtonLink>
        </div>
      )}

      <div className="grid items-start gap-4 md:grid-cols-[1fr_1.2fr]">
        <Card className="flex flex-col gap-3 p-4">
          <div>
            <p className="m-0 text-[13px] text-muted">Orders this month</p>
            <p className="m-0 mt-0.5 font-display text-[28px] font-semibold">{money(orderValue)}</p>
          </div>
          {categories.length === 0 ? (
            <p className="m-0 text-sm text-muted">No orders split yet for {label}.</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {categories.map(([name, value]) => (
                <div key={name} className="flex flex-col gap-1">
                  <div className="flex justify-between text-sm">
                    <span>{name}</span>
                    <span className="font-semibold">{money(value)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-line-soft" aria-hidden="true">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${(value / biggest) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {(splitValue > 0 || notSplit > 0) && (
          <div className="flex flex-col gap-1 border-t border-line-soft pt-3 text-sm">
            {splitValue > 0 && (
              <div className="flex justify-between">
                <span className="text-muted">Left over (profit)</span>
                <span className="font-semibold text-ok">{money(profit)}</span>
              </div>
            )}
            {notSplit > 0 && (
              <div className="flex justify-between">
                <span className="text-muted">Not split yet</span>
                <span className="font-semibold">{money(notSplit)}</span>
              </div>
            )}
          </div>
          )}
        </Card>

        <Card className="px-4 py-1.5">
          <h2 className="m-0 mb-1 mt-2.5 text-[15px] font-semibold">Orders</h2>
          {rows.length === 0 && (
            <Empty title="No orders this month" text="Orders you create show up here so you can split their price." />
          )}
          {rows.map(({ o, total, paid, usedPct, split }) => (
            <Link
              key={o.id}
              to={`/orders/${o.id}/split`}
              className="flex flex-col gap-2 border-t border-line-soft py-3 first-of-type:border-0"
            >
              <div className="flex justify-between gap-3">
                <div className="min-w-0">
                  <p className="m-0 truncate text-sm font-semibold">{o.client?.name}</p>
                  <p className="m-0 mt-0.5 truncate text-xs text-muted">{o.style}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="m-0 text-sm font-semibold">{money(total)}</p>
                  <p className="m-0 mt-0.5 text-xs text-muted">paid {money(paid)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line-soft" aria-hidden="true">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, usedPct)}%` }} />
                </div>
                <span className={cx('w-24 text-right text-xs font-semibold', split ? 'text-body' : 'text-accent')}>
                  {split ? `${pct(usedPct)}% split` : 'Split now →'}
                </span>
              </div>
            </Link>
          ))}
        </Card>
      </div>
    </div>
  )
}
