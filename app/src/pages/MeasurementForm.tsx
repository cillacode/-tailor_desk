import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { fetchClient, fetchMeasurements } from '../lib/data'
import { todayISO } from '../lib/format'
import { MEASUREMENT_FIELDS, type Client } from '../lib/types'
import { ActionBar, BackHeader, Button, Card, ErrorNote, Field, Loading, TextArea } from '../components/ui'

export default function MeasurementForm() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { shop } = useAuth()
  const [client, setClient] = useState<Client | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [extraName, setExtraName] = useState('')
  const [notes, setNotes] = useState('')
  const [date, setDate] = useState(todayISO())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const unit = shop?.unit ?? 'in'

  useEffect(() => {
    Promise.all([fetchClient(id), fetchMeasurements(id)])
      .then(([c, ms]) => {
        setClient(c)
        // Start from the latest measurements so only changes need typing
        if (ms[0]) {
          setValues(ms[0].values)
          setNotes(ms[0].notes)
        }
      })
      .catch((e) => setError(e.message))
  }, [id])

  if (!client && !error) return <Loading />
  if (!client) return <ErrorNote message={error!} />

  const fields = [
    ...MEASUREMENT_FIELDS[client.gender],
    ...Object.keys(values).filter((k) => !MEASUREMENT_FIELDS[client.gender].includes(k)),
  ]

  // Came here while creating an order: carry on to the order after measurements
  const forOrder = params.get('return') === 'order'
  const next = forOrder ? `/orders/new?client=${id}` : `/clients/${id}`

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== ''))
    const { error } = await supabase
      .from('measurements')
      .insert({ client_id: id, values: clean, unit, notes, taken_at: date })
    setBusy(false)
    if (error) setError(error.message)
    else nav(next, { replace: true })
  }

  function addField() {
    const name = extraName.trim()
    if (!name || name in values) return
    setValues((v) => ({ ...v, [name]: '' }))
    setExtraName('')
  }

  return (
    <form onSubmit={save} className="mx-auto flex max-w-3xl flex-col gap-4">
      <BackHeader title={`Measurements · ${client.name}`} to={`/clients/${id}`} />
      {params.get('first') && (
        <p className="m-0 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          {forOrder
            ? 'Client saved. Add their measurements, then you’ll create the order.'
            : 'Client saved. Add their measurements now, or skip and do it later.'}
        </p>
      )}
      {error && <ErrorNote message={error} />}

      <Card className="flex flex-col gap-3.5 p-4">
        <div className="flex items-end justify-between gap-3">
          <Field label="Date taken" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="flex-1" />
          <p className="m-0 pb-3 text-sm text-muted">in {unit === 'cm' ? 'cm' : 'inches'}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {fields.map((k) => (
            <Field
              key={k}
              label={k}
              inputMode="decimal"
              value={values[k] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value.replace(/[^0-9.]/g, '') }))}
            />
          ))}
        </div>
        <div className="flex items-end gap-2">
          <Field
            label="Add another measurement"
            placeholder="e.g. Cap size"
            value={extraName}
            onChange={(e) => setExtraName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addField()
              }
            }}
            className="flex-1"
          />
          <Button variant="secondary" onClick={addField} className="text-accent">
            Add
          </Button>
        </div>
        <TextArea label="Fit notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Card>

      <ActionBar>
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : forOrder ? 'Save & create order' : 'Save measurements'}
        </Button>
        {params.get('first') && (
          <button type="button" className="py-1 text-sm font-semibold text-muted" onClick={() => nav(next)}>
            {forOrder ? 'Skip, create order without measurements' : 'Skip for now'}
          </button>
        )}
      </ActionBar>
    </form>
  )
}
