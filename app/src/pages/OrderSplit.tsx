import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fetchOrder } from '../lib/data'
import { ExpensesNotSetUp, fetchAllocations, fetchCategories, pct, saveAllocations, shareOf } from '../lib/expenses'
import { money, orderTotals } from '../lib/format'
import { currencySymbol, formatNumber } from '../lib/country'
import type { ExpenseCategory, Order, OrderAllocation } from '../lib/types'
import { ActionBar, BackHeader, Button, Card, ErrorNote, Loading, cx } from '../components/ui'
import { CloseIcon } from '../components/Icons'
import ExpensesSetupNote from '../components/ExpensesSetupNote'

interface Line {
  key: string
  category_id: string | null
  name: string
  percent: number // exact share, saved to the database
  percentText: string
  amountText: string
}

function makeLine(total: number, name: string, percent: number, category_id: string | null = null): Line {
  return {
    key: crypto.randomUUID(),
    category_id,
    name,
    percent,
    percentText: percent ? pct(percent) : '',
    amountText: percent ? String(shareOf(total, percent)) : '',
  }
}

const fromCategories = (total: number, cats: ExpenseCategory[]) =>
  cats.map((c) => makeLine(total, c.name, c.default_percent, c.id))

export default function OrderSplit() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const [order, setOrder] = useState<Order | null>(null)
  const [cats, setCats] = useState<ExpenseCategory[]>([])
  const [lines, setLines] = useState<Line[]>([])
  const [hasSaved, setHasSaved] = useState(false)
  const [notSetUp, setNotSetUp] = useState(false)
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([fetchOrder(id), fetchCategories(), fetchAllocations([id])])
      .then(([o, c, a]: [Order, ExpenseCategory[], OrderAllocation[]]) => {
        const total = orderTotals(o).total
        setOrder(o)
        setCats(c)
        setHasSaved(a.length > 0)
        setLines(a.length ? a.map((x) => makeLine(total, x.name, x.percent, x.category_id)) : fromCategories(total, c))
      })
      .catch((e) => (e instanceof ExpensesNotSetUp ? setNotSetUp(true) : setError(e.message)))
  }, [id])

  if (notSetUp)
    return (
      <div className="mx-auto max-w-3xl">
        <BackHeader title="Expense split" />
        <ExpensesSetupNote />
      </div>
    )
  if (!order) return error ? <ErrorNote message={error} /> : <Loading />

  const t = orderTotals(order)
  const total = t.total
  const allocated = lines.reduce((s, l) => s + (Number(l.amountText) || 0), 0)
  const allocatedPct = lines.reduce((s, l) => s + l.percent, 0)
  const left = total - allocated
  const leftPct = Math.round((100 - allocatedPct) * 100) / 100
  const over = left < 0 || leftPct < 0
  const filled = Math.min(100, Math.max(0, allocatedPct))

  const update = (key: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  function onPercent(l: Line, text: string) {
    const clean = text.replace(/[^0-9.]/g, '')
    const p = Number(clean) || 0
    update(l.key, { percentText: clean, percent: p, amountText: clean ? String(shareOf(total, p)) : '' })
  }

  function onAmount(l: Line, text: string) {
    const clean = text.replace(/[^0-9]/g, '')
    const a = Number(clean) || 0
    const p = total > 0 ? (a / total) * 100 : 0
    update(l.key, { amountText: clean, percent: p, percentText: clean ? pct(p) : '' })
  }

  /** Give whatever is left to one line. */
  function giveRest(l: Line) {
    if (left <= 0) return
    onAmount(l, String((Number(l.amountText) || 0) + left))
  }

  async function save() {
    if (over) return setError('You have allocated more than the order price.')
    setBusy(true)
    setError(null)
    try {
      await saveAllocations(
        id,
        lines
          .filter((l) => l.name.trim() && l.percent > 0)
          .map((l, i) => ({
            category_id: l.category_id,
            name: l.name.trim(),
            percent: Math.round(l.percent * 1000) / 1000,
            position: i,
          })),
      )
      nav(-1)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <BackHeader title="Expense split" />
      {error && <ErrorNote message={error} />}

      <Card className="flex flex-col gap-1 p-4">
        <p className="m-0 text-sm text-muted">
          {order.client?.name} · {order.style}
        </p>
        <p className="m-0 font-display text-[30px] font-semibold">{money(total)}</p>
        <p className="m-0 text-sm">
          <span className="text-muted">Paid so far </span>
          <span className="font-semibold">{money(t.paid)}</span>
          {t.balance > 0 && (
            <>
              <span className="text-muted"> · balance </span>
              <span className="font-semibold text-danger">{money(t.balance)}</span>
            </>
          )}
        </p>
      </Card>

      {total <= 0 ? (
        <p className="m-0 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          This order has no price yet. Add its costs first, then come back to split it.
        </p>
      ) : (
        <Card className="flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-[15px] font-semibold">Where the money goes</h2>
            {cats.length > 0 && hasSaved && (
              <button
                type="button"
                className="text-[13px] font-semibold text-accent"
                onClick={() => setLines(fromCategories(total, cats))}
              >
                Use my usual split
              </button>
            )}
          </div>
          {lines.map((l) => (
            <div
              key={l.key}
              onFocus={() => setActive(l.key)}
              className={cx(
                'flex flex-col gap-2 rounded-[14px] border p-3',
                active === l.key ? 'border-accent/40 bg-accent-soft/40' : 'border-line-soft',
              )}
            >
              <div className="flex items-center gap-2">
                <input
                  aria-label="Category name"
                  placeholder="Category, e.g. Transport"
                  value={l.name}
                  onChange={(e) => update(l.key, { name: e.target.value })}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 text-base font-semibold outline-none focus:border-accent focus:bg-white focus:px-2"
                />
                <button
                  type="button"
                  aria-label={`Remove ${l.name || 'line'}`}
                  onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                  className="flex h-10 w-9 shrink-0 items-center justify-center text-muted"
                >
                  <CloseIcon width={16} height={16} />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-24 shrink-0">
                  <input
                    aria-label={`${l.name || 'Category'} percent`}
                    inputMode="decimal"
                    placeholder="0"
                    value={l.percentText}
                    onChange={(e) => onPercent(l, e.target.value)}
                    className="h-12 w-full rounded-xl border border-[#DCDCE5] bg-white pl-3 pr-7 text-right text-base font-medium outline-none focus:border-accent"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">%</span>
                </div>
                <span className="text-sm text-muted" aria-hidden="true">=</span>
                <div className="relative min-w-0 flex-1">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{currencySymbol()}</span>
                  <input
                    aria-label={`${l.name || 'Category'} amount`}
                    inputMode="numeric"
                    placeholder="0"
                    value={l.amountText ? formatNumber(Number(l.amountText)) : ''}
                    onChange={(e) => onAmount(l, e.target.value)}
                    className="h-12 w-full rounded-xl border border-[#DCDCE5] bg-white pl-12 pr-3 text-right text-base font-medium outline-none focus:border-accent"
                  />
                </div>
              </div>
              {active === l.key && left > 0 && (
                <button
                  type="button"
                  onClick={() => giveRest(l)}
                  className="self-start text-[13px] font-semibold text-accent"
                >
                  + Put the remaining {money(left)} here
                </button>
              )}
            </div>
          ))}
          <Button
            variant="secondary"
            className="min-h-11 text-sm text-accent"
            onClick={() => setLines((ls) => [...ls, makeLine(total, '', 0)])}
          >
            + Add category
          </Button>
          {cats.length === 0 && (
            <p className="m-0 text-xs text-muted">
              Tip: set your usual split once in{' '}
              <Link to="/expenses/categories" className="font-semibold text-accent">
                expense categories
              </Link>{' '}
              and every order will start with it.
            </p>
          )}
        </Card>
      )}

      <ActionBar>
        <div className="flex flex-col gap-1.5">
          <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div
              className={cx('h-full rounded-full transition-all', over ? 'bg-danger' : 'bg-accent')}
              style={{ width: `${filled}%` }}
            />
          </div>
          <div className="flex items-end justify-between">
            <div>
              <p className="m-0 text-xs text-muted">Allocated</p>
              <p className="m-0 text-[15px] font-semibold">
                {money(allocated)} · {pct(allocatedPct)}%
              </p>
            </div>
            <div className="text-right" aria-live="polite">
              <p className="m-0 text-xs text-muted">{over ? 'Over by' : 'Left to allocate'}</p>
              <p className={cx('m-0 font-display text-2xl font-semibold', over ? 'text-danger' : 'text-accent')}>
                {money(Math.abs(left))} · {pct(Math.abs(leftPct))}%
              </p>
            </div>
          </div>
        </div>
        <Button onClick={save} disabled={busy || over || total <= 0}>
          {busy ? 'Saving…' : 'Save split'}
        </Button>
      </ActionBar>
    </div>
  )
}
