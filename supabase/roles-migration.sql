-- Trainer role and each member's trainer. Safe to run more than once. Deletes nothing.
-- The old Staff logins need no change: "desk" is the role now shown as Manager.
begin;

alter table public.gym_staff drop constraint if exists gym_staff_role_check;
alter table public.gym_staff add constraint gym_staff_role_check check (role in ('owner', 'desk', 'trainer'));

alter table public.members add column if not exists trainer_id uuid references public.gym_staff(id) on delete set null;
create index if not exists members_trainer_idx on public.members (trainer_id);

notify pgrst, 'reload schema';
commit;
