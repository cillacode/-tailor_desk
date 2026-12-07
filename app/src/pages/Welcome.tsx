import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase, uploadFile } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { initials } from '../lib/format'
import type { Shop } from '../lib/types'
import { COUNTRIES, countryOf } from '../lib/country'
import { Button, ErrorNote, Field, Segmented, SelectField } from '../components/ui'

export const DEFAULT_SHOP_NAME = 'My Tailor Shop'

/** True when this shop still needs the welcome screen. */
export function needsWelcome(shop: Shop | null) {
  if (!shop) return false
  // Database not upgraded yet: fall back to "still has the default name"
  if (!('onboarded_at' in shop)) return shop.name === DEFAULT_SHOP_NAME
  return !shop.onboarded_at
}

type Step = 1 | 2 | 3

export default function Welcome() {
  const { shop, session, refreshShop, signOut } = useAuth()
  const nav = useNavigate()
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState(shop?.name === DEFAULT_SHOP_NAME ? '' : (shop?.name ?? ''))
  const [phone, setPhone] = useState(shop?.phone ?? '')
  const [address, setAddress] = useState(shop?.address ?? '')
  const [country, setCountry] = useState(shop?.country ?? 'NG')
  const hasCountry = Boolean(shop && 'country' in shop)
  const [logoUrl, setLogoUrl] = useState(shop?.logo_url ?? '')
  const [bankName, setBankName] = useState(shop?.bank_name ?? '')
  const [accountNumber, setAccountNumber] = useState(shop?.account_number ?? '')
  const [accountName, setAccountName] = useState(shop?.account_name ?? '')
  const [unit, setUnit] = useState<'in' | 'cm'>(shop?.unit ?? 'in')
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canMarkDone = Boolean(shop && 'onboarded_at' in shop)

  async function save(patch: Partial<Shop>) {
    if (!session) return false
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('shops').update(patch).eq('owner_id', session.user.id)
    setBusy(false)
    if (error) {
      setError(error.message)
      return false
    }
    return true
  }

  async function onLogo(file: File | undefined) {
    if (!file || !session) return
    setUploading(true)
    setError(null)
    try {
      setLogoUrl(await uploadFile(session.user.id, 'logo', file))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setUploading(false)
    }
  }

  async function submitShop(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Please enter your shop name.')
    const patch: Partial<Shop> = { name: name.trim(), phone: phone.trim(), address: address.trim(), logo_url: logoUrl }
    if (hasCountry) Object.assign(patch, { country, currency: countryOf(country).currency })
    if (await save(patch)) setStep(2)
  }

  async function submitPayments(e: FormEvent) {
    e.preventDefault()
    const patch: Partial<Shop> = {
      bank_name: bankName.trim(),
      account_number: accountNumber.trim(),
      account_name: accountName.trim(),
      unit,
    }
    if (canMarkDone) patch.onboarded_at = new Date().toISOString()
    if (await save(patch)) setStep(3)
  }

  async function finish(to: string) {
    await refreshShop()
    nav(to, { replace: true })
  }

  const shopName = name.trim() || 'Your shop'

  return (
    <div className="flex min-h-dvh items-start justify-center bg-canvas px-5 py-8 md:items-center">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/icon-192.png" alt="" width={32} height={32} className="rounded-lg" />
            <span className="font-display text-lg font-semibold">Tailor Desk</span>
          </div>
          {step < 3 && (
            <span className="text-sm text-muted" aria-live="polite">
              Step {step} of 2
            </span>
          )}
        </div>

        {step < 3 && (
          <div className="mb-5 flex gap-1.5" aria-hidden="true">
            <span className="h-1.5 flex-1 rounded-full bg-accent" />
            <span className={`h-1.5 flex-1 rounded-full ${step >= 2 ? 'bg-accent' : 'bg-line'}`} />
          </div>
        )}

        {error && (
          <div className="mb-4">
            <ErrorNote message={error} />
          </div>
        )}

        {step === 1 && (
          <form onSubmit={submitShop} className="flex flex-col gap-4">
            <div>
              <h1 className="m-0 font-display text-[26px] font-semibold">Welcome! Let’s set up your shop</h1>
              <p className="m-0 mt-1.5 text-[15px] text-muted">
                These details appear on every invoice you send to clients.
              </p>
            </div>

            <div className="flex flex-col gap-4 rounded-[18px] border border-line bg-white p-4">
              <div className="flex items-center gap-3.5">
                {logoUrl ? (
                  <img src={logoUrl} alt="Shop logo" className="h-16 w-16 rounded-[14px] object-cover" />
                ) : (
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-[14px] bg-accent font-display text-xl font-bold text-white"
                    aria-hidden="true"
                  >
                    {initials(shopName)}
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <label className="cursor-pointer self-start rounded-[10px] border border-line px-3 py-2 text-[13px] font-semibold text-accent">
                    {uploading ? 'Uploading…' : logoUrl ? 'Change logo' : 'Upload logo'}
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => onLogo(e.target.files?.[0])} />
                  </label>
                  <span className="text-xs text-muted">Optional. You can add it later.</span>
                </div>
              </div>
              <Field
                label="Shop name"
                placeholder="e.g. House of Kayy"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {hasCountry && (
                <SelectField label="Country" value={country} onChange={(e) => setCountry(e.target.value)}>
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.currency})
                    </option>
                  ))}
                </SelectField>
              )}
              <Field
                label="Shop phone"
                type="tel"
                inputMode="tel"
                placeholder="0803 000 0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Field
                label="Shop address"
                placeholder="e.g. Shop B12, Apo Market, Abuja"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={busy || uploading}>
              {busy ? 'Saving…' : 'Continue'}
            </Button>
            <button type="button" onClick={signOut} className="py-1 text-sm font-semibold text-muted">
              Sign out
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={submitPayments} className="flex flex-col gap-4">
            <div>
              <h1 className="m-0 font-display text-[26px] font-semibold">How do clients pay you?</h1>
              <p className="m-0 mt-1.5 text-[15px] text-muted">
                Your bank details are printed on invoices so clients can pay by transfer.
              </p>
            </div>

            <div className="flex flex-col gap-4 rounded-[18px] border border-line bg-white p-4">
              <Field label="Bank name" placeholder="e.g. GTBank" value={bankName} onChange={(e) => setBankName(e.target.value)} />
              <Field
                label="Account number"
                inputMode="numeric"
                placeholder="10 digits"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, ''))}
              />
              <Field
                label="Account name"
                placeholder={shopName}
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
              />
              <div className="flex flex-col gap-1.5 text-xs font-semibold text-body">
                I take measurements in
                <Segmented
                  label="Measurement unit"
                  value={unit}
                  onChange={setUnit}
                  options={[
                    { id: 'in', label: 'Inches' },
                    { id: 'cm', label: 'Centimetres' },
                  ]}
                />
              </div>
            </div>

            <Button type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Finish setup'}
            </Button>
            <div className="flex justify-between">
              <button type="button" onClick={() => setStep(1)} className="py-1 text-sm font-semibold text-muted">
                Back
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!canMarkDone || (await save({ onboarded_at: new Date().toISOString() }))) setStep(3)
                }}
                className="py-1 text-sm font-semibold text-muted"
              >
                Skip, I’ll add this later
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-ok-soft text-ok" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </div>
            <div>
              <h1 className="m-0 font-display text-[26px] font-semibold">{shopName} is ready</h1>
              <p className="m-0 mt-1.5 text-[15px] text-muted">
                Add your first client and their measurements, then create an order to send the invoice on WhatsApp.
              </p>
            </div>
            <Button onClick={() => finish('/clients/new')}>Add my first client</Button>
            <Button variant="secondary" onClick={() => finish('/')}>
              Go to dashboard
            </Button>
            <p className="m-0 text-xs text-muted">You can change any of this later in Settings.</p>
          </div>
        )}
      </div>
    </div>
  )
}
