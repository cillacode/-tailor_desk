import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Client, Measurement, Order } from './types'

export const ORDER_SELECT = '*, client:clients(*), order_items(*), payments(*)'

function sortOrder(o: Order): Order {
  return {
    ...o,
    order_items: [...(o.order_items ?? [])].sort((a, b) => a.position - b.position),
    payments: [...(o.payments ?? [])].sort((a, b) => a.paid_at.localeCompare(b.paid_at)),
  }
}

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

export async function fetchOrders(): Promise<Order[]> {
  const rows = must(
    await supabase.from('orders').select(ORDER_SELECT).order('created_at', { ascending: false }),
  ) as Order[]
  return rows.map(sortOrder)
}

export async function fetchOrder(id: string): Promise<Order> {
  return sortOrder(must(await supabase.from('orders').select(ORDER_SELECT).eq('id', id).single()) as Order)
}

export async function fetchClients(): Promise<Client[]> {
  return must(await supabase.from('clients').select('*').order('name')) as Client[]
}

export async function fetchClient(id: string): Promise<Client> {
  return must(await supabase.from('clients').select('*').eq('id', id).single()) as Client
}

export async function fetchMeasurements(clientId: string): Promise<Measurement[]> {
  return must(
    await supabase
      .from('measurements')
      .select('*')
      .eq('client_id', clientId)
      .order('taken_at', { ascending: false })
      .order('created_at', { ascending: false }),
  ) as Measurement[]
}

/** Small loader hook: runs fn on mount / when deps change, exposes reload. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await run())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [run])

  useEffect(() => {
    reload()
  }, [reload])

  return { data, error, loading, reload, setData }
}
