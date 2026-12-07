import { useState, type FormEvent } from 'react'
import { fetchAdminShops, setShopProUntil, type AdminShop } from '../lib/admin'
import { useAuth } from '../lib/auth'
import type { AppConfig } from '../lib/plan'
import { supabase } from '../lib/supabase'
import { countryOf } from '../lib/country'
import { useLoad } from '../lib/data'
import { fmtDate, initials } from '../lib/format'
import { BackHeader, Button, Card, Empty, ErrorNote, Field, Loading, Pills, TextArea, cx } from '../components/ui'
import { SearchIcon } from '../components/Icons'

type Filter = 'all' | 'active' | 'quiet' | 'new'

const DAY = 86400000
const since = (d: string | null) => (d ? (Date.now() - new Date(d).getTime()) / DAY : Infinity)

function lastActive(s: AdminShop) {
  const times = [s.last_order_at, s.last_sign_in_at].filter(Boolean) as string[]
  if (!times.length) return null
  return times.sort().at(-1)!
}

function activeLabel(d: string | null) {
  const n = since(d)
  if (n === Infinity) return 'Never'
  if (n < 1) return 'Today'
  if (n < 2) return 'Yesterday'
  if (n < 30) return `${Math.floor(n)} days ago`
  return fmtDate(d)
}

export default function Admin() {
  const { data, error, loading, reload } = useLoad(fetchAdminShops, [])
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const [rowBusy, setRowBusy] = useState<string | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const { config } = useAuth()

  async function givePro(s: AdminShop, months: number | null) {
    const label = months === null ? 'End Pro now for' : `Add ${months === 12 ? '1 year' : `${months} month`} of Pro to`
    if (!window.confirm(`${label} ${s.shop_name}?`)) return
    setRowBusy(s.owner_id)
    setRowError(null)
    try {
      let until: Date | null = null
      if (months !== null) {
        const from = s.pro_until && new Date(s.pro_until) > new Date() ? new Date(s.pro_until) : new Date()
        until = new Date(from)
        until.setMonth(until.getMonth() + months)
      }
      await setShopProUntil(s.owner_id, until)
      reload()
    } catch (e) {
      setRowError(e instanceof Error ? e.message : String(e))
    } finally {
      setRowBusy(null)
    }
  }

  if (loading && !data) return <Loading />
  if (error || !data)
    return (
      <div className="mx-auto max-w-3xl">
        <BackHeader title="Owner view" to="/settings" />
        <ErrorNote message={error ?? 'Could not load tailors'} onRetry={reload} />
      </div>
    )

  const total = data.length
  const setUp = data.filter((s) => s.onboarded_at).length
  const active = data.filter((s) => s.orders_30d > 0).length
  const newThisMonth = data.filter((s) => since(s.signed_up_at) <= 30).length

  const term = q.trim().toLowerCase()
  const rows = data
    .filter((s) =>
      filter === 'active'
        ? s.orders_30d > 0
        : filter === 'quiet'
          ? s.orders_30d === 0
          : filter === 'new'
            ? since(s.signed_up_at) <= 30
            : true,
    )
    .filter((s) => !term || s.shop_name.toLowerCase().includes(term) || s.email.toLowerCase().includes(term))

  const stats = [
    { label: 'Tailors', value: total },
    { label: 'Finished setup', value: setUp },
    { label: 'Made orders (30 days)', value: active },
    { label: 'Joined (30 days)', value: newThisMonth },
  ]

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <BackHeader title="Owner view" to="/settings" />
      <p className="m-0 -mt-2 text-sm text-muted">
        Every shop on Tailor Desk. You see counts only, never their clients or measurements.
      </p>

      {config && <BillingSettings config={config} onSaved={reload} />}
      {rowError && <ErrorNote message={rowError} />}

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-3.5">
            <p className="m-0 text-xs text-muted">{s.label}</p>
            <p className="m-0 mt-0.5 font-display text-[26px] font-semibold">{s.value}</p>
          </Card>
        ))}
      </div>

      <label className="relative">
        <span className="sr-only">Search tailors</span>
        <SearchIcon width={18} height={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          placeholder="Search shop name or email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-12 w-full rounded-xl border border-[#DCDCE5] bg-white pl-10 pr-3 text-base outline-none focus:border-accent"
        />
      </label>

      <Pills
        label="Filter tailors"
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: `All ${total}` },
          { id: 'active', label: `Active ${active}` },
          { id: 'quiet', label: `Quiet ${total - active}` },
          { id: 'new', label: `New ${newThisMonth}` },
        ]}
      />

      <Card className="px-4 py-1">
        {rows.length === 0 && <Empty title="No tailors here" text="Try another filter or search." />}
        {rows.map((s) => {
          const c = countryOf(s.country)
          return (
            <div key={s.owner_id} className="flex gap-3 border-t border-line-soft py-3.5 first:border-0">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-sm font-bold text-accent-ink"
                aria-hidden="true"
              >
                {initials(s.shop_name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-[15px] font-semibold">{s.shop_name}</p>
                    <p className="m-0 truncate text-xs text-muted">{s.email}</p>
                  </div>
                  {!s.onboarded_at && (
                    <span className="shrink-0 rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-semibold text-warn">
                      Not set up
                    </span>
                  )}
                </div>
                <p className="m-0 mt-1.5 text-xs text-body">
                  {s.clients} client{s.clients === 1 ? '' : 's'} · {s.orders} order{s.orders === 1 ? '' : 's'}
                  {s.orders_30d > 0 && <span className="text-ok"> · {s.orders_30d} this month</span>}
                </p>
                <p className="m-0 mt-0.5 text-xs text-muted">
                  {c.name} · joined {fmtDate(s.signed_up_at)} · active {activeLabel(lastActive(s)).toLowerCase()}
                </p>
                {config && 'pro_until' in s && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {s.pro_until && new Date(s.pro_until) > new Date() ? (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">
                        PRO until {fmtDate(s.pro_until)}
                      </span>
                    ) : (
                      <span className="rounded-full bg-line px-2 py-0.5 text-[11px] font-bold text-body">FREE</span>
                    )}
                    {[
                      { label: '+1 month', months: 1 },
                      { label: '+1 year', months: 12 },
                    ].map((b) => (
                      <button
                        key={b.label}
                        type="button"
                        disabled={rowBusy === s.owner_id}
                        onClick={() => givePro(s, b.months)}
                        className="h-8 rounded-lg border border-line px-2.5 text-xs font-semibold text-accent disabled:opacity-40"
                      >
                        {b.label}
                      </button>
                    ))}
                    {s.pro_until && new Date(s.pro_until) > new Date() && (
                      <button
                        type="button"
                        disabled={rowBusy === s.owner_id}
                        onClick={() => givePro(s, null)}
                        className="h-8 rounded-lg px-2 text-xs font-semibold text-muted disabled:opacity-40"
                      >
                        End Pro
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </Card>
    </div>
  )
}

/** The owner's switch and prices for the Free / Pro plans. */
function BillingSettings({ config, onSaved }: { config: AppConfig; onSaved: () => void }) {
  const { refreshShop } = useAuth()
  const [form, setForm] = useState(config)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const set = <K extends keyof AppConfig>(k: K, v: AppConfig[K]) => {
    setNote(null)
    setForm((f) => ({ ...f, [k]: v }))
  }
  const num = (v: string) => Math.max(0, parseInt(v.replace(/[^0-9]/g, '')) || 0)

  async function save(next: AppConfig) {
    setBusy(true)
    setNote(null)
    const { error } = await supabase
      .from('app_config')
      .update({
        billing_enabled: next.billing_enabled,
        free_order_limit: Math.max(1, next.free_order_limit),
        trial_days: next.trial_days,
        pro_price_monthly: next.pro_price_monthly,
        pro_price_yearly: next.pro_price_yearly,
        owner_whatsapp: next.owner_whatsapp.trim(),
        upgrade_note: next.upgrade_note.trim(),
      })
      .eq('id', 1)
    setBusy(false)
    if (error) return setNote(error.message)
    setNote('Saved.')
    await refreshShop()
    onSaved()
  }

  function toggle() {
    const on = !form.billing_enabled
    const msg = on
      ? `Turn on Free and Pro plans? Every tailor without Pro gets a free ${form.trial_days}-day Pro trial starting today. After that, free shops are limited to ${form.free_order_limit} unfinished orders and lose Expenses.`
      : 'Turn plans off? Every tailor gets all features again and no limits apply.'
    if (!window.confirm(msg)) return
    const next = { ...form, billing_enabled: on }
    setForm(next)
    save(next)
  }

  return (
    <Card className="flex flex-col gap-3.5 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-[15px] font-semibold">Free and Pro plans</h2>
          <p className="m-0 mt-0.5 text-sm text-muted">
            {form.billing_enabled
              ? 'On. Free shops have limits and see the upgrade card.'
              : 'Off. Every tailor has all features and sees nothing about plans.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={form.billing_enabled}
          aria-label="Free and Pro plans"
          disabled={busy}
          onClick={toggle}
          className={cx(
            'relative h-8 w-14 shrink-0 rounded-full transition-colors',
            form.billing_enabled ? 'bg-accent' : 'bg-line',
          )}
        >
          <span
            className={cx(
              'absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all',
              form.billing_enabled ? 'left-7' : 'left-1',
            )}
          />
        </button>
      </div>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          save(form)
        }}
        className="flex flex-col gap-3"
      >
        <div className="grid grid-cols-2 gap-2.5">
          <Field
            label="Pro price a month (₦)"
            inputMode="numeric"
            value={String(form.pro_price_monthly)}
            onChange={(e) => set('pro_price_monthly', num(e.target.value))}
          />
          <Field
            label="Pro price a year (₦)"
            inputMode="numeric"
            value={String(form.pro_price_yearly)}
            onChange={(e) => set('pro_price_yearly', num(e.target.value))}
          />
          <Field
            label="Free plan: unfinished orders"
            inputMode="numeric"
            value={String(form.free_order_limit)}
            onChange={(e) => set('free_order_limit', num(e.target.value))}
          />
          <Field
            label="Free trial (days)"
            inputMode="numeric"
            value={String(form.trial_days)}
            onChange={(e) => set('trial_days', num(e.target.value))}
          />
        </div>
        <Field
          label="Your WhatsApp for upgrades"
          type="tel"
          placeholder="+234 803 000 0000"
          value={form.owner_whatsapp}
          onChange={(e) => set('owner_whatsapp', e.target.value)}
          hint="Start with + and the country code. Tailors tap “Upgrade on WhatsApp” to message you."
        />
        <TextArea
          label="How to pay (shown to tailors)"
          rows={3}
          value={form.upgrade_note}
          onChange={(e) => set('upgrade_note', e.target.value)}
        />
        <div className="flex items-center gap-3">
          <Button type="submit" variant="secondary" disabled={busy} className="text-accent">
            {busy ? 'Saving…' : 'Save plan settings'}
          </Button>
          {note && <span className="text-sm text-muted">{note}</span>}
        </div>
      </form>
    </Card>
  )
}
