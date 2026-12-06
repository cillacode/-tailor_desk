/** Shown when the expense tables are missing in Supabase. */
export default function ExpensesSetupNote() {
  return (
    <div className="rounded-[18px] border border-line bg-white p-5 text-sm text-body">
      <p className="m-0 text-base font-semibold text-ink">Expenses need a quick database update</p>
      <p className="m-0 mt-2">
        In Supabase, open <b>SQL Editor → New query</b>, paste the contents of{' '}
        <code>supabase/migrations/003_expenses.sql</code> and press <b>Run</b>. Then reload this page.
      </p>
    </div>
  )
}
