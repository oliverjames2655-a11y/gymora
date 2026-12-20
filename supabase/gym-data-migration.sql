-- Per-gym data: every member, payment, check-in, store item and order belongs to one gym.
-- Safe to run more than once. Deletes no rows. Existing rows are given to the live gym.
begin;

alter table public.members  add column if not exists gym_id uuid references public.gyms(id);
alter table public.payments add column if not exists gym_id uuid references public.gyms(id);
alter table public.checkins add column if not exists gym_id uuid references public.gyms(id);
alter table public.products add column if not exists gym_id uuid references public.gyms(id);
alter table public.orders   add column if not exists gym_id uuid references public.gyms(id);

-- Rows from before multi-gym belong to the live gym. (The API also treats a null gym_id as the live gym.)
update public.members  set gym_id = (select id from public.gyms where live order by created_at limit 1) where gym_id is null;
update public.payments set gym_id = (select id from public.gyms where live order by created_at limit 1) where gym_id is null;
update public.checkins set gym_id = (select id from public.gyms where live order by created_at limit 1) where gym_id is null;
update public.products set gym_id = (select id from public.gyms where live order by created_at limit 1) where gym_id is null;
update public.orders   set gym_id = (select id from public.gyms where live order by created_at limit 1) where gym_id is null;

-- A mobile number is unique inside one gym, not across all gyms (the same person can join two gyms).
alter table public.members drop constraint if exists members_phone_key;
create unique index if not exists members_gym_phone_idx on public.members (gym_id, phone);

create index if not exists members_gym_idx  on public.members (gym_id);
create index if not exists payments_gym_idx on public.payments (gym_id);
create index if not exists checkins_gym_idx on public.checkins (gym_id, at desc);
create index if not exists products_gym_idx on public.products (gym_id);
create index if not exists orders_gym_idx   on public.orders (gym_id);

notify pgrst, 'reload schema';
commit;
