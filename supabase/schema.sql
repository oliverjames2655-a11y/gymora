-- GymPulse schema. Run this once in the Supabase SQL editor.
-- The Node API uses the service role key, which bypasses row level security.
-- The anon key is not given any access.

create extension if not exists pgcrypto;

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  gender text not null check (gender in ('male', 'female')),
  joined_on date not null,
  plan text not null check (plan in ('monthly', 'quarterly', 'annual')),
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  plan text not null,
  amount integer not null check (amount >= 0),
  method text not null,
  period_start date not null,
  period_end date not null,
  created_at timestamptz not null default now()
);

create table if not exists checkins (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  at timestamptz not null,
  source text not null check (source in ('qr', 'app', 'desk')),
  created_at timestamptz not null default now()
);

create table if not exists products (
  id text primary key,
  name text not null,
  category text not null check (category in ('pt', 'diet', 'protein')),
  description text not null,
  price integer not null check (price >= 0),
  unit text not null,
  emoji text not null,
  track_stock boolean not null default false,
  stock integer,
  sort_order integer not null default 0
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  product_id text not null references products(id),
  quantity integer not null check (quantity > 0),
  note text,
  status text not null check (status in ('requested', 'done', 'cancelled')),
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists payments_member_idx on payments (member_id, created_at desc);
create index if not exists checkins_member_idx on checkins (member_id, at desc);
create index if not exists checkins_at_idx on checkins (at desc);
create index if not exists orders_status_idx on orders (status, created_at desc);

alter table members enable row level security;
alter table payments enable row level security;
alter table checkins enable row level security;
alter table products enable row level security;
alter table orders enable row level security;

-- People who run the gym app (owner and front desk).
create table if not exists gym_staff (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  role text not null default 'owner' check (role in ('owner', 'desk')),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now()
);

alter table gym_staff enable row level security;
grant select, insert, update on gym_staff to service_role;

-- Vendor portal (the company selling GymPulse to gyms).

create table if not exists saas_plans (
  id text primary key,
  name text not null,
  monthly_price integer not null check (monthly_price >= 0),
  annual_price integer not null check (annual_price >= 0),
  member_limit integer,
  branch_limit integer not null default 1,
  features jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  active boolean not null default true
);

create table if not exists vendor_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  role text not null check (role in ('owner', 'admin', 'account_manager', 'support', 'viewer')),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  last_active_at timestamptz
);

create table if not exists gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  owner_name text not null,
  phone text not null,
  email text,
  branches integer not null default 1 check (branches > 0),
  status text not null check (status in ('trial', 'active', 'suspended', 'cancelled')),
  live boolean not null default false,
  account_manager_id uuid references vendor_users(id) on delete set null,
  created_at timestamptz not null default now(),
  last_active_at timestamptz,
  cancel_reason text,
  cancelled_at timestamptz,
  suspended_at timestamptz
);

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  plan text not null references saas_plans(id),
  cycle text not null check (cycle in ('trial', 'monthly', 'annual')),
  price integer not null check (price >= 0),
  starts_on date not null,
  ends_on date not null,
  status text not null check (status in ('active', 'ended', 'changed', 'cancelled', 'void')),
  created_by uuid references vendor_users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists vendor_invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  gym_id uuid not null references gyms(id) on delete cascade,
  subscription_id uuid references subscriptions(id) on delete set null,
  amount integer not null check (amount >= 0),
  status text not null check (status in ('due', 'paid', 'void')),
  issued_on date not null,
  due_on date not null,
  paid_on date,
  method text
);

create table if not exists gym_stats (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  month text not null,
  members integer not null default 0,
  active_members integer not null default 0,
  checkins integer not null default 0,
  membership_revenue integer not null default 0,
  store_revenue integer not null default 0,
  unique (gym_id, month)
);

create table if not exists vendor_activity (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_name text not null,
  gym_id uuid references gyms(id) on delete set null,
  action text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create index if not exists subscriptions_gym_idx on subscriptions (gym_id, starts_on desc);
create index if not exists vendor_invoices_gym_idx on vendor_invoices (gym_id, issued_on desc);
create index if not exists vendor_activity_created_idx on vendor_activity (created_at desc);

alter table saas_plans enable row level security;
alter table vendor_users enable row level security;
alter table gyms enable row level security;
alter table subscriptions enable row level security;
alter table vendor_invoices enable row level security;
alter table gym_stats enable row level security;
alter table vendor_activity enable row level security;

-- Explicit account links. Existing rows remain unlinked until an operator
-- provisions them; seeded email addresses alone do not grant any access.
alter table members add column if not exists auth_user_id uuid references auth.users(id) on delete set null;
alter table gym_staff add column if not exists auth_user_id uuid references auth.users(id) on delete set null;
-- Which gym a staff login runs. Null = the live gym (rows from before multi-gym).
alter table gym_staff add column if not exists gym_id uuid references gyms(id) on delete cascade;
alter table vendor_users add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

create unique index if not exists members_auth_user_idx on members (auth_user_id);
create unique index if not exists gym_staff_auth_user_idx on gym_staff (auth_user_id);
create unique index if not exists vendor_users_auth_user_idx on vendor_users (auth_user_id);

-- Gym white labeling (same as supabase/branding-migration.sql).
alter table gyms add column if not exists slug text;
alter table gyms add column if not exists logo text;
alter table gyms add column if not exists primary_color text not null default '#d6ff3f';
alter table gyms add column if not exists secondary_color text not null default '#38bdf8';
alter table gyms add column if not exists surface text not null default 'zinc';
create unique index if not exists gyms_slug_idx on gyms (slug);

-- Per-gym data (same as supabase/gym-data-migration.sql). Null gym_id = the live gym.
alter table members  add column if not exists gym_id uuid references gyms(id);
alter table payments add column if not exists gym_id uuid references gyms(id);
alter table checkins add column if not exists gym_id uuid references gyms(id);
alter table products add column if not exists gym_id uuid references gyms(id);
alter table orders   add column if not exists gym_id uuid references gyms(id);
alter table members drop constraint if exists members_phone_key;
create unique index if not exists members_gym_phone_idx on members (gym_id, phone);
create index if not exists members_gym_idx  on members (gym_id);
create index if not exists payments_gym_idx on payments (gym_id);
create index if not exists checkins_gym_idx on checkins (gym_id, at desc);
create index if not exists products_gym_idx on products (gym_id);
create index if not exists orders_gym_idx   on orders (gym_id);

-- Exercise routines (same as supabase/routines-migration.sql).
create table if not exists routines (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  name text not null,
  level text not null check (level in ('beginner', 'advanced', 'pro')),
  note text not null default '',
  days jsonb not null, -- seven days, Monday first: { off, title, exercises: [{ id, name, sets, reps, rest, note }] }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists workouts (
  member_id uuid not null references members(id) on delete cascade,
  date date not null,
  gym_id uuid not null references gyms(id) on delete cascade,
  done jsonb not null default '[]'::jsonb, -- ids of the exercises ticked that day
  primary key (member_id, date)
);

alter table members add column if not exists routine_id uuid references routines(id) on delete set null;
alter table members add column if not exists routine_assigned_on date;

create index if not exists routines_gym_idx on routines (gym_id);
create index if not exists workouts_gym_idx on workouts (gym_id, date);
create index if not exists members_routine_idx on members (routine_id);

-- Only the API's service role key can read or write these.
alter table routines enable row level security;
alter table workouts enable row level security;
grant select, insert, update, delete on routines, workouts to service_role;

-- Gym settings and store products (same as supabase/store-settings-migration.sql).
alter table gyms add column if not exists settings jsonb not null default '{}'::jsonb;

alter table products add column if not exists active boolean not null default true;
alter table products add column if not exists stock_status text not null default 'auto' check (stock_status in ('auto', 'low', 'out'));
alter table products add column if not exists image_version text;
alter table products drop constraint if exists products_category_check;
alter table products add constraint products_category_check check (category in ('pt', 'diet', 'protein', 'gear'));

-- The product's name on the day it was bought, so a later rename does not change the history.
alter table orders add column if not exists product_name text;
update orders set product_name = products.name from products where products.id = orders.product_id and orders.product_name is null;

-- Photos live apart from products, so loading the store does not load every photo.
create table if not exists product_images (
  product_id text primary key,
  gym_id uuid not null references gyms(id) on delete cascade,
  image text not null
);
alter table product_images enable row level security;
grant select, insert, update, delete on product_images to service_role;

-- Trainer role and each member's trainer (same as supabase/roles-migration.sql). "desk" is shown as Manager.
alter table gym_staff drop constraint if exists gym_staff_role_check;
alter table gym_staff add constraint gym_staff_role_check check (role in ('owner', 'desk', 'trainer'));
alter table members add column if not exists trainer_id uuid references gym_staff(id) on delete set null;
create index if not exists members_trainer_idx on members (trainer_id);
