/** Shown when the Supabase keys are missing from .env.local. */
export default function Setup() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-6 py-10">
      <h1 className="m-0 font-display text-2xl font-semibold">Connect your database</h1>
      <p className="m-0 text-body">
        Tailor Desk saves your clients and invoices online with Supabase. Add your project keys to start:
      </p>
      <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-sm text-body">
        <li>Create a free project at supabase.com.</li>
        <li>Open SQL Editor, paste <code>supabase/schema.sql</code> and run it.</li>
        <li>
          Copy <code>app/.env.example</code> to <code>app/.env.local</code> and fill in the Project URL and the
          anon public key (Project Settings → API).
        </li>
        <li>Restart the app.</li>
      </ol>
    </div>
  )
}
