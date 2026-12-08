import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { fetchClient } from '../lib/data'
import type { Client } from '../lib/types'
import { ActionBar, BackHeader, Button, Card, ErrorNote, Field, Loading, Segmented, TextArea } from '../components/ui'

const blank = { name: '', phone: '', email: '', address: '', gender: 'female' as Client['gender'], notes: '' }

export default function ClientForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const [form, setForm] = useState(blank)
  const [loading, setLoading] = useState(Boolean(id))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    fetchClient(id)
      .then((c) =>
        setForm({ name: c.name, phone: c.phone, email: c.email, address: c.address, gender: c.gender, notes: c.notes }),
      )
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [id])

  const set = <K extends keyof typeof blank>(k: K, v: (typeof blank)[K]) => setForm((f) => ({ ...f, [k]: v }))

  async function save(e?: FormEvent) {
    e?.preventDefault()
    if (!form.name.trim()) {
      setError('Please enter the client’s name.')
      return
    }
    setBusy(true)
    setError(null)
    const payload = { ...form, name: form.name.trim(), phone: form.phone.trim() }
    const res = id
      ? await supabase.from('clients').update(payload).eq('id', id).select('id').single()
      : await supabase.from('clients').insert(payload).select('id').single()
    setBusy(false)
    if (res.error) {
      setError(res.error.message)
      return
    }
    const newId = res.data.id as string
    // Coming from "new order"? Go back there with this client picked.
    const back = params.get('return')
    // From a new order: take measurements first, then come back to the order
    if (back === 'order') nav(`/clients/${newId}/measurements?first=1&return=order`, { replace: true })
    else if (id) nav(`/clients/${newId}`, { replace: true })
    else nav(`/clients/${newId}/measurements?first=1`, { replace: true })
  }

  if (loading) return <Loading />

  return (
    <form onSubmit={save} className="mx-auto flex max-w-3xl flex-col gap-4">
      <BackHeader title={id ? 'Edit client' : 'New client'} />
      {error && <ErrorNote message={error} />}
      <Card className="flex flex-col gap-3.5 p-4">
        <Field label="Full name" required autoFocus={!id} value={form.name} onChange={(e) => set('name', e.target.value)} />
        <Field
          label="Phone (WhatsApp)"
          type="tel"
          inputMode="tel"
          placeholder="0803 000 0000"
          value={form.phone}
          onChange={(e) => set('phone', e.target.value)}
        />
        <div className="flex flex-col gap-1.5 text-xs font-semibold text-body">
          Measurement set
          <Segmented
            label="Measurement set"
            value={form.gender}
            onChange={(v) => set('gender', v)}
            options={[
              { id: 'female', label: 'Female' },
              { id: 'male', label: 'Male' },
            ]}
          />
        </div>
        <Field label="Email (optional)" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
        <Field label="Address (optional)" value={form.address} onChange={(e) => set('address', e.target.value)} />
        <TextArea
          label="Notes (optional)"
          rows={3}
          placeholder="e.g. likes a loose fit on the arms"
          value={form.notes}
          onChange={(e) => set('notes', e.target.value)}
        />
      </Card>
      <ActionBar>
        <Button type="submit" disabled={busy}>
          {busy
            ? 'Saving…'
            : id
              ? 'Save changes'
              : params.get('return') === 'order'
                ? 'Save & add measurements'
                : 'Save & add measurements'}
        </Button>
      </ActionBar>
    </form>
  )
}
