import { useEffect, useState, type ReactNode } from 'react'
import { supabase, uploadFile } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { fmtDate, money, toAmount } from '../lib/format'
import { COUNTRIES, CURRENCIES, countryOf, currencySymbol } from '../lib/country'
import { useIsAppAdmin } from '../lib/admin'
import { Link, useLocation } from 'react-router-dom'
import { usePlan } from '../lib/plan'
import { PlanBadge, UpgradeCard } from '../components/Plan'
import type { PricePreset, Shop } from '../lib/types'
import { Button, Card, ErrorNote, Field, MoneyInput, PageTitle, Segmented, SelectField, TextArea } from '../components/ui'
import { ShopBadge } from '../components/Layout'
import { CloseIcon, LogoutIcon } from '../components/Icons'

type Editable = Omit<Shop, 'owner_id'>

export default function Settings() {
  const { shop, session, refreshShop, signOut } = useAuth()
  const [form, setForm] = useState<Editable | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [presets, setPresets] = useState<PricePreset[]>([])
  const [np, setNp] = useState({ style: '', label: 'Sewing', amount: '' })
  const [newPassword, setNewPassword] = useState('')
  const [pwNote, setPwNote] = useState<string | null>(null)
  const isAdmin = useIsAppAdmin()
  const plan = usePlan()
  const { hash } = useLocation()
  const ready = Boolean(form)

  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [ready, hash])

  useEffect(() => {
    if (shop) {
      const { owner_id: _ignored, ...rest } = shop
      void _ignored
      setForm(rest)
    }
  }, [shop])

  async function loadPresets() {
    const { data } = await supabase.from('price_presets').select('*').order('style')
    setPresets((data as PricePreset[]) ?? [])
  }
  useEffect(() => {
    loadPresets()
  }, [])

  if (!form) return null
  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => {
    setSaved(false)
    setForm((f) => (f ? { ...f, [k]: v } : f))
  }

  async function save() {
    setSaving(true)
    setError(null)
    const { error } = await supabase.from('shops').update(form as Editable).eq('owner_id', session!.user.id)
    setSaving(false)
    if (error) return setError(error.message)
    setSaved(true)
    refreshShop()
  }

  async function onLogo(file: File | undefined) {
    if (!file || !session) return
    try {
      set('logo_url', await uploadFile(session.user.id, 'logo', file))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function addPreset() {
    if (!np.style.trim() || !np.label.trim()) return
    const { error } = await supabase
      .from('price_presets')
      .insert({ style: np.style.trim(), label: np.label.trim(), amount: toAmount(np.amount) })
    if (error) return setError(error.message)
    setNp({ style: np.style, label: 'Sewing', amount: '' })
    loadPresets()
  }

  async function removePreset(p: PricePreset) {
    await supabase.from('price_presets').delete().eq('id', p.id)
    loadPresets()
  }

  async function changePassword() {
    setPwNote(null)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setPwNote(error ? error.message : 'Password changed.')
    if (!error) setNewPassword('')
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <PageTitle>Settings</PageTitle>
      {error && <ErrorNote message={error} />}

      {plan.billingOn && (
        <div id="plan" className="flex scroll-mt-4 flex-col gap-2">
          <p className="m-0 px-1 text-xs font-semibold uppercase tracking-wider text-muted">Plan</p>
          <Card className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="m-0 flex items-center gap-2 text-[15px] font-semibold">
                {plan.proActive ? 'Tailor Desk Pro' : 'Free plan'} <PlanBadge />
              </p>
              <p className="m-0 mt-0.5 text-sm text-muted">
                {plan.proActive
                  ? `Until ${fmtDate(plan.proUntil!.toISOString())} · ${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'} left`
                  : `Up to ${plan.limit} unfinished orders. No Expenses.`}
              </p>
            </div>
          </Card>
          {(!plan.proActive || plan.daysLeft <= 7) && (
            <UpgradeCard
              title={plan.proActive ? 'Renew Pro' : 'Upgrade to Pro'}
              reason={plan.proActive ? 'Renew before it ends to keep unlimited orders and Expenses.' : 'Grow without limits.'}
            />
          )}
        </div>
      )}

      <Section title="Shop">
        <div className="flex items-center gap-3.5">
          {form.logo_url ? (
            <img src={form.logo_url} alt="Shop logo" className="h-16 w-16 rounded-[14px] object-cover" />
          ) : (
            <ShopBadge size={64} />
          )}
          <label className="cursor-pointer rounded-[10px] border border-line px-3 py-2 text-[13px] font-semibold text-accent">
            {form.logo_url ? 'Change logo' : 'Upload logo'}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onLogo(e.target.files?.[0])} />
          </label>
          {form.logo_url && (
            <button type="button" className="text-[13px] font-semibold text-muted" onClick={() => set('logo_url', '')}>
              Remove
            </button>
          )}
        </div>
        <Field label="Shop name" value={form.name} onChange={(e) => set('name', e.target.value)} />
        <Field label="Phone" type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        <Field label="Address" value={form.address} onChange={(e) => set('address', e.target.value)} />
        {'country' in form && (
          <div className="grid grid-cols-[1.4fr_1fr] gap-2.5">
            <SelectField
              label="Country"
              value={form.country}
              onChange={(e) => {
                set('country', e.target.value)
                set('currency', countryOf(e.target.value).currency)
              }}
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </SelectField>
            <SelectField label="Currency" value={form.currency} onChange={(e) => set('currency', e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectField>
          </div>
        )}
        {'country' in form && (
          <p className="m-0 -mt-1.5 text-xs text-muted">
            Sets the money on invoices and turns local phone numbers like 0803… into WhatsApp numbers for{' '}
            {countryOf(form.country).name} (+{countryOf(form.country).dial}).
          </p>
        )}
      </Section>

      <Section title="Invoice">
        <Field
          label="Invoice number prefix"
          value={form.invoice_prefix}
          onChange={(e) => set('invoice_prefix', e.target.value)}
          hint="Invoices are numbered automatically, e.g. INV-0001"
        />
        <Field label="Footer note" value={form.footer_note} onChange={(e) => set('footer_note', e.target.value)} />
        {'invoice_show_items' in form && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
            <input
              type="checkbox"
              checked={Boolean(form.invoice_show_items)}
              onChange={(e) => set('invoice_show_items', e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
            />
            <span className="text-sm">
              <span className="block font-semibold">Show each cost on invoices</span>
              <span className="block text-xs text-muted">
                Off: clients see the garment, subtotal, discount, total, payments and balance, not your fabric or sewing
                costs.
              </span>
            </span>
          </label>
        )}
        <Field label="Bank name" value={form.bank_name} onChange={(e) => set('bank_name', e.target.value)} />
        <div className="grid grid-cols-2 gap-2.5">
          <Field
            label="Account number"
            inputMode="numeric"
            value={form.account_number}
            onChange={(e) => set('account_number', e.target.value)}
          />
          <Field label="Account name" value={form.account_name} onChange={(e) => set('account_name', e.target.value)} />
        </div>
      </Section>

      <Section title="WhatsApp">
        <div className="flex flex-col gap-1.5 text-xs font-semibold text-body">
          Send invoices as
          <Segmented
            label="Send invoices as"
            value={form.send_as}
            onChange={(v) => set('send_as', v)}
            options={[
              { id: 'pdf', label: 'PDF' },
              { id: 'image', label: 'Image' },
            ]}
          />
        </div>
        <TextArea label="Invoice message" rows={7} value={form.wa_template} onChange={(e) => set('wa_template', e.target.value)} />
        <TextArea label="“Order ready” message" rows={3} value={form.ready_template} onChange={(e) => set('ready_template', e.target.value)} />
        <p className="m-0 text-xs text-muted">
          These words are filled in for you: {'{client}'} {'{invoice}'} {'{shop}'} {'{style}'} {'{total}'} {'{paid}'}{' '}
          {'{balance}'} {'{due}'}
        </p>
      </Section>

      <Section title="Measurements">
        <Segmented
          label="Measurement unit"
          value={form.unit}
          onChange={(v) => set('unit', v)}
          options={[
            { id: 'in', label: 'Inches' },
            { id: 'cm', label: 'cm' },
          ]}
        />
      </Section>

      <div className="sticky bottom-24 z-10 md:bottom-4">
        <Button onClick={save} disabled={saving} className="w-full shadow-lg">
          {saving ? 'Saving…' : saved ? 'Saved ✓' : 'Save settings'}
        </Button>
      </div>

      <Section title="Price presets">
        <p className="m-0 text-xs text-muted">
          Save your usual prices. When you type the style on a new order, you can fill the costs in one tap.
        </p>
        {presets.map((p) => (
          <div key={p.id} className="flex items-center justify-between border-t border-line-soft pt-2 text-sm">
            <span>
              <span className="font-semibold">{p.style}</span> · {p.label}
            </span>
            <span className="flex items-center gap-1 font-semibold">
              {money(p.amount)}
              <button
                type="button"
                aria-label={`Remove ${p.style} ${p.label}`}
                onClick={() => removePreset(p)}
                className="flex h-9 w-9 items-center justify-center text-muted"
              >
                <CloseIcon width={16} height={16} />
              </button>
            </span>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-[1.4fr_1fr_1fr_auto] md:items-end">
          <Field label="Style" placeholder="e.g. Agbada set" value={np.style} onChange={(e) => setNp({ ...np, style: e.target.value })} />
          <Field label="Cost name" value={np.label} onChange={(e) => setNp({ ...np, label: e.target.value })} />
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-body">
            Amount ({currencySymbol()})
            <MoneyInput label="Preset amount" value={np.amount} onChange={(v) => setNp({ ...np, amount: v })} />
          </label>
          <Button variant="secondary" className="self-end text-accent" onClick={addPreset}>
            Add
          </Button>
        </div>
      </Section>

      <Section title="Account">
        <p className="m-0 text-sm text-muted">Signed in as {session?.user.email}</p>
        <div className="flex items-end gap-2">
          <Field
            label="New password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="flex-1"
          />
          <Button variant="secondary" onClick={changePassword} disabled={newPassword.length < 6}>
            Change
          </Button>
        </div>
        {pwNote && <p className="m-0 text-sm text-body">{pwNote}</p>}
        {isAdmin && (
          <Link
            to="/admin"
            className="flex h-12 items-center justify-center rounded-xl border border-line text-sm font-semibold text-accent hover:bg-canvas"
          >
            Owner view: all tailors
          </Link>
        )}
        <Button variant="danger" onClick={signOut}>
          <LogoutIcon width={18} height={18} /> Sign out
        </Button>
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 px-1 text-xs font-semibold uppercase tracking-wider text-muted">{title}</p>
      <Card className="flex flex-col gap-3.5 p-4">{children}</Card>
    </div>
  )
}
