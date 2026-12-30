-- Run once in Supabase SQL Editor after schema.sql. This migration deletes no accounts.
begin;

-- Only trusted operations may grant admin access. Signup metadata is user-editable.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, name, phone, role)
  values (
    new.id, coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    case when new.raw_user_meta_data->>'role' = 'provider' then 'provider' else 'client' end
  );
  return new;
end;
$$;

drop policy if exists profiles_guard_admin_insert on public.profiles;
create policy profiles_guard_admin_insert on public.profiles
  as restrictive for insert to authenticated
  with check (role <> 'admin' or public.is_admin());
drop policy if exists profiles_guard_admin_update on public.profiles;
create policy profiles_guard_admin_update on public.profiles
  as restrictive for update to authenticated
  with check (role <> 'admin' or public.is_admin());

-- The primary key on profiles references auth.users ON DELETE CASCADE.
-- Keep the login, profile and linked barber rows in the same transaction.
create or replace function public.delete_barber_account(provider_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() = provider_id or not public.is_admin() then
    raise exception 'Only admins can delete barber accounts.' using errcode = '42501';
  end if;

  perform 1 from public.profiles
    where id = provider_id and role = 'provider' for update;
  if not found then
    raise exception 'Barber account not found. Refresh the staff list.';
  end if;

  -- Protect client history, including bookings made before a role change.
  if exists (select 1 from public.appointments where owner_id = provider_id)
     or exists (select 1 from public.appointments a join public.barbers b on b.id = a.barber_id
                where b.user_id = provider_id) then
    raise exception 'This barber has linked appointments. Reassign them or set the barber offline.';
  end if;

  delete from public.barbers where user_id = provider_id;
  delete from auth.users where id = provider_id;
  if not found or exists (select 1 from public.profiles where id = provider_id) then
    raise exception 'Could not delete the complete account. No changes were saved.';
  end if;
  return provider_id;
end;
$$;

revoke all on function public.delete_barber_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_barber_account(uuid) to authenticated;

create or replace function public.delete_client_account(client_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() = client_id or not public.is_admin() then
    raise exception 'Only admins can delete client accounts.' using errcode = '42501';
  end if;

  -- Lock the profile before checking references so a new booking cannot race deletion.
  perform 1 from public.profiles where id = client_id and role = 'client' for update;
  if not found then
    raise exception 'Client account not found. Refresh the list.';
  end if;

  if exists (select 1 from public.appointments where owner_id = client_id) then
    raise exception 'This client has linked appointments. The account was kept to protect booking history.';
  end if;
  if exists (select 1 from public.barbers where user_id = client_id) then
    raise exception 'This account is linked to a barber profile. Check Manage Users under Staff.';
  end if;

  -- The profiles foreign key cascades from auth.users. Roll back on incomplete deletion.
  delete from auth.users where id = client_id;
  if not found or exists (select 1 from public.profiles where id = client_id) then
    raise exception 'Could not delete the complete account. No changes were saved.';
  end if;
  return client_id;
end;
$$;

revoke all on function public.delete_client_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_client_account(uuid) to authenticated;

commit;
