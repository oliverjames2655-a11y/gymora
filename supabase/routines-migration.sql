-- Exercise routines: a gym's day-wise plans, who follows which one, and what members ticked off.
-- Safe to run more than once. Changes and deletes no existing rows.
begin;

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  name text not null,
  level text not null check (level in ('beginner', 'advanced', 'pro')),
  note text not null default '',
  days jsonb not null, -- seven days, Monday first: { off, title, exercises: [{ id, name, sets, reps, rest, note }] }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workouts (
  member_id uuid not null references public.members(id) on delete cascade,
  date date not null,
  gym_id uuid not null references public.gyms(id) on delete cascade,
  done jsonb not null default '[]'::jsonb, -- ids of the exercises ticked that day
  primary key (member_id, date)
);

alter table public.members add column if not exists routine_id uuid references public.routines(id) on delete set null;
alter table public.members add column if not exists routine_assigned_on date;

create index if not exists routines_gym_idx on public.routines (gym_id);
create index if not exists workouts_gym_idx on public.workouts (gym_id, date);
create index if not exists members_routine_idx on public.members (routine_id);

-- Only the API's service role key can read or write these.
alter table public.routines enable row level security;
alter table public.workouts enable row level security;
grant select, insert, update, delete on public.routines, public.workouts to service_role;

notify pgrst, 'reload schema';
commit;
