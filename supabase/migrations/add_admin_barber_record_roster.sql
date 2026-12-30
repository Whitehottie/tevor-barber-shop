-- Run after add_barber_owned_client_records.sql.
begin;

-- Earlier versions created roster entries during account creation or profile updates.
drop trigger if exists ensure_owned_barber_record_profile on public.profiles;
drop function if exists public.ensure_owned_barber_record_profile();

drop policy if exists barber_record_profiles_admin_insert on public.barber_record_profiles;
create policy barber_record_profiles_admin_insert on public.barber_record_profiles
  for insert to authenticated
  with check (public.is_admin() and exists (
    select 1 from public.profiles as staff
    where staff.id = barber_record_profiles.owner_id and staff.role = 'provider'
  ));

drop policy if exists barber_record_profiles_admin_delete on public.barber_record_profiles;
create policy barber_record_profiles_admin_delete on public.barber_record_profiles
  for delete to authenticated using (public.is_admin());

commit;
