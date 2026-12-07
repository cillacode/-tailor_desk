-- 004: each shop picks its country and currency, plus a private owner view
-- for whoever runs Tailor Desk. Safe to run more than once.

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
