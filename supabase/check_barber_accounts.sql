-- Read-only. Run in the Supabase SQL Editor. Match accounts by UID, never by name.
-- A missing link alone does not mean the account should be removed.
select
  coalesce(u.id, p.id) as user_id,
  coalesce(u.email, p.email) as email,
  p.name,
  p.role as profile_role,
  u.raw_user_meta_data->>'role' as signup_role_hint,
  case
    when u.id is null then 'Profile without login'
    when u.deleted_at is not null then 'Soft-deleted login'
    when p.id is null then 'Login without profile'
    when p.role <> 'provider' and b.id is not null then 'Check role and barber link'
    when p.role <> 'provider' then 'Not listed in Manage Staff'
    when b.id is null then 'Provider without linked barber'
    else 'Provider with linked barber'
  end as account_status,
  b.id as barber_id,
  exists (
    select 1 from public.appointments a
    where a.barber_id = b.id or a.owner_id = coalesce(u.id, p.id)
  ) as has_appointments,
  to_regprocedure('public.delete_barber_account(uuid)') is not null as delete_function_installed
from auth.users u
full join public.profiles p on p.id = u.id
left join public.barbers b on b.user_id = p.id
order by profile_role, email, user_id;
