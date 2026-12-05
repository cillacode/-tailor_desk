import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { Button, Field, Segmented } from '../components/ui'

type Mode = 'signin' | 'signup' | 'reset'

export default function Login() {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) setNote('Check your email and tap the link to confirm your account, then sign in.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + '/settings',
        })
        if (error) throw error
        setNote('If that email has an account, a reset link is on its way.')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(
        /rate limit/i.test(msg)
          ? 'Too many emails sent in the last hour. Please wait a while and try again.'
          : /not confirmed/i.test(msg)
            ? 'Please confirm your email first: open the link we sent to your inbox.'
            : /invalid login/i.test(msg)
              ? 'Wrong email or password.'
              : msg,
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <img src="/icon-192.png" alt="" width={64} height={64} className="rounded-2xl" />
          <h1 className="m-0 font-display text-[28px] font-semibold">Tailor Desk</h1>
          <p className="m-0 text-sm text-muted">Clients, measurements and invoices in one place.</p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4 rounded-[18px] border border-line bg-white p-5">
          {mode !== 'reset' && (
            <Segmented
              label="Sign in or create account"
              value={mode}
              onChange={(m) => {
                setMode(m)
                setError(null)
                setNote(null)
              }}
              options={[
                { id: 'signin', label: 'Sign in' },
                { id: 'signup', label: 'Create account' },
              ]}
            />
          )}
          {mode === 'reset' && <h2 className="m-0 text-base font-semibold">Reset your password</h2>}

          <Field
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {mode !== 'reset' && (
            <Field
              label="Password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint={mode === 'signup' ? 'At least 6 characters' : undefined}
            />
          )}

          {error && (
            <p className="m-0 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          {note && <p className="m-0 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent-ink">{note}</p>}

          <Button type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
          </Button>

          <button
            type="button"
            className="text-sm font-semibold text-accent"
            onClick={() => {
              setMode(mode === 'reset' ? 'signin' : 'reset')
              setError(null)
              setNote(null)
            }}
          >
            {mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}
          </button>
        </form>
      </div>
    </div>
  )
}
