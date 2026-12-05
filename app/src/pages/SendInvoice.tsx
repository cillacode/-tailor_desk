import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { fetchOrder, useLoad } from '../lib/data'
import { fillTemplate, fmtDate, invoiceNo, naira, orderTotals } from '../lib/format'
import { makeInvoiceFile, sendViaWhatsApp } from '../lib/share'
import InvoiceSheet from '../components/InvoiceSheet'
import { ActionBar, BackHeader, Button, Card, ErrorNote, Field, Loading, Segmented, TextArea } from '../components/ui'
import { ChatIcon } from '../components/Icons'

export default function SendInvoice() {
  const { id = '' } = useParams()
  const { shop } = useAuth()
  const { data: order, error, loading } = useLoad(() => fetchOrder(id), [id])
  const sheetRef = useRef<HTMLDivElement>(null)

  const [kind, setKind] = useState<'pdf' | 'image'>(shop?.send_as ?? 'pdf')
  const [phone, setPhone] = useState('')
  const [text, setText] = useState('')
  const [withBank, setWithBank] = useState(true)
  const [file, setFile] = useState<File | null>(null)
  const [making, setMaking] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)

  const no = order ? invoiceNo(shop, order.invoice_no) : ''

  // Fill the message once the order has loaded
  useEffect(() => {
    if (!order || !shop) return
    const t = orderTotals(order)
    setPhone(order.client?.phone ?? '')
    setText(
      fillTemplate(shop.wa_template, {
        client: order.client?.name.split(' ')[0] ?? '',
        invoice: no,
        shop: shop.name,
        style: order.style,
        total: naira(t.total),
        paid: naira(t.paid),
        balance: naira(t.balance),
        due: fmtDate(order.due_date),
      }),
    )
  }, [order, shop, no])

  // Make the file ahead of time so tapping "send" opens WhatsApp straight away
  useEffect(() => {
    if (!order) return
    let cancelled = false
    setMaking(true)
    setFile(null)
    const go = async () => {
      await document.fonts?.ready
      if (!sheetRef.current || cancelled) return
      try {
        const name = `${no}-${order.client?.name ?? 'invoice'}`.replace(/\s+/g, '-')
        const f = await makeInvoiceFile(sheetRef.current, kind, name)
        if (!cancelled) setFile(f)
      } catch (e) {
        if (!cancelled) setSendError(e instanceof Error ? e.message : String(e))
      } finally {
        if (!cancelled) setMaking(false)
      }
    }
    go()
    return () => {
      cancelled = true
    }
  }, [order, kind, no, shop])

  if (loading && !order) return <Loading />
  if (error || !order) return <ErrorNote message={error ?? 'Order not found'} />

  const hasBank = Boolean(shop?.bank_name && shop?.account_number)
  const fullText =
    withBank && hasBank
      ? `${text}\n\nPay to: ${shop!.bank_name} · ${shop!.account_number}${shop!.account_name ? ` · ${shop!.account_name}` : ''}`
      : text

  async function send() {
    if (!file) return
    setSendError(null)
    setResult(null)
    if (!phone.replace(/\D/g, '')) return setSendError('Enter the client’s WhatsApp number.')
    try {
      const r = await sendViaWhatsApp(file, fullText, phone)
      if (r === 'cancelled') return
      await supabase.from('orders').update({ invoice_sent_at: new Date().toISOString() }).eq('id', id)
      setResult(
        r === 'shared'
          ? 'Done. Choose the client’s chat in WhatsApp if you haven’t yet. The message is also copied: paste it if WhatsApp drops it.'
          : 'WhatsApp is opening with your message. The invoice file was downloaded: attach it in the chat with the paperclip.',
      )
    } catch (e) {
      setSendError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <BackHeader title="Send invoice" to={`/orders/${id}`} />
      {sendError && <ErrorNote message={sendError} />}
      {result && <p className="m-0 rounded-xl bg-ok-soft px-4 py-3 text-sm text-ok">{result}</p>}

      <Card className="flex flex-col gap-4 p-4">
        <Field
          label={`To: ${order.client?.name ?? ''}`}
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <div className="flex flex-col gap-1.5 text-xs font-semibold text-body">
          Send as
          <Segmented
            label="Send as"
            value={kind}
            onChange={setKind}
            options={[
              { id: 'pdf', label: 'PDF' },
              { id: 'image', label: 'Image' },
            ]}
          />
        </div>
        <div className="flex items-center gap-3 rounded-[14px] border border-line p-3">
          <div className="flex h-[52px] w-11 items-center justify-center rounded-lg bg-accent-soft text-[11px] font-bold text-accent">
            {kind === 'pdf' ? 'PDF' : 'JPG'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate text-sm font-semibold">{file?.name ?? `${no}…`}</p>
            <p className="m-0 mt-0.5 text-xs text-muted">
              {making
                ? 'Preparing…'
                : file
                  ? `${Math.max(1, Math.round(file.size / 1024))} KB · ${kind === 'pdf' ? 'opens on any phone' : 'shows straight in the chat'}`
                  : ''}
            </p>
          </div>
        </div>
        <TextArea label="Message" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
        {hasBank && (
          <label className="flex min-h-11 items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={withBank}
              onChange={(e) => setWithBank(e.target.checked)}
              className="h-5 w-5 accent-accent"
            />
            Add my bank details to the message
          </label>
        )}
      </Card>

      <p className="m-0 text-xs font-semibold uppercase tracking-wider text-muted">Invoice preview</p>
      <InvoiceSheet order={order} shop={shop} />

      {/* Fixed-width copy used to make the file */}
      <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0 }}>
        <InvoiceSheet ref={sheetRef} order={order} shop={shop} fixedWidth />
      </div>

      <ActionBar>
        <Button variant="whatsapp" onClick={send} disabled={!file || making}>
          <ChatIcon /> {making ? 'Preparing invoice…' : 'Open WhatsApp & send'}
        </Button>
        <p className="m-0 text-center text-xs text-muted">The order is marked “invoice sent” once you send it.</p>
      </ActionBar>
    </div>
  )
}
