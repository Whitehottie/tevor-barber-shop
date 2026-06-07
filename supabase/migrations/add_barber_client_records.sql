-- Daily walk-in / online client counts per barber (admin-managed records)

create table if not exists public.barber_record_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  record_start_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.barber_record_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.barber_record_profiles (id) on delete cascade,
  entry_date date not null,
  walk_in_clients integer not null default 0 check (walk_in_clients >= 0),
  online_clients integer not null default 0 check (online_clients >= 0),
  notes text,
  created_at timestamptz not null default now(),
  unique (profile_id, entry_date)
);

alter table public.barber_record_profiles enable row level security;
alter table public.barber_record_entries enable row level security;

drop policy if exists "barber_record_profiles_admin" on public.barber_record_profiles;
create policy "barber_record_profiles_admin"
  on public.barber_record_profiles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "barber_record_entries_admin" on public.barber_record_entries;
create policy "barber_record_entries_admin"
  on public.barber_record_entries for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
