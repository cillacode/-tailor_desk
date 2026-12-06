-- Expenses: split each order's price across your own categories
-- (electricity, savings, rent…). Run once in Supabase → SQL Editor (safe to run again).

-- Your categories and their usual share of each order
create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  default_percent numeric(7,3) not null default 0 check (default_percent >= 0 and default_percent <= 100),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists expense_categories_owner_idx on public.expense_categories (owner_id, position);

-- How one order's price is shared out. The amount is always order total × percent.
create table if not exists public.order_allocations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  order_id uuid not null references public.orders on delete cascade,
  category_id uuid references public.expense_categories on delete set null,
  name text not null,
  percent numeric(7,3) not null default 0 check (percent >= 0 and percent <= 100),
  position integer not null default 0
);
create index if not exists order_allocations_order_idx on public.order_allocations (order_id, position);
create index if not exists order_allocations_owner_idx on public.order_allocations (owner_id);

-- Private to each tailor, like clients and orders
do $$
declare t text;
begin
  foreach t in array array['expense_categories','order_allocations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;
