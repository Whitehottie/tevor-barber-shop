-- Run in Supabase SQL Editor (existing projects)

-- Nullable pet on appointments
alter table public.appointments
  alter column pet_id drop not null;

-- Barber online status
alter table public.veterinarians
  add column if not exists is_online boolean not null default false;

alter table public.veterinarians
  add column if not exists accepting_bookings boolean not null default true;

alter table public.veterinarians
  add column if not exists availability_mode text not null default 'upcoming';

-- Backfill availability_mode from legacy flags
update public.veterinarians
set availability_mode = case
  when is_online and accepting_bookings then 'upcoming'
  when is_online then 'online_now'
  when accepting_bookings then 'upcoming'
  else 'offline'
end
where availability_mode is null or availability_mode = 'upcoming';

-- Fix provider accounts stuck as client
update public.profiles p
set role = 'provider'
where role = 'client'
  and exists (
    select 1 from public.veterinarians v where v.user_id = p.id
  );

-- Link barber rows to provider profiles by matching email name if user_id is null
update public.veterinarians v
set user_id = p.id
from public.profiles p
where v.user_id is null
  and p.role = 'provider'
  and lower(trim(v.name)) = lower(trim(p.name));

-- RLS: barbers can update their own profile
drop policy if exists "veterinarians_update_own" on public.veterinarians;
create policy "veterinarians_update_own"
  on public.veterinarians for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "veterinarians_insert_own" on public.veterinarians;
create policy "veterinarians_insert_own"
  on public.veterinarians for insert
  to authenticated
  with check (public.is_provider() and user_id = auth.uid());

drop policy if exists "veterinarians_update_link" on public.veterinarians;
create policy "veterinarians_update_link"
  on public.veterinarians for update
  to authenticated
  using (
    public.is_provider()
    and (user_id is null or user_id = auth.uid())
  )
  with check (user_id = auth.uid());

-- RLS: providers only see their appointments
drop policy if exists "appointments_select" on public.appointments;
create policy "appointments_select"
  on public.appointments for select
  to authenticated
  using (
    owner_id = auth.uid()
    or public.is_admin()
    or (
      public.is_provider()
      and veterinarian_id in (
        select id from public.veterinarians where user_id = auth.uid()
      )
    )
  );
