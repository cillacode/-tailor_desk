import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Shop } from './types'
import { setShopRegion } from './country'

interface AuthState {
  session: Session | null
  loading: boolean
  shop: Shop | null
  refreshShop: () => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [shop, setShop] = useState<Shop | null>(null)
  const [loading, setLoading] = useState(true)

  async function loadShop(s: Session | null) {
    if (!s) {
      setShop(null)
      return
    }
    let { data } = await supabase.from('shops').select('*').maybeSingle()
    if (!data) {
      // First sign-in: create the shop profile with defaults
      await supabase
        .from('shops')
        .upsert({ owner_id: s.user.id }, { onConflict: 'owner_id', ignoreDuplicates: true })
      ;({ data } = await supabase.from('shops').select('*').maybeSingle())
    }
    const loaded = (data as Shop) ?? null
    // Money format and WhatsApp numbers follow the shop's country
    setShopRegion(loaded?.country, loaded?.currency)
    setShop(loaded)
  }

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        // Defer: Supabase calls must not run inside this callback
        setTimeout(async () => {
          await loadShop(s)
          setLoading(false)
        }, 0)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const value: AuthState = {
    session,
    loading,
    shop,
    refreshShop: () => loadShop(session),
    signOut: async () => {
      await supabase.auth.signOut()
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}
