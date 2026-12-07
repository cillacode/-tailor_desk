import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { fetchOrder, useLoad } from '../lib/data'
import { fillTemplate, fmtDate, invoiceNo, money, orderTotals, toAmount, todayISO } from '../lib/format'
import { currencySymbol } from '../lib/country'
import { STAGES, type Payment, type Stage } from '../lib/types'
import { downloadFile, makeInvoiceFile, openWhatsAppText } from '../lib/share'
import InvoiceSheet from '../components/InvoiceSheet'
import { ActionBar, BackHeader, Button, ButtonLink, Card, ErrorNote, Field, Loading, MoneyInput, cx } from '../components/ui'
import { BackIcon, ChatIcon, DownloadIcon, SplitIcon, TrashIcon } from '../components/Icons'

export default function OrderDetail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { shop } = useAuth()
  const { data: order, error, loading, reload, setData } = useLoad(() => fetchOrder(id), [id])
  const printRef = useRef<HTMLDivElement>(null)
  const [saving, setSaving] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState<Payment['method']>('transfer')
  const [payDate, setPayDate] = useState(todayISO())
  const [actionError, setActionError] = useState<string | null>(null)

  if (loading && !order) return <Loading />
  if (error || !order) return <ErrorNote message={error ?? 'Order not found'} onRetry={reload} />

  const t = orderTotals(order)
  const no = invoiceNo(shop, order.invoice_no)

  async function setStage(stage: Stage) {
    if (!order) return
    setData({ ...order, status: stage })
    const { error } = await supabase.from('orders').update({ status: stage }).eq('id', id)
    if (error) {
      setActionError(error.message)
      reload()
    }
  }

  async function addPayment(e: FormEvent) {
    e.preventDefault()
    const amount = toAmount(payAmount)
    if (amount <= 0) return
    setSaving(true)
    setActionError(null)
    const { error } = await supabase.from('payments').insert({ order_id: id, amount, method: payMethod, paid_at: payDate })
    setSaving(false)
    if (error) return setActionError(error.message)
    setPayOpen(false)
    setPayAmount('')
    reload()
  }

  async function removePayment(p: Payment) {
    if (!window.confirm(`Remove the ${money(p.amount)} payment from ${fmtDate(p.paid_at)}?`)) return
    const { error } = await supabase.from('payments').delete().eq('id', p.id)
    if (error) setActionError(error.message)
    else reload()
  }

  async function savePdf() {
    if (!printRef.current) return
    setPdfBusy(true)
    try {
      downloadFile(await makeInvoiceFile(printRef.current, 'pdf', `${no}-${order!.client?.name ?? ''}`.replace(/\s+/g, '-')))
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e))
    } finally {
      setPdfBusy(false)
    }
  }

  async function removeOrder() {
    if (!window.confirm(`Delete order ${no}? Its invoice and payments are removed for good. This cannot be undone.`)) return
    const { error } = await supabase.from('orders').delete().eq('id', id)
    if (error) setActionError(error.message)
    else nav('/orders', { replace: true })
  }

  function tellReady() {
    if (!order?.client?.phone) return
    const text = fillTemplate(shop?.ready_template ?? '', {
      client: order.client.name.split(' ')[0],
      style: order.style,
      shop: shop?.name ?? '',
      balance: money(t.balance),
      invoice: no,
    })
    openWhatsAppText(order.client.phone, text)
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <BackHeader
        title={`Invoice ${no}`}
        right={
          <Link
            to={`/orders/${id}/edit`}
            className="flex h-11 items-center rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-accent"
          >
            Edit
          </Link>
        }
      />
      {actionError && <ErrorNote message={actionError} />}

      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-[15px] font-semibold">Progress</h2>
          {order.due_date && <span className="text-xs text-muted">Due {fmtDate(order.due_date)}</span>}
        </div>
        <div className="grid grid-cols-3 gap-2 md:grid-cols-6" role="group" aria-label="Order stage">
          {STAGES.map((s, i) => {
            const at = STAGES.findIndex((x) => x.id === order.status)
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === order.status}
                onClick={() => setStage(s.id)}
                className={cx(
                  'h-11 rounded-xl border text-[13px] font-semibold',
                  s.id === order.status
                    ? 'border-accent bg-accent text-white'
                    : i < at
                      ? 'border-accent-soft bg-accent-soft text-accent-ink'
                      : 'border-line bg-white text-body',
                )}
              >
                {s.label}
              </button>
            )
          })}
        </div>
        {order.status === 'ready' && order.client?.phone && (
          <Button variant="secondary" onClick={tellReady} className="text-accent">
            <ChatIcon width={18} height={18} /> Tell {order.client.name.split(' ')[0]} it’s ready
          </Button>
        )}
        {order.fitting_date && <p className="m-0 text-xs text-muted">Fitting: {fmtDate(order.fitting_date)}</p>}
        {order.photo_url && (
          <a href={order.photo_url} target="_blank" rel="noreferrer">
            <img src={order.photo_url} alt="Style reference" className="max-h-48 rounded-xl object-cover" />
          </a>
        )}
      </Card>

      <InvoiceSheet order={order} shop={shop} />

      <Card className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-[15px] font-semibold">Payments</h2>
          <span className="text-[13px] text-muted">
            {money(t.paid)} of {money(t.total)}
          </span>
        </div>
        {(order.payments ?? []).map((p) => (
          <div key={p.id} className="flex items-center justify-between border-t border-line-soft pt-2 text-sm">
            <span>
              {fmtDate(p.paid_at)} · <span className="text-muted">{p.method === 'pos' ? 'POS' : p.method}</span>
            </span>
            <span className="flex items-center gap-2 font-semibold">
              {money(p.amount)}
              <button
                type="button"
                aria-label="Remove payment"
                onClick={() => removePayment(p)}
                className="flex h-9 w-9 items-center justify-center text-muted"
              >
                <TrashIcon width={16} height={16} />
              </button>
            </span>
          </div>
        ))}
        {payOpen ? (
          <form onSubmit={addPayment} className="mt-1 flex flex-col gap-2.5 rounded-xl bg-canvas p-3">
            <div className="flex items-center gap-2">
              <span className="flex-1 text-sm font-medium">Amount ({currencySymbol()})</span>
              <MoneyInput label="Payment amount" value={payAmount} onChange={setPayAmount} className="w-36" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-body">
                Method
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as Payment['method'])}
                  className="h-12 rounded-xl border border-[#DCDCE5] bg-white px-2 text-base"
                >
                  <option value="transfer">Transfer</option>
                  <option value="cash">Cash</option>
                  <option value="pos">POS</option>
                </select>
              </label>
              <Field label="Date" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setPayOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={saving || toAmount(payAmount) <= 0}>
                {saving ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </form>
        ) : (
          t.balance > 0 && (
            <Button
              variant="secondary"
              className="mt-1 text-accent"
              onClick={() => {
                setPayAmount(String(t.balance))
                setPayOpen(true)
              }}
            >
              Record payment
            </Button>
          )
        )}
      </Card>

      <Link
        to={`/orders/${id}/split`}
        className="flex items-center gap-3 rounded-[18px] border border-line bg-white p-4 hover:bg-canvas"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <SplitIcon width={20} height={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Expense split</span>
          <span className="block text-xs text-muted">Share this order’s {money(t.total)} across rent, savings and more</span>
        </span>
        <BackIcon width={18} height={18} className="rotate-180 text-muted" />
      </Link>

      <button
        type="button"
        onClick={removeOrder}
        className="flex items-center justify-center gap-2 self-center py-2 text-sm font-semibold text-danger"
      >
        <TrashIcon width={18} height={18} /> Delete order
      </button>

      {/* Off-screen copy at a fixed width, used to make the PDF */}
      <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0 }}>
        <InvoiceSheet ref={printRef} order={order} shop={shop} fixedWidth />
      </div>

      <ActionBar>
        <ButtonLink to={`/orders/${id}/send`} variant="whatsapp">
          <ChatIcon /> Send on WhatsApp
        </ButtonLink>
        <Button variant="secondary" onClick={savePdf} disabled={pdfBusy}>
          <DownloadIcon width={18} height={18} /> {pdfBusy ? 'Making PDF…' : 'Save PDF'}
        </Button>
      </ActionBar>
    </div>
  )
}
