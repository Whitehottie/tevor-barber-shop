-- Let clients and barbers permanently delete appointment history (admin already can)

drop policy if exists "appointments_delete_owner" on public.appointments;
create policy "appointments_delete_owner"
  on public.appointments for delete
  to authenticated
  using (owner_id = auth.uid());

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
