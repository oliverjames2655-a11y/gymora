-- Gym settings, store products (photos, low/out of stock switches) and purchase history.
-- Safe to run more than once. Deletes nothing.
begin;

alter table public.gyms add column if not exists settings jsonb not null default '{}'::jsonb;

alter table public.products add column if not exists active boolean not null default true;
alter table public.products add column if not exists stock_status text not null default 'auto' check (stock_status in ('auto', 'low', 'out'));
alter table public.products add column if not exists image_version text;
alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check check (category in ('pt', 'diet', 'protein', 'gear'));

-- The product's name on the day it was bought, so a later rename does not change the history.
alter table public.orders add column if not exists product_name text;
update public.orders set product_name = products.name from public.products where products.id = orders.product_id and orders.product_name is null;

-- Photos live apart from products, so loading the store does not load every photo.
create table if not exists public.product_images (
  product_id text primary key,
  gym_id uuid not null references public.gyms(id) on delete cascade,
  image text not null
);
alter table public.product_images enable row level security;
grant select, insert, update, delete on public.product_images to service_role;

notify pgrst, 'reload schema';
commit;
