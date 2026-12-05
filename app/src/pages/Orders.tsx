import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchOrders, useLoad } from '../lib/data'
import { useAuth } from '../lib/auth'
import { dueLabel, invoiceNo, isOverdue, naira, orderTotals } from '../lib/format'
import { STAGES, type Stage } from '../lib/types'
import { ButtonLink, Empty, ErrorNote, Loading, PageTitle, Pills, StageBar } from '../components/ui'
import { SearchIcon } from '../components/Icons'

type Filter = 'active' | 'all' | Stage

export default function Orders() {
  const { shop } = useAuth()
  const [params, setParams] = useSearchParams()
  const filter = (params.get('stage') as Filter) || 'active'
  const [q, setQ] = useState('')
  const { data, error, loading, reload } = useLoad(fetchOrders, [])

  const term = q.trim().toLowerCase()
  const shown = (data ?? [])
    .filter((o) =>
      filter === 'all' ? true : filter === 'active' ? o.status !== 'collected' : o.status === filter,
    )
    .filter(
      (o) =>
        !term ||
        o.style.toLowerCase().includes(term) ||
        (o.client?.name ?? '').toLowerCase().includes(term) ||
        invoiceNo(shop, o.invoice_no).toLowerCase().includes(term),
    )
    .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))

  return (
    <div className="flex flex-col gap-4">
      <PageTitle action={<span className="text-[13px] text-muted">{shown.length} order{shown.length === 1 ? "" : "s"}</span>}>Orders</PageTitle>

      <label className="flex h-12 items-center gap-2.5 rounded-[14px] border border-line bg-white px-3.5 focus-within:border-accent">
        <SearchIcon width={20} height={20} className="text-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search client, style or invoice no."
          aria-label="Search orders"
          className="flex-1 border-0 bg-transparent text-[15px] outline-none"
        />
      </label>

      <Pills<Filter>
        label="Filter by stage"
        value={filter}
        onChange={(v) => setParams(v === 'active' ? {} : { stage: v }, { replace: true })}
        options={[{ id: 'active', label: 'Active' }, ...STAGES, { id: 'all', label: 'All' }]}
      />

      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data ? (
        <Loading />
      ) : data && data.length === 0 ? (
        <Empty
          title="No orders yet"
          text="Create an order to track its progress and send the invoice."
          action={<ButtonLink to="/orders/new">+ New order</ButtonLink>}
        />
      ) : (
        <div className="grid gap-2.5 md:grid-cols-2">
          {shown.length === 0 && <p className="m-0 py-6 text-center text-sm text-muted">No orders here.</p>}
          {shown.map((o) => {
            const t = orderTotals(o)
            const late = isOverdue(o)
            return (
              <Link
                key={o.id}
                to={`/orders/${o.id}`}
                className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-3.5 hover:border-[#C9C9D6]"
              >
                <div className="flex justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-[15px] font-semibold">{o.style}</p>
                    <p className="m-0 mt-0.5 truncate text-xs text-muted">
                      {o.client?.name} · {invoiceNo(shop, o.invoice_no)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`m-0 text-xs font-semibold ${late ? 'text-danger' : 'text-body'}`}>{dueLabel(o)}</p>
                    <p className="m-0 mt-0.5 text-xs text-muted">
                      {t.balance > 0 ? `${naira(t.balance)} owed` : t.total > 0 ? 'Paid' : 'No costs yet'}
                    </p>
                  </div>
                </div>
                <StageBar stage={o.status} />
                <p className="m-0 text-xs font-semibold text-body">
                  {STAGES.find((s) => s.id === o.status)?.label}
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
