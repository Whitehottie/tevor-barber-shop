begin;

grant delete on public.notifications to authenticated;

drop policy if exists delete_own_notifications on public.notifications;
create policy delete_own_notifications
  on public.notifications for delete
  to authenticated
  using (recipient_id = (select auth.uid()));

commit;
