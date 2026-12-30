-- Run once in the Supabase SQL Editor to assign daily sequential queue numbers.
begin;

alter table public.appointments
  add column if not exists queue_number integer;

create schema if not exists shop_queue;
revoke all on schema shop_queue from public, anon, authenticated;

-- Serialize queue assignment per appointment date and prevent client spoofing.
create or replace function shop_queue.assign_queue_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.date is not distinct from old.date then
    new.queue_number := old.queue_number;
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('appointments:queue:' || new.date, 0)
  );

  select coalesce(max(queue_number), 0) + 1
    into new.queue_number
    from public.appointments
   where date = new.date;

  return new;
end;
$$;

revoke execute on all functions in schema shop_queue from public, anon, authenticated;

lock table public.appointments in share row exclusive mode;

with existing_max as (
  select date, coalesce(max(queue_number), 0) as max_qn
  from public.appointments
  group by date
),
numbered as (
  select a.id,
         coalesce(em.max_qn, 0) + row_number() over (partition by a.date order by a.created_at, a.id) as qn
  from public.appointments a
  left join existing_max em on em.date = a.date
  where a.queue_number is null
)
update public.appointments a
set queue_number = numbered.qn
from numbered
where a.id = numbered.id;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'appointments_queue_number_positive'
      and conrelid = 'public.appointments'::regclass
  ) then
    alter table public.appointments
      add constraint appointments_queue_number_positive
      check (queue_number > 0);
  end if;
end $$;

alter table public.appointments
  alter column queue_number set not null;

create unique index if not exists appointments_date_queue_number_key
  on public.appointments (date, queue_number);

drop trigger if exists assign_appointment_queue_number on public.appointments;
create trigger assign_appointment_queue_number
  before insert or update of date, queue_number on public.appointments
  for each row execute function shop_queue.assign_queue_number();

commit;
