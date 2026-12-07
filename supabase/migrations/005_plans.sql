-- 005: Free and Pro plans. Everything stays switched OFF until you turn billing on
-- in the app's Owner view. Safe to run more than once.

-- 1. Each shop has Pro until this date (trial or paid). Null or past = Free plan.
alter table public.shops add column if not exists pro_until timestamptz;

-- 2. App-wide settings, one row. Every signed-in tailor can read it; only the owner can change it.
create table if not exists public.app_config (
  id int primary key default 1 check (id = 1),
  billing_enabled boolean not null default false,
  free_order_limit int not null default 15,
  trial_days int not null default 30,
  pro_price_monthly int not null default 3000,
  pro_price_yearly int not null default 30000,
  owner_whatsapp text not null default '',
  upgrade_note text not null default 'Pay by bank transfer, then send the receipt on WhatsApp. Your Pro plan is switched on the same day.'
);
insert into public.app_config (id) values (1) on conflict do nothing;

alter table public.app_config enable row level security;
drop policy if exists "anyone signed in can read" on public.app_config;
create policy "anyone signed in can read" on public.app_config for select to authenticated using (true);
drop policy if exists "owner can change" on public.app_config;
create policy "owner can change" on public.app_config for update to authenticated
  using (public.is_app_admin()) with check (public.is_app_admin());

-- 3. Tailors cannot give themselves Pro. New shops start with a free trial.
--    The owner (Owner view) and the Supabase SQL Editor (no signed-in user) can change it.
create or replace function public.protect_pro_until()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.pro_until := now() + make_interval(days => (select trial_days from public.app_config where id = 1));
  elsif new.pro_until is distinct from old.pro_until
        and auth.uid() is not null and not public.is_app_admin() then
    new.pro_until := old.pro_until;
  end if;
  return new;
end $$;
drop trigger if exists shops_protect_pro_until on public.shops;
create trigger shops_protect_pro_until before insert or update on public.shops
  for each row execute function public.protect_pro_until();

-- 4. Turning billing ON gives every shop without Pro a fresh trial, so nobody is cut off overnight.
create or replace function public.billing_switched_on()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.billing_enabled and not old.billing_enabled then
    update public.shops
       set pro_until = now() + make_interval(days => new.trial_days)
     where pro_until is null or pro_until < now() + make_interval(days => new.trial_days);
  end if;
  return new;
end $$;
drop trigger if exists app_config_billing_on on public.app_config;
create trigger app_config_billing_on after update on public.app_config
  for each row execute function public.billing_switched_on();

-- 5. Free plan: limit on unfinished orders (anything not yet collected).
create or replace function public.check_free_order_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare cfg public.app_config; until timestamptz; active int;
begin
  select * into cfg from public.app_config where id = 1;
  if cfg.billing_enabled then
    select pro_until into until from public.shops where owner_id = new.owner_id;
    if until is null or until < now() then
      select count(*) into active from public.orders
       where owner_id = new.owner_id and status <> 'collected';
      if active >= cfg.free_order_limit then
        raise exception 'FREE_LIMIT: The free plan allows % unfinished orders.', cfg.free_order_limit
          using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists orders_free_limit on public.orders;
create trigger orders_free_limit before insert on public.orders
  for each row execute function public.check_free_order_limit();

-- 6. Owner tools: set a shop's Pro end date, and see it in the owner list.
create or replace function public.admin_set_pro_until(shop_owner uuid, until timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.shops set pro_until = until where owner_id = shop_owner;
end $$;
revoke all on function public.admin_set_pro_until(uuid, timestamptz) from public, anon;
grant execute on function public.admin_set_pro_until(uuid, timestamptz) to authenticated;

drop function if exists public.admin_shops();
create function public.admin_shops()
returns table (
  owner_id uuid,
  shop_name text,
  email text,
  country text,
  currency text,
  signed_up_at timestamptz,
  last_sign_in_at timestamptz,
  onboarded_at timestamptz,
  pro_until timestamptz,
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
           u.created_at, u.last_sign_in_at, s.onboarded_at, s.pro_until,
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
