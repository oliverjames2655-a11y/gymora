-- Auth upgrade for an existing GymPulse database. Safe to run again.
begin;

create table if not exists public.gym_staff (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  role text not null default 'owner' check (role in ('owner', 'desk')),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now()
);

alter table public.gym_staff enable row level security;
grant select, insert, update on public.gym_staff to service_role;

alter table public.gym_staff add column if not exists auth_user_id uuid references auth.users(id) on delete set null;
alter table public.members add column if not exists auth_user_id uuid references auth.users(id) on delete set null;
alter table public.vendor_users add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

create unique index if not exists gym_staff_auth_user_idx on public.gym_staff (auth_user_id);
create unique index if not exists members_auth_user_idx on public.members (auth_user_id);
create unique index if not exists vendor_users_auth_user_idx on public.vendor_users (auth_user_id);

notify pgrst, 'reload schema';
commit;
