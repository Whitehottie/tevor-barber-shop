begin;

alter table public.appointments add column if not exists completed_at timestamptz;

create or replace function public.track_appointment_completion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status <> 'completed' then
    new.completed_at := null;
  elsif tg_op = 'INSERT' then
    new.completed_at := statement_timestamp();
  elsif old.status is distinct from new.status then
    new.completed_at := statement_timestamp();
  elsif old.completed_at is null and new.completed_at is not null and (
    public.is_admin() or (
      public.is_provider() and exists (
        select 1 from public.barbers where id = new.barber_id and user_id = auth.uid()
      )
    )
  ) then
    -- An assigned barber or admin confirmed that a legacy booking was completed today.
    new.completed_at := statement_timestamp();
  else
    new.completed_at := old.completed_at;
  end if;
  return new;
end;
$$;

drop trigger if exists track_appointment_completion on public.appointments;
create trigger track_appointment_completion
  before insert or update of status, completed_at on public.appointments
  for each row execute function public.track_appointment_completion();

commit;
