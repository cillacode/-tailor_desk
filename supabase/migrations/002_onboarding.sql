-- Welcome screen: remember which shops have finished setting up.
-- Run once in Supabase → SQL Editor (safe to run again).
alter table public.shops add column if not exists onboarded_at timestamptz;

-- Shops that already have their own name don't need the welcome screen again
update public.shops
set onboarded_at = now()
where onboarded_at is null and name <> 'My Tailor Shop';
