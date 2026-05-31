-- Rename legacy PawBook table/column names to barbers (run once in Supabase SQL Editor)

-- Table: veterinarians → barbers
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'veterinarians'
  ) then
    alter table public.veterinarians rename to barbers;
  end if;
end $$;

-- Column: appointments.veterinarian_id → barber_id
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'appointments'
      and column_name = 'veterinarian_id'
  ) then
    alter table public.appointments rename column veterinarian_id to barber_id;
  end if;
end $$;

-- Foreign key constraint name (optional cosmetic)
do $$
begin
  alter table public.appointments
    rename constraint appointments_veterinarian_id_fkey to appointments_barber_id_fkey;
exception
  when undefined_object then null;
end $$;

-- Policy names (table is now barbers)
do $$
begin
  alter policy "veterinarians_select_authenticated" on public.barbers
    rename to "barbers_select_authenticated";
exception when undefined_object then null;
end $$;

do $$
begin
  alter policy "veterinarians_admin_write" on public.barbers
    rename to "barbers_admin_write";
exception when undefined_object then null;
end $$;

do $$
begin
  alter policy "veterinarians_update_own" on public.barbers
    rename to "barbers_update_own";
exception when undefined_object then null;
end $$;

do $$
begin
  alter policy "veterinarians_insert_own" on public.barbers
    rename to "barbers_insert_own";
exception when undefined_object then null;
end $$;

do $$
begin
  alter policy "veterinarians_update_link" on public.barbers
    rename to "barbers_update_link";
exception when undefined_object then null;
end $$;

-- Appointments RLS uses barber_id in subquery — recreate select policy if needed
drop policy if exists "appointments_select" on public.appointments;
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
