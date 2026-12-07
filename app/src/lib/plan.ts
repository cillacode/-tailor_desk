import { useAuth } from './auth'
import { supabase } from './supabase'
import type { Shop } from './types'

/** App-wide billing settings (one row, set by the owner in Owner view). */
export interface AppConfig {
  billing_enabled: boolean
  free_order_limit: number
  trial_days: number
  pro_price_monthly: number
  pro_price_yearly: number
  owner_whatsapp: string
  upgrade_note: string
}

/** Null when migration 005 hasn't been run: billing is treated as off. */
export async function fetchAppConfig(): Promise<AppConfig | null> {
  const { data, error } = await supabase.from('app_config').select('*').eq('id', 1).maybeSingle()
  if (error) return null
  return (data as AppConfig) ?? null
}

export function planOf(shop: Shop | null, config: AppConfig | null) {
  const billingOn = Boolean(config?.billing_enabled)
  const until = shop?.pro_until ? new Date(shop.pro_until) : null
  const proActive = Boolean(until && until.getTime() > Date.now())
  const daysLeft = until ? Math.max(0, Math.ceil((until.getTime() - Date.now()) / 86400000)) : 0
  return {
    billingOn,
    /** Pro features allowed: always true while billing is off. */
    isPro: !billingOn || proActive,
    proActive,
    daysLeft,
    proUntil: until,
    limit: config?.free_order_limit ?? 15,
    config,
  }
}

export function usePlan() {
  const { shop, config } = useAuth()
  return planOf(shop, config)
}

/** Unfinished orders count toward the free limit. */
export async function countActiveOrders() {
  const { count } = await supabase
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .neq('status', 'collected')
  return count ?? 0
}

export const isFreeLimitError = (msg: string | undefined) => Boolean(msg?.includes('FREE_LIMIT'))
