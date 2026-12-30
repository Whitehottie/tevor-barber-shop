begin;

drop policy if exists "account_avatars_insert_own" on storage.objects;
create policy "account_avatars_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'barber-avatars'
    and name = 'profiles/' || (select auth.uid())::text || '/avatar'
  );

drop policy if exists "account_avatars_update_own" on storage.objects;
create policy "account_avatars_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'barber-avatars'
    and name = 'profiles/' || (select auth.uid())::text || '/avatar'
  )
  with check (
    bucket_id = 'barber-avatars'
    and name = 'profiles/' || (select auth.uid())::text || '/avatar'
  );

drop policy if exists "account_avatars_delete_own" on storage.objects;
create policy "account_avatars_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'barber-avatars'
    and name = 'profiles/' || (select auth.uid())::text || '/avatar'
  );

commit;
