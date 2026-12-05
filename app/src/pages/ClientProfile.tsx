import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { fetchClient, fetchMeasurements, ORDER_SELECT, useLoad } from '../lib/data'
import { fmtDate, naira, orderTotals, paymentStatus } from '../lib/format'
import { MEASUREMENT_FIELDS, type Order } from '../lib/types'
import { openWhatsAppText } from '../lib/share'
import { ActionBar, Avatar, BackHeader, ButtonLink, Card, ErrorNote, Loading } from '../components/ui'
import { ChatIcon, PhoneIcon, TrashIcon } from '../components/Icons'

async function loadProfile(id: string) {
  const [client, measurements, ordersRes] = await Promise.all([
    fetchClient(id),
    fetchMeasurements(id),
    supabase.from('orders').select(ORDER_SELECT).eq('client_id', id).order('created_at', { ascending: false }),
  ])
  if (ordersRes.error) throw new Error(ordersRes.error.message)
  return { client, measurements, orders: ordersRes.data as Order[] }
}

export default function ClientProfile() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { data, error, loading, reload } = useLoad(() => loadProfile(id), [id])
  const [showHistory, setShowHistory] = useState(false)

  if (loading && !data) return <Loading />
  if (error || !data) return <ErrorNote message={error ?? 'Client not found'} onRetry={reload} />

  const { client, measurements, orders } = data
  const current = measurements[0]
  const fields = MEASUREMENT_FIELDS[client.gender]
  const extra = current ? Object.keys(current.values).filter((k) => !fields.includes(k)) : []

  async function remove() {
    if (
      !window.confirm(
        `Delete ${client.name}? This permanently removes their measurements, orders and invoices and cannot be undone.`,
      )
    )
      return
    const { error } = await supabase.from('clients').delete().eq('id', id)
    if (error) window.alert(error.message)
    else nav('/clients', { replace: true })
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <BackHeader
        title="Client"
        to="/clients"
        right={
          <Link
            to={`/clients/${id}/edit`}
            className="flex h-11 items-center rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-accent"
          >
            Edit
          </Link>
        }
      />

      <section className="flex items-center gap-3.5">
        <Avatar name={client.name} size={64} />
        <div className="min-w-0">
          <h1 className="m-0 truncate font-display text-[22px] font-semibold">{client.name}</h1>
          <p className="m-0 mt-0.5 text-[13px] text-muted">
            {[client.phone, client.address].filter(Boolean).join(' · ') || 'No contact details'}
          </p>
          <p className="m-0 mt-0.5 text-[13px] text-muted">
            Client since {new Date(client.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          </p>
        </div>
      </section>

      {client.phone && (
        <div className="flex gap-2.5">
          <a href={`tel:${client.phone.replace(/\s/g, '')}`} className="action-tile">
            <PhoneIcon width={20} height={20} />
            Call
          </a>
          <button
            type="button"
            className="action-tile"
            onClick={() => openWhatsAppText(client.phone, `Hello ${client.name.split(' ')[0]}, `)}
          >
            <ChatIcon width={20} height={20} />
            WhatsApp
          </button>
        </div>
      )}

      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="m-0 text-[15px] font-semibold">Measurements</h2>
            <p className="m-0 mt-0.5 text-xs text-muted">
              {current ? `Taken ${fmtDate(current.taken_at)} · ${current.unit === 'cm' ? 'cm' : 'inches'}` : 'None yet'}
            </p>
          </div>
          <Link
            to={`/clients/${id}/measurements`}
            className="flex h-10 items-center rounded-[10px] border border-line px-3 text-[13px] font-semibold text-accent"
          >
            {current ? 'Update' : 'Add'}
          </Link>
        </div>
        {current && (
          <>
            <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
              {[...fields, ...extra]
                .filter((k) => current.values[k])
                .map((k) => (
                  <div key={k} className="rounded-[10px] bg-canvas px-2.5 py-2">
                    <p className="m-0 text-[11px] text-muted">{k}</p>
                    <p className="m-0 mt-0.5 text-base font-semibold">{current.values[k]}</p>
                  </div>
                ))}
            </div>
            {current.notes && (
              <p className="m-0 rounded-[10px] bg-[#FFFBEB] px-3 py-2.5 text-[13px] text-body">{current.notes}</p>
            )}
          </>
        )}
        {client.notes && <p className="m-0 text-[13px] text-body">Note: {client.notes}</p>}
        {measurements.length > 1 && (
          <button
            type="button"
            className="self-start text-[13px] font-semibold text-accent"
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? 'Hide' : 'View'} previous measurements ({measurements.length - 1})
          </button>
        )}
        {showHistory &&
          measurements.slice(1).map((m) => (
            <div key={m.id} className="rounded-[10px] border border-line-soft p-3 text-[13px]">
              <p className="m-0 mb-1 font-semibold">{fmtDate(m.taken_at)}</p>
              <p className="m-0 text-muted">
                {Object.entries(m.values)
                  .filter(([, v]) => v)
                  .map(([k, v]) => `${k} ${v}`)
                  .join(' · ')}
              </p>
            </div>
          ))}
      </Card>

      <Card className="px-4 py-1.5">
        <h2 className="m-0 mb-1 mt-2.5 text-[15px] font-semibold">Orders</h2>
        {orders.length === 0 && <p className="m-0 py-3 text-sm text-muted">No orders yet.</p>}
        {orders.map((o) => {
          const t = orderTotals(o)
          const st = paymentStatus(t.total, t.paid)
          return (
            <Link
              key={o.id}
              to={`/orders/${o.id}`}
              className="flex items-center justify-between gap-3 border-t border-line-soft py-3"
            >
              <div className="min-w-0">
                <p className="m-0 truncate text-sm font-semibold">{o.style}</p>
                <p className="m-0 mt-0.5 text-xs text-muted">{fmtDate(o.created_at)}</p>
              </div>
              <div className="text-right">
                <p className="m-0 text-sm font-semibold">{naira(t.total)}</p>
                <p className={`m-0 mt-0.5 text-xs font-semibold ${t.balance > 0 ? 'text-danger' : 'text-ok'}`}>
                  {t.balance > 0 ? `${naira(t.balance)} owed` : st}
                </p>
              </div>
            </Link>
          )
        })}
      </Card>

      <button
        type="button"
        onClick={remove}
        className="flex items-center justify-center gap-2 self-center py-2 text-sm font-semibold text-danger"
      >
        <TrashIcon width={18} height={18} /> Delete client
      </button>

      <ActionBar>
        <ButtonLink to={`/orders/new?client=${id}`}>New order for {client.name.split(' ')[0]}</ButtonLink>
      </ActionBar>
    </div>
  )
}
