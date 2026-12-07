import type { Order, Shop } from './types'
import { formatMoney, shopDialCode } from './country'

/** Amount in the shop's currency, e.g. ₦55,000 or GH₵550. */
export const money = (n: number) => formatMoney(n)

/** Parse "55,000" / "₦55000" style input into a number. */
export const toAmount = (v: string | number) =>
  Number(String(v).replace(/[^0-9.]/g, '')) || 0

export const fmtDate = (d: string | null | undefined, withYear = true) => {
  if (!d) return ''
  const date = new Date(d.length === 10 ? d + 'T00:00:00' : d)
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  })
}

export const todayISO = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

/** Whole days from today until the date (negative = past). */
export const daysUntil = (d: string | null) => {
  if (!d) return null
  const target = new Date(d + 'T00:00:00').getTime()
  const now = new Date(todayISO() + 'T00:00:00').getTime()
  return Math.round((target - now) / 86400000)
}

export const dueLabel = (o: Pick<Order, 'due_date' | 'status'>) => {
  const n = daysUntil(o.due_date)
  if (n === null) return 'No due date'
  if (o.status === 'collected') return 'Collected'
  if (n < 0) return `Overdue ${-n} day${n === -1 ? '' : 's'}`
  if (n === 0) return 'Due today'
  if (n === 1) return 'Due tomorrow'
  return 'Due ' + fmtDate(o.due_date, false)
}

export const isOverdue = (o: Pick<Order, 'due_date' | 'status'>) => {
  const n = daysUntil(o.due_date)
  return n !== null && n < 0 && o.status !== 'collected' && o.status !== 'ready'
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('') || '?'

export function orderTotals(o: Order) {
  const subtotal = (o.order_items ?? []).reduce((s, i) => s + Number(i.amount || 0), 0)
  const discount = Number(o.discount || 0)
  const total = Math.max(0, subtotal - discount)
  const paid = (o.payments ?? []).reduce((s, p) => s + Number(p.amount || 0), 0)
  const balance = Math.max(0, total - paid)
  return { subtotal, discount, total, paid, balance }
}

export const invoiceNo = (shop: Pick<Shop, 'invoice_prefix'> | null, n: number) =>
  (shop?.invoice_prefix ?? 'INV-') + String(n).padStart(4, '0')

/**
 * Local numbers → international digits for WhatsApp, using the shop's country.
 * Nigeria: 0803… → 234803…; Ghana: 024… → 23324…; "+44 7…" stays as typed.
 */
export function waPhone(phone: string, dial = shopDialCode()) {
  const t = phone.trim()
  let d = t.replace(/\D/g, '')
  if (!d) return d
  if (t.startsWith('+')) return d
  if (d.startsWith('00')) return d.slice(2)
  if (d.startsWith('0')) return dial + d.replace(/^0+/, '')
  if (d.startsWith(dial) && d.length > 10) return d
  return dial + d
}

export function fillTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m)
}

export const paymentStatus = (total: number, paid: number) =>
  paid <= 0 ? 'Unpaid' : paid >= total ? 'Paid' : 'Part paid'
