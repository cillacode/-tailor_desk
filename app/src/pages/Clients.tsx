import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { fetchClients, useLoad } from '../lib/data'
import { naira, orderTotals } from '../lib/format'
import type { Client, Order } from '../lib/types'
import { Avatar, ButtonLink, Card, Empty, ErrorNote, Loading, PageTitle, Pills } from '../components/ui'
import { PlusIcon, SearchIcon } from '../components/Icons'

type Tab = 'all' | 'owing' | 'paid'

async function loadClientsWithBalances() {
  const [clients, ordersRes] = await Promise.all([
    fetchClients(),
    supabase.from('orders').select('id, client_id, discount, order_items(amount), payments(amount)'),
  ])
  if (ordersRes.error) throw new Error(ordersRes.error.message)
  const stats = new Map<string, { orders: number; owed: number }>()
  for (const o of ordersRes.data as unknown as Order[]) {
    const s = stats.get(o.client_id) ?? { orders: 0, owed: 0 }
    s.orders += 1
    s.owed += orderTotals(o).balance
    stats.set(o.client_id, s)
  }
  return clients.map((c: Client) => ({ ...c, ...(stats.get(c.id) ?? { orders: 0, owed: 0 }) }))
}

export default function Clients() {
  const { data, error, loading, reload } = useLoad(loadClientsWithBalances, [])
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab>('all')

  const term = q.trim().toLowerCase()
  const digits = term.replace(/\D/g, '')
  const shown = (data ?? []).filter((c) => {
    if (tab === 'owing' && c.owed <= 0) return false
    if (tab === 'paid' && c.owed > 0) return false
    if (!term) return true
    return c.name.toLowerCase().includes(term) || (digits.length > 0 && c.phone.replace(/\D/g, '').includes(digits))
  })

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        action={
          <ButtonLink to="/clients/new" className="min-h-11 text-sm">
            <PlusIcon width={18} height={18} /> Add client
          </ButtonLink>
        }
      >
        Clients
      </PageTitle>

      <label className="flex h-12 items-center gap-2.5 rounded-[14px] border border-line bg-white px-3.5 focus-within:border-accent">
        <SearchIcon width={20} height={20} className="text-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or phone"
          aria-label="Search clients"
          className="flex-1 border-0 bg-transparent text-[15px] outline-none"
        />
      </label>

      <Pills
        label="Filter clients"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'all', label: 'All' },
          { id: 'owing', label: 'Owing' },
          { id: 'paid', label: 'Paid up' },
        ]}
      />

      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data ? (
        <Loading />
      ) : data && data.length === 0 ? (
        <Empty
          title="No clients yet"
          text="Add a client to save their phone number and measurements."
          action={<ButtonLink to="/clients/new">Add client</ButtonLink>}
        />
      ) : (
        <Card className="overflow-hidden">
          {shown.length === 0 && <p className="m-0 px-4 py-6 text-center text-sm text-muted">No clients match.</p>}
          {shown.map((c) => (
            <Link
              key={c.id}
              to={`/clients/${c.id}`}
              className="flex items-center gap-3 border-b border-line-soft px-4 py-3 last:border-0 hover:bg-canvas"
            >
              <Avatar name={c.name} />
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-[15px] font-semibold">{c.name}</p>
                <p className="m-0 mt-0.5 truncate text-xs text-muted">
                  {c.phone || 'No phone'} · {c.orders} order{c.orders === 1 ? '' : 's'}
                </p>
              </div>
              <div className="text-right">
                <p className={`m-0 text-[13px] font-semibold ${c.owed > 0 ? 'text-danger' : 'text-ok'}`}>
                  {c.owed > 0 ? naira(c.owed) : 'Paid up'}
                </p>
                <p className="m-0 mt-0.5 text-[11px] text-muted">{c.owed > 0 ? 'balance' : 'no balance'}</p>
              </div>
            </Link>
          ))}
        </Card>
      )}
    </div>
  )
}
