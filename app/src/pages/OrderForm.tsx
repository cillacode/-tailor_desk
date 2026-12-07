import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase, uploadFile } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { fetchClients, fetchOrder } from '../lib/data'
import { money, toAmount, todayISO } from '../lib/format'
import { currencySymbol } from '../lib/country'
import { countActiveOrders, isFreeLimitError, usePlan } from '../lib/plan'
import { UpgradeCard } from '../components/Plan'
import { DEFAULT_COST_LINES, type Client, type PricePreset } from '../lib/types'
import {
  ActionBar,
  Avatar,
  BackHeader,
  Button,
  Card,
  ErrorNote,
  Field,
  Loading,
  MoneyInput,
  SelectField,
} from '../components/ui'
import { CameraIcon, CloseIcon } from '../components/Icons'

const COMMON_STYLES = [
  'Aso-ebi gown', 'Agbada set', 'Kaftan', 'Senator wear', 'Buba & sokoto', 'Iro & buba',
  'Ankara gown', 'Ankara skirt', 'Wedding dress', 'Suit', 'Shirt', 'Trousers', 'Alteration',
]

interface Line {
  key: string
  label: string
  amount: string
}

const newLine = (label = '', amount = ''): Line => ({ key: crypto.randomUUID(), label, amount })

export default function OrderForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { session } = useAuth()

  const [clients, setClients] = useState<Client[] | null>(null)
  const [presets, setPresets] = useState<PricePreset[]>([])
  const [clientId, setClientId] = useState(params.get('client') ?? '')
  const [style, setStyle] = useState('')
  const [fabric, setFabric] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [fitting, setFitting] = useState('')
  const [due, setDue] = useState('')
  const [notes, setNotes] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [lines, setLines] = useState<Line[]>(DEFAULT_COST_LINES.map((l) => newLine(l)))
  const [discount, setDiscount] = useState('')
  const [deposit, setDeposit] = useState('')
  const [depositMethod, setDepositMethod] = useState<'transfer' | 'cash' | 'pos'>('transfer')
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(!id)
  const [paid, setPaid] = useState(0)
  const plan = usePlan()
  const [limitReached, setLimitReached] = useState(false)

  // Free plan: stop before the tailor fills in a whole order that can't be saved
  useEffect(() => {
    if (id || plan.isPro) return
    countActiveOrders().then((n) => setLimitReached(n >= plan.limit))
  }, [id, plan.isPro, plan.limit])

  useEffect(() => {
    fetchClients().then(setClients).catch((e) => setError(e.message))
    supabase
      .from('price_presets')
      .select('*')
      .order('style')
      .then(({ data }) => setPresets((data as PricePreset[]) ?? []))
  }, [])

  useEffect(() => {
    if (!id) return
    fetchOrder(id)
      .then((o) => {
        setClientId(o.client_id)
        setStyle(o.style)
        setFabric(o.fabric)
        setQuantity(String(o.quantity))
        setFitting(o.fitting_date ?? '')
        setDue(o.due_date ?? '')
        setNotes(o.notes)
        setPhotoUrl(o.photo_url)
        setDiscount(o.discount ? String(Number(o.discount)) : '')
        setLines((o.order_items ?? []).map((i) => newLine(i.label, String(Number(i.amount)))))
        setPaid((o.payments ?? []).reduce((t, p) => t + Number(p.amount), 0))
        setReady(true)
      })
      .catch((e) => setError(e.message))
  }, [id])

  const subtotal = lines.reduce((s, l) => s + toAmount(l.amount), 0)
  const total = Math.max(0, subtotal - toAmount(discount))
  const balance = Math.max(0, total - (id ? paid : toAmount(deposit)))
  const client = clients?.find((c) => c.id === clientId)
  const stylePresets = presets.filter((p) => p.style.toLowerCase() === style.trim().toLowerCase())

  function applyPresets() {
    const fromPresets = stylePresets.map((p) => newLine(p.label, String(Number(p.amount))))
    setLines((ls) => [
      ...fromPresets,
      ...ls.filter((l) => !stylePresets.some((p) => p.label === l.label) && (l.label || l.amount)),
    ])
  }

  const setLine = (key: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  async function onPhoto(file: File | undefined) {
    if (!file || !session) return
    setUploading(true)
    setError(null)
    try {
      setPhotoUrl(await uploadFile(session.user.id, 'styles', file))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setUploading(false)
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!clientId) return setError('Choose the client for this order.')
    if (!style.trim()) return setError('Enter the style or garment.')
    setBusy(true)
    setError(null)
    try {
      const orderData = {
        client_id: clientId,
        style: style.trim(),
        fabric,
        quantity: Math.max(1, parseInt(quantity) || 1),
        fitting_date: fitting || null,
        due_date: due || null,
        discount: toAmount(discount),
        notes,
        photo_url: photoUrl,
      }
      let orderId = id
      if (id) {
        const { error } = await supabase.from('orders').update(orderData).eq('id', id)
        if (error) throw error
        const del = await supabase.from('order_items').delete().eq('order_id', id)
        if (del.error) throw del.error
      } else {
        const { data, error } = await supabase.from('orders').insert(orderData).select('id').single()
        if (error) throw error
        orderId = data.id as string
      }
      const items = lines
        .filter((l) => l.label.trim() && toAmount(l.amount) > 0)
        .map((l, i) => ({ order_id: orderId, label: l.label.trim(), amount: toAmount(l.amount), position: i }))
      if (items.length) {
        const { error } = await supabase.from('order_items').insert(items)
        if (error) throw error
      }
      if (!id && toAmount(deposit) > 0) {
        const { error } = await supabase
          .from('payments')
          .insert({ order_id: orderId, amount: toAmount(deposit), method: depositMethod, paid_at: todayISO() })
        if (error) throw error
      }
      nav(`/orders/${orderId}`, { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : (err as { message?: string })?.message ?? String(err)
      if (isFreeLimitError(msg)) setLimitReached(true)
      else setError(msg)
      setBusy(false)
    }
  }

  if (limitReached && !id)
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <BackHeader title="New order" />
        <UpgradeCard
          title={`You have ${plan.limit} unfinished orders`}
          reason={`The free plan holds ${plan.limit} orders at a time. Mark finished ones as Collected to free a space, or upgrade for unlimited orders.`}
        />
        <Link to="/orders" className="self-center py-2 text-sm font-semibold text-accent">
          Go to my orders
        </Link>
      </div>
    )

  if (!ready || !clients) return error ? <ErrorNote message={error} /> : <Loading />

  return (
    <form onSubmit={save} className="mx-auto flex max-w-3xl flex-col gap-3.5">
      <BackHeader title={id ? 'Edit order' : 'New order'} />
      {error && <ErrorNote message={error} />}

      <Card className="flex flex-col gap-3 p-4">
        <h2 className="m-0 text-[15px] font-semibold">Client</h2>
        {client ? (
          <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
            <Avatar name={client.name} size={40} />
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-sm font-semibold">{client.name}</p>
              <p className="m-0 mt-0.5 truncate text-xs text-muted">{client.phone || 'No phone'}</p>
            </div>
            {!id && (
              <button type="button" className="text-[13px] font-semibold text-accent" onClick={() => setClientId('')}>
                Change
              </button>
            )}
          </div>
        ) : (
          <>
            <SelectField label="Choose a client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">Select…</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.phone ? ` · ${c.phone}` : ''}
                </option>
              ))}
            </SelectField>
            <Link to="/clients/new?return=order" className="self-start text-sm font-semibold text-accent">
              + New client
            </Link>
          </>
        )}
      </Card>

      <Card className="flex flex-col gap-3 p-4">
        <h2 className="m-0 text-[15px] font-semibold">Garment</h2>
        <Field
          label="Style"
          list="style-options"
          placeholder="e.g. Aso-ebi gown"
          value={style}
          onChange={(e) => setStyle(e.target.value)}
        />
        <datalist id="style-options">
          {[...new Set([...presets.map((p) => p.style), ...COMMON_STYLES])].map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        {stylePresets.length > 0 && (
          <button
            type="button"
            onClick={applyPresets}
            className="self-start rounded-lg bg-accent-soft px-3 py-2 text-[13px] font-semibold text-accent-ink"
          >
            Use saved prices for {style.trim()}
          </button>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Fabric" placeholder="e.g. Client’s lace" value={fabric} onChange={(e) => setFabric(e.target.value)} />
          <Field label="Quantity" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ''))} />
        </div>

        {photoUrl ? (
          <div className="relative">
            <img src={photoUrl} alt="Style reference" className="max-h-64 w-full rounded-xl object-cover" />
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => setPhotoUrl('')}
              className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90"
            >
              <CloseIcon width={18} height={18} />
            </button>
          </div>
        ) : (
          <label className="flex h-[76px] cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-[#C9C9D6] bg-[#FAFAFC] text-[13px] font-semibold text-body">
            <CameraIcon width={20} height={20} />
            {uploading ? 'Uploading…' : 'Add style or fabric photo'}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Fitting date" type="date" value={fitting} onChange={(e) => setFitting(e.target.value)} />
          <Field label="Due date" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
      </Card>

      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-[15px] font-semibold">Costs</h2>
          <span className="text-xs text-muted">in {currencySymbol()}</span>
        </div>
        {lines.map((l) => (
          <div key={l.key} className="flex items-center gap-2">
            <input
              aria-label="Cost name"
              placeholder="Cost name"
              value={l.label}
              onChange={(e) => setLine(l.key, { label: e.target.value })}
              className="h-12 min-w-0 flex-1 rounded-xl border border-transparent px-1 text-base font-medium outline-none hover:border-line focus:border-accent focus:px-3"
            />
            <MoneyInput
              label={`${l.label || 'Cost'} amount`}
              value={l.amount}
              onChange={(v) => setLine(l.key, { amount: v })}
              className="w-28 shrink-0"
            />
            <button
              type="button"
              aria-label={`Remove ${l.label || 'line'}`}
              onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
              className="flex h-10 w-8 items-center justify-center text-muted"
            >
              <CloseIcon width={16} height={16} />
            </button>
          </div>
        ))}
        <Button variant="secondary" className="min-h-11 text-sm text-accent" onClick={() => setLines((ls) => [...ls, newLine()])}>
          + Add cost line
        </Button>
        <div className="h-px bg-line-soft" />
        <div className="flex items-center gap-2">
          <span className="flex-1 text-sm font-medium">Discount</span>
          <MoneyInput label="Discount" value={discount} onChange={setDiscount} className="w-28 shrink-0" />
          <span className="w-8" />
        </div>
        {!id && (
          <>
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 text-sm font-medium">Deposit paid</span>
              <MoneyInput label="Deposit paid" value={deposit} onChange={setDeposit} className="w-28 shrink-0" />
              <span className="w-8" />
            </div>
            {toAmount(deposit) > 0 && (
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 text-sm text-muted">Paid by</span>
                <select
                  aria-label="Deposit method"
                  value={depositMethod}
                  onChange={(e) => setDepositMethod(e.target.value as typeof depositMethod)}
                  className="h-12 w-28 shrink-0 rounded-xl border border-[#DCDCE5] bg-white px-2 text-base"
                >
                  <option value="transfer">Transfer</option>
                  <option value="cash">Cash</option>
                  <option value="pos">POS</option>
                </select>
                <span className="w-8" />
              </div>
            )}
          </>
        )}
        <Field
          label="Note on invoice"
          placeholder="e.g. Balance due on collection"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Card>

      <ActionBar>
        <div className="flex items-end justify-between">
          <div>
            <p className="m-0 text-xs text-muted">Total</p>
            <p className="m-0 mt-0.5 text-[17px] font-semibold">{money(total)}</p>
          </div>
          <div className="text-right">
            <p className="m-0 text-xs text-muted">Balance due</p>
            <p className="m-0 mt-0.5 font-display text-2xl font-semibold text-accent">{money(balance)}</p>
          </div>
        </div>
        <Button type="submit" disabled={busy || uploading}>
          {busy ? 'Saving…' : id ? 'Save changes' : 'Save & create invoice'}
        </Button>
      </ActionBar>
    </form>
  )
}
