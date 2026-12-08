-- 006: choose whether invoices list each cost (fabric, sewing, lining…).
-- Off by default: clients see the garment, subtotal, discount, total, payments and balance.
alter table public.shops add column if not exists invoice_show_items boolean not null default false;
