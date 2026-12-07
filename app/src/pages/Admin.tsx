import { useState } from 'react'
import { fetchAdminShops, type AdminShop } from '../lib/admin'
import { countryOf } from '../lib/country'
import { useLoad } from '../lib/data'
import { fmtDate, initials } from '../lib/format'
import { BackHeader, Card, Empty, ErrorNote, Loading, Pills } from '../components/ui'
import { SearchIcon } from '../components/Icons'

type Filter = 'all' | 'active' | 'quiet' | 'new'

const DAY = 86400000
const since = (d: string | null) => (d ? (Date.now() - new Date(d).getTime()) / DAY : Infinity)

function lastActive(s: AdminShop) {
  const times = [s.last_order_at, s.last_sign_in_at].filter(Boolean) as string[]
  if (!times.length) return null
  return times.sort().at(-1)!
}

function activeLabel(d: string | null) {
  const n = since(d)
  if (n === Infinity) return 'Never'
  if (n < 1) return 'Today'
  if (n < 2) return 'Yesterday'
  if (n < 30) return `${Math.floor(n)} days ago`
  return fmtDate(d)
}

export default function Admin() {
  const { data, error, loading, reload } = useLoad(fetchAdminShops, [])
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')

  if (loading && !data) return <Loading />
  if (error || !data)
    return (
      <div className="mx-auto max-w-3xl">
        <BackHeader title="Owner view" to="/settings" />
        <ErrorNote message={error ?? 'Could not load tailors'} onRetry={reload} />
      </div>
    )

  const total = data.length
  const setUp = data.filter((s) => s.onboarded_at).length
  const active = data.filter((s) => s.orders_30d > 0).length
  const newThisMonth = data.filter((s) => since(s.signed_up_at) <= 30).length

  const term = q.trim().toLowerCase()
  const rows = data
    .filter((s) =>
      filter === 'active'
        ? s.orders_30d > 0
        : filter === 'quiet'
          ? s.orders_30d === 0
          : filter === 'new'
            ? since(s.signed_up_at) <= 30
            : true,
    )
    .filter((s) => !term || s.shop_name.toLowerCase().includes(term) || s.email.toLowerCase().includes(term))

  const stats = [
    { label: 'Tailors', value: total },
    { label: 'Finished setup', value: setUp },
    { label: 'Made orders (30 days)', value: active },
    { label: 'Joined (30 days)', value: newThisMonth },
  ]

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <BackHeader title="Owner view" to="/settings" />
      <p className="m-0 -mt-2 text-sm text-muted">
        Every shop on Tailor Desk. You see counts only, never their clients or measurements.
      </p>

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-3.5">
            <p className="m-0 text-xs text-muted">{s.label}</p>
            <p className="m-0 mt-0.5 font-display text-[26px] font-semibold">{s.value}</p>
          </Card>
        ))}
      </div>

      <label className="relative">
        <span className="sr-only">Search tailors</span>
        <SearchIcon width={18} height={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          placeholder="Search shop name or email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-12 w-full rounded-xl border border-[#DCDCE5] bg-white pl-10 pr-3 text-base outline-none focus:border-accent"
        />
      </label>

      <Pills
        label="Filter tailors"
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: `All ${total}` },
          { id: 'active', label: `Active ${active}` },
          { id: 'quiet', label: `Quiet ${total - active}` },
          { id: 'new', label: `New ${newThisMonth}` },
        ]}
      />

      <Card className="px-4 py-1">
        {rows.length === 0 && <Empty title="No tailors here" text="Try another filter or search." />}
        {rows.map((s) => {
          const c = countryOf(s.country)
          return (
            <div key={s.owner_id} className="flex gap-3 border-t border-line-soft py-3.5 first:border-0">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-sm font-bold text-accent-ink"
                aria-hidden="true"
              >
                {initials(s.shop_name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-[15px] font-semibold">{s.shop_name}</p>
                    <p className="m-0 truncate text-xs text-muted">{s.email}</p>
                  </div>
                  {!s.onboarded_at && (
                    <span className="shrink-0 rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-semibold text-warn">
                      Not set up
                    </span>
                  )}
                </div>
                <p className="m-0 mt-1.5 text-xs text-body">
                  {s.clients} client{s.clients === 1 ? '' : 's'} · {s.orders} order{s.orders === 1 ? '' : 's'}
                  {s.orders_30d > 0 && <span className="text-ok"> · {s.orders_30d} this month</span>}
                </p>
                <p className="m-0 mt-0.5 text-xs text-muted">
                  {c.name} · joined {fmtDate(s.signed_up_at)} · active {activeLabel(lastActive(s)).toLowerCase()}
                </p>
              </div>
            </div>
          )
        })}
      </Card>
    </div>
  )
}
