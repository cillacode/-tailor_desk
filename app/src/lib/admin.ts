import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface AdminShop {
  owner_id: string
  shop_name: string
  email: string
  country: string
  currency: string
  signed_up_at: string
  last_sign_in_at: string | null
  onboarded_at: string | null
  /** Missing until migration 005 is run. */
  pro_until?: string | null
  clients: number
  orders: number
  orders_30d: number
  last_order_at: string | null
}

/** True only for people listed in app_admins. False if migration 004 hasn't been run. */
export function useIsAppAdmin() {
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => {
    supabase.rpc('is_app_admin').then(({ data }) => setIsAdmin(data === true))
  }, [])
  return isAdmin
}

/** Give or take away Pro for one shop. Null ends Pro now. */
export async function setShopProUntil(ownerId: string, until: Date | null) {
  const { error } = await supabase.rpc('admin_set_pro_until', {
    shop_owner: ownerId,
    until: until ? until.toISOString() : null,
  })
  if (error) throw new Error(error.message)
}

export async function fetchAdminShops() {
  const { data, error } = await supabase.rpc('admin_shops')
  if (error) {
    if (error.code === '42501') throw new Error('This page is only for the owner of Tailor Desk.')
    if (error.code === 'PGRST202' || error.code === '42883')
      throw new Error('Run supabase/migrations/004_country_and_owner_view.sql in Supabase first.')
    throw new Error(error.message)
  }
  return ((data ?? []) as AdminShop[]).map((r) => ({
    ...r,
    clients: Number(r.clients),
    orders: Number(r.orders),
    orders_30d: Number(r.orders_30d),
  }))
}
