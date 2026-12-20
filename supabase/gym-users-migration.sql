-- Gym users: ties each gym staff login to its gym. Safe to run again; adds one column only.
begin;

-- Null = the live gym (staff rows from before multi-gym).
alter table public.gym_staff add column if not exists gym_id uuid references public.gyms(id) on delete cascade;

notify pgrst, 'reload schema';
commit;
