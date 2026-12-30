-- If any clients already have multiple active appointments, review them first.
-- The index will refuse to build until those conflicts are resolved.
select owner_id, count(*) as active_count
from public.appointments
where status in ('pending', 'upcoming', 'confirmed', 'checked-in')
group by owner_id
having count(*) > 1;

create unique index if not exists appointments_one_active_per_client
  on public.appointments (owner_id)
  where status in ('pending', 'upcoming', 'confirmed', 'checked-in');
