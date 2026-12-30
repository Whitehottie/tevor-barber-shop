-- Allow assigned barbers to delete appointments. Customers use their own history visibility setting.

drop policy if exists "appointments_delete_owner" on public.appointments;
drop policy if exists "appointments_delete_provider" on public.appointments;
create policy "appointments_delete_provider"
  on public.appointments for delete
  to authenticated
  using (
    public.is_provider()
    and barber_id in (
      select id from public.barbers where user_id = auth.uid()
    )
  );
