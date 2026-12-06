import { supabase } from './supabase'
import type { ExpenseCategory, OrderAllocation } from './types'

/** Thrown when the expense tables haven't been created in Supabase yet. */
export class ExpensesNotSetUp extends Error {
  constructor() {
    super('expenses-not-set-up')
  }
}

function check<T>(res: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    const m = res.error.message
    if (res.error.code === '42P01' || res.error.code === 'PGRST205' || /does not exist|schema cache/i.test(m)) {
      throw new ExpensesNotSetUp()
    }
    throw new Error(m)
  }
  return res.data as T
}

export async function fetchCategories(): Promise<ExpenseCategory[]> {
  const rows = check(await supabase.from('expense_categories').select('*').order('position')) as ExpenseCategory[]
  return rows.map((c) => ({ ...c, default_percent: Number(c.default_percent) }))
}

export async function fetchAllocations(orderIds?: string[]): Promise<OrderAllocation[]> {
  let q = supabase.from('order_allocations').select('*').order('position')
  if (orderIds) q = q.in('order_id', orderIds.length ? orderIds : ['00000000-0000-0000-0000-000000000000'])
  const rows = check(await q) as OrderAllocation[]
  return rows.map((a) => ({ ...a, percent: Number(a.percent) }))
}

/** Replace an order's allocation lines. */
export async function saveAllocations(orderId: string, lines: Omit<OrderAllocation, 'id' | 'order_id'>[]) {
  check(await supabase.from('order_allocations').delete().eq('order_id', orderId))
  if (lines.length) {
    check(await supabase.from('order_allocations').insert(lines.map((l) => ({ ...l, order_id: orderId }))))
  }
}

/** Amount for a share of a total, rounded to whole naira. */
export const shareOf = (total: number, percent: number) => Math.round((total * percent) / 100)

/** Show 12.5 as "12.5", 10 as "10". */
export const pct = (n: number) => String(Math.round(n * 100) / 100)
