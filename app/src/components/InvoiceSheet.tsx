import { forwardRef } from 'react'
import { fmtDate, initials, invoiceNo, money, orderTotals, paymentStatus } from '../lib/format'
import type { Order, Shop } from '../lib/types'
import { usePlan } from '../lib/plan'

const methodLabel = { transfer: 'transfer', cash: 'cash', pos: 'POS' } as const

/**
 * The invoice itself. Used on screen and rendered off-screen at a fixed
 * width to make the PDF / image that is sent on WhatsApp.
 */
const InvoiceSheet = forwardRef<HTMLDivElement, { order: Order; shop: Shop | null; fixedWidth?: boolean }>(
  function InvoiceSheet({ order, shop, fixedWidth }, ref) {
    const t = orderTotals(order)
    const status = paymentStatus(t.total, t.paid)
    const c = order.client
    const { isPro } = usePlan()
    const hasBank = Boolean(shop?.bank_name || shop?.account_number)
    // Cost lines (fabric, sewing…) are private unless the shop chooses to show them
    const showItems = Boolean(shop?.invoice_show_items)

    return (
      <div
        ref={ref}
        className="flex flex-col gap-4 rounded-2xl bg-white p-5 text-ink shadow-[0_1px_3px_rgba(20,20,40,.08)] md:p-8"
        style={fixedWidth ? { width: 640, padding: 36, borderRadius: 0, boxShadow: 'none' } : undefined}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {shop?.logo_url ? (
              <img src={shop.logo_url} alt="" crossOrigin="anonymous" className="h-11 w-11 rounded-[10px] object-cover" />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-accent font-display font-bold text-white">
                {initials(shop?.name ?? '')}
              </div>
            )}
            <div>
              <p className="m-0 text-[15px] font-bold">{shop?.name}</p>
              <p className="m-0 mt-0.5 text-[11px] text-muted">
                {[shop?.address, shop?.phone].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <span
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              status === 'Paid' ? 'bg-ok-soft text-ok' : status === 'Part paid' ? 'bg-accent-soft text-accent-ink' : 'bg-danger-soft text-danger'
            }`}
          >
            {status}
          </span>
        </div>

        <div className="flex items-end justify-between gap-3">
          <p className="m-0 font-display text-[26px] font-semibold tracking-wide text-accent">INVOICE</p>
          <div className="text-right text-xs text-body">
            <p className="m-0">No. {invoiceNo(shop, order.invoice_no)}</p>
            <p className="m-0 mt-0.5">Issued {fmtDate(order.created_at)}</p>
            {order.due_date && <p className="m-0 mt-0.5">Due {fmtDate(order.due_date)}</p>}
          </div>
        </div>

        <div className="rounded-[10px] bg-canvas px-3 py-2.5">
          <p className="m-0 text-[10px] font-semibold uppercase tracking-wider text-muted">Bill to</p>
          <p className="m-0 mt-1 text-sm font-semibold">{c?.name}</p>
          <p className="m-0 mt-0.5 text-xs text-body">{[c?.phone, c?.address].filter(Boolean).join(' · ')}</p>
        </div>

        <div>
          <div className="flex justify-between gap-3 border-b border-line pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
            <span>Item</span>
            <span>Amount</span>
          </div>
          <div className="flex items-start justify-between gap-3 border-b border-[#F1F1F5] py-2 text-[13px]">
            <span className="min-w-0">
              <span className="block font-semibold">
                {order.style}
                {order.quantity > 1 ? ` × ${order.quantity}` : ''}
              </span>
              {order.fabric && <span className="block text-[11px] text-muted">{order.fabric}</span>}
            </span>
            {!showItems && <span className="whitespace-nowrap font-semibold">{money(t.subtotal)}</span>}
          </div>
          {showItems &&
            (order.order_items ?? []).map((i) => (
              <div key={i.id ?? i.label} className="flex justify-between gap-3 border-b border-[#F1F1F5] py-1.5 pl-3 text-[13px]">
                <span className="min-w-0">{i.label}</span>
                <span className="whitespace-nowrap font-medium">{money(i.amount)}</span>
              </div>
            ))}
        </div>

        <div className="text-[13px]">
          <Row label="Subtotal" value={money(t.subtotal)} />
          {t.discount > 0 && <Row label="Discount" value={`− ${money(t.discount)}`} />}
          <div className="flex justify-between pt-1.5 text-sm font-bold">
            <span>Total</span>
            <span>{money(t.total)}</span>
          </div>
          {(order.payments ?? []).map((p) => (
            <Row
              key={p.id}
              label={`Paid · ${fmtDate(p.paid_at, false)} (${methodLabel[p.method]})`}
              value={`− ${money(p.amount)}`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-accent-soft px-3.5 py-3">
          <span className="text-[13px] font-semibold text-accent-ink">Balance due</span>
          <span className="font-display text-2xl font-bold text-accent-ink">{money(t.balance)}</span>
        </div>

        {(hasBank || order.notes || shop?.footer_note) && (
          <div className="flex flex-col gap-0.5 border-t border-dashed border-[#DCDCE5] pt-3">
            {hasBank && (
              <>
                <p className="m-0 text-[10px] font-semibold uppercase tracking-wider text-muted">Pay by bank transfer</p>
                <p className="m-0 text-[13px]">
                  {shop?.bank_name} · {shop?.account_number}
                </p>
                {shop?.account_name && <p className="m-0 text-[13px]">Account name: {shop.account_name}</p>}
              </>
            )}
            {order.notes && <p className="m-0 mt-1.5 text-xs text-body">{order.notes}</p>}
            {shop?.footer_note && <p className="m-0 mt-1 text-xs text-muted">{shop.footer_note}</p>}
          </div>
        )}
        {!isPro && (
          <p className="m-0 mt-3 text-center text-[10px] text-muted">Sent with Tailor Desk · tailorsdesk.netlify.app</p>
        )}
      </div>
    )
  },
)

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-0.5">
      <span className="text-muted">{label}</span>
      <span className="whitespace-nowrap">{value}</span>
    </div>
  )
}

export default InvoiceSheet
