-- Run after add_barber_client_records.sql.
begin;

do $$
begin
  -- Match legacy records only when installing ownership, so retired records stay with their history.
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'barber_record_profiles' and column_name = 'owner_id'
  ) then
    alter table public.barber_record_profiles
      add column owner_id uuid references public.profiles(id) on delete set null;

    with staff as (
      select id, lower(btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g'))) as name_key
      from public.profiles where role = 'provider'
    ), legacy as (
      select id, lower(btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g'))) as name_key
      from public.barber_record_profiles
    ), unique_staff as (
      select id, name_key from (select *, count(*) over (partition by name_key) as matches from staff) s
      where matches = 1 and name_key <> ''
    ), unique_legacy as (
      select id, name_key from (select *, count(*) over (partition by name_key) as matches from legacy) l
      where matches = 1 and name_key <> ''
    )
    update public.barber_record_profiles as record
    set owner_id = unique_staff.id
    from unique_legacy join unique_staff using (name_key)
    where record.id = unique_legacy.id;
  end if;
end;
$$;

create unique index if not exists barber_record_profiles_owner_id_key
  on public.barber_record_profiles (owner_id);

alter table public.barber_record_entries
  add column if not exists income_centavos integer check (income_centavos >= 0);

drop policy if exists barber_record_profiles_admin on public.barber_record_profiles;
drop policy if exists barber_record_profiles_read on public.barber_record_profiles;
create policy barber_record_profiles_read on public.barber_record_profiles
  for select to authenticated
  using (public.is_admin() or (public.is_provider() and owner_id = auth.uid()));

drop policy if exists barber_record_entries_admin on public.barber_record_entries;
drop policy if exists barber_record_entries_read on public.barber_record_entries;
create policy barber_record_entries_read on public.barber_record_entries
  for select to authenticated
  using (public.is_admin() or (
    public.is_provider() and exists (
      select 1 from public.barber_record_profiles where id = profile_id and owner_id = auth.uid()
    )
  ));

drop policy if exists barber_record_entries_insert_own on public.barber_record_entries;
create policy barber_record_entries_insert_own on public.barber_record_entries
  for insert to authenticated
  with check (public.is_provider() and exists (
    select 1 from public.barber_record_profiles where id = profile_id and owner_id = auth.uid()
      and entry_date >= record_start_date
  ));

drop policy if exists barber_record_entries_update_own on public.barber_record_entries;
create policy barber_record_entries_update_own on public.barber_record_entries
  for update to authenticated
  using (public.is_provider() and exists (
    select 1 from public.barber_record_profiles where id = profile_id and owner_id = auth.uid()
  ))
  with check (public.is_provider() and exists (
    select 1 from public.barber_record_profiles where id = profile_id and owner_id = auth.uid()
      and entry_date >= record_start_date
  ));

drop policy if exists barber_record_entries_delete_own on public.barber_record_entries;
create policy barber_record_entries_delete_own on public.barber_record_entries
  for delete to authenticated
  using (public.is_provider() and exists (
    select 1 from public.barber_record_profiles where id = profile_id and owner_id = auth.uid()
  ));

commit;
