import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { ExpensesNotSetUp, fetchCategories, pct } from '../lib/expenses'
import { SUGGESTED_CATEGORIES, type ExpenseCategory } from '../lib/types'
import { ActionBar, BackHeader, Button, Card, ErrorNote, Loading, cx } from '../components/ui'
import { CloseIcon } from '../components/Icons'
import ExpensesSetupNote from '../components/ExpensesSetupNote'

interface Row {
  key: string
  id?: string
  name: string
  percent: string
}

const toRow = (c: Pick<ExpenseCategory, 'name' | 'default_percent'> & { id?: string }): Row => ({
  key: crypto.randomUUID(),
  id: c.id,
  name: c.name,
  percent: pct(c.default_percent),
})

export default function ExpenseCategories() {
  const nav = useNavigate()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [original, setOriginal] = useState<ExpenseCategory[]>([])
  const [notSetUp, setNotSetUp] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchCategories()
      .then((cats) => {
        setOriginal(cats)
        setRows(cats.length ? cats.map(toRow) : SUGGESTED_CATEGORIES.map(toRow))
      })
      .catch((e) => (e instanceof ExpensesNotSetUp ? setNotSetUp(true) : setError(e.message)))
  }, [])

  if (notSetUp)
    return (
      <div className="mx-auto max-w-3xl">
        <BackHeader title="Your expense split" to="/expenses" />
        <ExpensesSetupNote />
      </div>
    )
  if (!rows) return error ? <ErrorNote message={error} /> : <Loading />

  const total = rows.reduce((s, r) => s + (Number(r.percent) || 0), 0)
  const left = Math.round((100 - total) * 100) / 100
  const over = left < 0
  const set = (key: string, patch: Partial<Row>) => setRows((rs) => rs!.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  async function save() {
    if (over) return setError('Your categories add up to more than 100%.')
    const clean = rows!.filter((r) => r.name.trim())
    setBusy(true)
    setError(null)
    try {
      const keep = new Set(clean.filter((r) => r.id).map((r) => r.id))
      const removed = original.filter((c) => !keep.has(c.id)).map((c) => c.id)
      if (removed.length) {
        const { error } = await supabase.from('expense_categories').delete().in('id', removed)
        if (error) throw error
      }
      for (const [i, r] of clean.entries()) {
        const data = { name: r.name.trim(), default_percent: Number(r.percent) || 0, position: i }
        const { error } = r.id
          ? await supabase.from('expense_categories').update(data).eq('id', r.id)
          : await supabase.from('expense_categories').insert(data)
        if (error) throw error
      }
      nav('/expenses', { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <BackHeader title="Your expense split" to="/expenses" />
      <p className="m-0 text-sm text-muted">
        Your usual split of each order’s price. New orders start with these percentages, and you can change them for any
        single order.
      </p>
      {original.length === 0 && (
        <p className="m-0 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          We’ve filled in a suggested split to start. Change the names and percentages to match your shop.
        </p>
      )}
      {error && <ErrorNote message={error} />}

      <Card className="flex flex-col gap-2.5 p-4">
        <div className="flex text-xs font-semibold text-muted">
          <span className="flex-1">Category</span>
          <span className="w-24 text-right">% of order</span>
          <span className="w-9" />
        </div>
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-2">
            <input
              aria-label="Category name"
              placeholder="e.g. Transport"
              value={r.name}
              onChange={(e) => set(r.key, { name: e.target.value })}
              className="h-12 min-w-0 flex-1 rounded-xl border border-[#DCDCE5] px-3 text-base font-medium outline-none focus:border-accent"
            />
            <div className="relative w-24 shrink-0">
              <input
                aria-label={`${r.name || 'Category'} percent`}
                inputMode="decimal"
                value={r.percent}
                onChange={(e) => set(r.key, { percent: e.target.value.replace(/[^0-9.]/g, '') })}
                className="h-12 w-full rounded-xl border border-[#DCDCE5] pl-3 pr-7 text-right text-base font-medium outline-none focus:border-accent"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">%</span>
            </div>
            <button
              type="button"
              aria-label={`Remove ${r.name || 'category'}`}
              onClick={() => setRows((rs) => rs!.filter((x) => x.key !== r.key))}
              className="flex h-10 w-9 items-center justify-center text-muted"
            >
              <CloseIcon width={16} height={16} />
            </button>
          </div>
        ))}
        <Button
          variant="secondary"
          className="min-h-11 text-sm text-accent"
          onClick={() => setRows((rs) => [...rs!, { key: crypto.randomUUID(), name: '', percent: '' }])}
        >
          + Add category
        </Button>
      </Card>

      <ActionBar>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">Allocated {pct(total)}%</span>
          <span className={cx('font-semibold', over ? 'text-danger' : 'text-ink')}>
            {over ? `${pct(-left)}% too much` : `${pct(left)}% left as profit`}
          </span>
        </div>
        <Button onClick={save} disabled={busy || over}>
          {busy ? 'Saving…' : 'Save my split'}
        </Button>
      </ActionBar>
    </div>
  )
}
