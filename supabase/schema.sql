-- Tailor Desk database schema
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Every table is private to the signed-in tailor (row level security).

create extension if not exists "pgcrypto";

-- ---------- Shop profile & settings (one row per account) ----------
create table if not exists public.shops (
  owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default 'My Tailor Shop',
  phone text default '',
  address text default '',
  logo_url text default '',
  bank_name text default '',
  account_number text default '',
  account_name text default '',
  invoice_prefix text not null default 'INV-',
  footer_note text default 'Thank you for your patronage!',
  unit text not null default 'in' check (unit in ('in', 'cm')),
  send_as text not null default 'pdf' check (send_as in ('pdf', 'image')),
  wa_template text default 'Hello {client}, here is your invoice {invoice} from {shop} for your {style}.

Total: {total}
Paid: {paid}
Balance: {balance}

Thank you!',
  ready_template text default 'Hello {client}, your {style} is ready for collection at {shop}. Balance: {balance}. Thank you!',
  onboarded_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Clients ----------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  phone text default '',
  email text default '',
  address text default '',
  gender text default 'female' check (gender in ('female', 'male')),
  notes text default '',
  created_at timestamptz not null default now()
);
create index if not exists clients_owner_idx on public.clients (owner_id, name);

-- ---------- Measurements (kept as history, newest is current) ----------
create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  values jsonb not null default '{}'::jsonb,
  unit text not null default 'in',
  notes text default '',
  taken_at date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists measurements_client_idx on public.measurements (client_id, taken_at desc);

-- ---------- Orders (each order is also its invoice) ----------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  invoice_no integer,
  style text not null,
  fabric text default '',
  quantity integer not null default 1,
  status text not null default 'measured'
    check (status in ('measured', 'cutting', 'sewing', 'fitting', 'ready', 'collected')),
  fitting_date date,
  due_date date,
  discount numeric(12,2) not null default 0,
  notes text default '',
  photo_url text default '',
  invoice_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists orders_owner_idx on public.orders (owner_id, created_at desc);
create unique index if not exists orders_invoice_no_idx on public.orders (owner_id, invoice_no);

-- Give every new order the next invoice number for that tailor
create or replace function public.set_invoice_no() returns trigger
language plpgsql as $$
begin
  if new.invoice_no is null then
    perform pg_advisory_xact_lock(hashtext(new.owner_id::text));
    select coalesce(max(invoice_no), 0) + 1 into new.invoice_no
    from public.orders where owner_id = new.owner_id;
  end if;
  return new;
end $$;
drop trigger if exists orders_invoice_no on public.orders;
create trigger orders_invoice_no before insert on public.orders
  for each row execute function public.set_invoice_no();

-- ---------- Cost lines on an order ----------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  order_id uuid not null references public.orders on delete cascade,
  label text not null,
  amount numeric(12,2) not null default 0,
  position integer not null default 0
);
create index if not exists order_items_order_idx on public.order_items (order_id, position);

-- ---------- Payments (deposit, part payments, balance) ----------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  order_id uuid not null references public.orders on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'transfer' check (method in ('transfer', 'cash', 'pos')),
  paid_at date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists payments_order_idx on public.payments (order_id, paid_at);

-- ---------- Price presets ----------
create table if not exists public.price_presets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  style text not null,
  label text not null default 'Sewing',
  amount numeric(12,2) not null default 0
);

-- ---------- Row level security: each tailor sees only their own rows ----------
do $$
declare t text;
begin
  foreach t in array array['shops','clients','measurements','orders','order_items','payments','price_presets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- ---------- Storage bucket for logos & style photos ----------
insert into storage.buckets (id, name, public) values ('uploads', 'uploads', true)
on conflict (id) do nothing;

drop policy if exists "upload own files" on storage.objects;
create policy "upload own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "change own files" on storage.objects;
create policy "change own files" on storage.objects for update to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "delete own files" on storage.objects;
create policy "delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Upgrades for databases created with an older version of this file ----------
alter table public.shops add column if not exists onboarded_at timestamptz;

-- ---------- Expenses (also in migrations/003_expenses.sql) ----------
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

-- ===== Country, currency and owner view (same as migrations/004) =====

-- 1. Country and currency per shop (existing shops stay Nigeria / naira)
alter table public.shops add column if not exists country text not null default 'NG';
alter table public.shops add column if not exists currency text not null default 'NGN';

-- 2. Who may open the owner view. Nobody is in here until you add yourself (step 4).
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
drop policy if exists "see own admin row" on public.app_admins;
create policy "see own admin row" on public.app_admins
  for select using (user_id = auth.uid());

create or replace function public.is_app_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.app_admins where user_id = auth.uid()) $$;

-- 3. One row per shop with counts only. No client names, phones or measurements.
create or replace function public.admin_shops()
returns table (
  owner_id uuid,
  shop_name text,
  email text,
  country text,
  currency text,
  signed_up_at timestamptz,
  last_sign_in_at timestamptz,
  onboarded_at timestamptz,
  clients bigint,
  orders bigint,
  orders_30d bigint,
  last_order_at timestamptz
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select s.owner_id, s.name, u.email::text, s.country, s.currency,
           u.created_at, u.last_sign_in_at, s.onboarded_at,
           (select count(*) from public.clients c where c.owner_id = s.owner_id),
           (select count(*) from public.orders o where o.owner_id = s.owner_id),
           (select count(*) from public.orders o where o.owner_id = s.owner_id
              and o.created_at > now() - interval '30 days'),
           (select max(o.created_at) from public.orders o where o.owner_id = s.owner_id)
    from public.shops s
    join auth.users u on u.id = s.owner_id
    order by u.created_at desc;
end $$;

revoke all on function public.admin_shops() from public, anon;
grant execute on function public.admin_shops() to authenticated;
grant execute on function public.is_app_admin() to authenticated;

-- 4. Make yourself the owner: put your sign-in email below, remove the "--", and run this line.
-- insert into public.app_admins (user_id) select id from auth.users where email = 'YOUR-EMAIL-HERE' on conflict do nothing;

-- ===== Invoice cost lines (same as migrations/006) =====
alter table public.shops add column if not exists invoice_show_items boolean not null default false;
