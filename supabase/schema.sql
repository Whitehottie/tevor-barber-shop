-- Trevor's Barbershop Supabase schema (barber appointment system)
-- Run in Supabase Dashboard → SQL Editor

-- Extensions
create extension if not exists "pgcrypto";

-- Profiles (linked to Supabase Auth users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null default '',
  phone text not null default '',
  role text not null check (role in ('client', 'provider', 'admin')) default 'client',
  created_at timestamptz not null default now()
);

-- Services
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  duration integer not null,
  price integer not null,
  active boolean not null default true
);

-- Barbers
create table if not exists public.barbers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  name text not null,
  specialty text not null default 'Classic Cuts',
  is_online boolean not null default false,
  accepting_bookings boolean not null default true,
  availability_mode text not null default 'upcoming'
    check (availability_mode in ('offline', 'online_now', 'today', 'upcoming')),
  accept_today boolean not null default false,
  accept_upcoming boolean not null default true,
  off_duty_dates jsonb not null default '[]'::jsonb,
  slot_interval_minutes integer not null default 30
    check (slot_interval_minutes between 5 and 120),
  session_start_time text not null default '9:00 AM',
  session_end_time text not null default '4:00 PM',
  avatar_url text
);

-- Appointments
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete restrict,
  barber_id uuid not null references public.barbers (id) on delete restrict,
  date text not null,
  time text not null,
  queue_number integer not null check (queue_number > 0),
  status text not null check (status in ('pending', 'confirmed', 'upcoming', 'completed', 'cancelled', 'checked-in')) default 'pending',
  notes text,
  visit_notes text,
  hidden_from_client boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists appointments_one_active_per_client
  on public.appointments (owner_id)
  where status in ('pending', 'upcoming', 'confirmed', 'checked-in');

create unique index if not exists appointments_date_queue_number_key
  on public.appointments (date, queue_number);

create schema if not exists shop_queue;
revoke all on schema shop_queue from public, anon, authenticated;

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

drop trigger if exists assign_appointment_queue_number on public.appointments;
create trigger assign_appointment_queue_number
  before insert or update of date, queue_number on public.appointments
  for each row execute function shop_queue.assign_queue_number();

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

-- Auto-create profile on sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    case when new.raw_user_meta_data->>'role' = 'provider' then 'provider' else 'client' end
  )
  on conflict (id) do update set
    email = excluded.email,
    name = excluded.name,
    phone = excluded.phone,
    role = excluded.role;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Role helpers for RLS
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_provider()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'provider'
  );
$$;

-- RLS
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.barbers enable row level security;
alter table public.appointments enable row level security;

-- Profiles policies
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy "profiles_select_own_or_staff"
  on public.profiles for select
  to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
    or public.is_provider()
  );

create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "profiles_delete_admin"
  on public.profiles for delete
  to authenticated
  using (public.is_admin());

-- Services policies
create policy "services_select_authenticated"
  on public.services for select
  to authenticated
  using (true);

create policy "services_admin_write"
  on public.services for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Barbers policies
create policy "barbers_select_authenticated"
  on public.barbers for select
  to authenticated
  using (true);

create policy "barbers_admin_write"
  on public.barbers for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "barbers_update_own"
  on public.barbers for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "barbers_insert_own"
  on public.barbers for insert
  to authenticated
  with check (public.is_provider() and user_id = auth.uid());

create policy "barbers_update_link"
  on public.barbers for update
  to authenticated
  using (
    public.is_provider()
    and (user_id is null or user_id = auth.uid())
  )
  with check (user_id = auth.uid());

-- Appointments policies
create policy "appointments_select"
  on public.appointments for select
  to authenticated
  using (
    owner_id = auth.uid()
    or public.is_admin()
    or (
      public.is_provider()
      and barber_id in (
        select id from public.barbers where user_id = auth.uid()
      )
    )
  );

create policy "appointments_insert"
  on public.appointments for insert
  to authenticated
  with check (owner_id = auth.uid() or public.is_admin());

create policy "appointments_update"
  on public.appointments for update
  to authenticated
  using (
    owner_id = auth.uid()
    or public.is_admin()
    or public.is_provider()
  );

create policy "appointments_delete_admin"
  on public.appointments for delete
  to authenticated
  using (public.is_admin());

create policy "appointments_delete_provider"
  on public.appointments for delete
  to authenticated
  using (
    public.is_provider()
    and barber_id in (
      select id from public.barbers where user_id = auth.uid()
    )
  );

-- Seed services (only if table is empty)
insert into public.services (name, duration, price, active)
select * from (values
  ('Hair cut', 30, 350, true)
) as s(name, duration, price, active)
where not exists (select 1 from public.services limit 1);

-- Barbers are created via Admin → Add Barber (auth + barbers row).
-- Do not seed unlinked barber rows — they appear as bookable "ghost" barbers.
-- Run migrations/admin_deletions.sql next to enable admin-only barber account deletion.
