-- Gym white labeling: web address (slug), logo and theme colours. Safe to run again; adds columns only.
begin;

alter table public.gyms add column if not exists slug text;
alter table public.gyms add column if not exists logo text;
alter table public.gyms add column if not exists primary_color text not null default '#d6ff3f';
alter table public.gyms add column if not exists secondary_color text not null default '#38bdf8';
alter table public.gyms add column if not exists surface text not null default 'zinc';

-- Give existing gyms an address from their name (first come keeps the plain slug).
update public.gyms g set slug = s.slug || case when s.n > 1 then '-' || s.n else '' end
from (
  select id, trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')) as slug,
         row_number() over (partition by trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')) order by created_at) as n
  from public.gyms
) s
where g.id = s.id and g.slug is null;

create unique index if not exists gyms_slug_idx on public.gyms (slug);

notify pgrst, 'reload schema';
commit;
