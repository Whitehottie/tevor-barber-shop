-- Barber profile pictures (storage + avatar_url column)

alter table public.barbers
  add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'barber-avatars',
  'barber-avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "barber_avatars_public_read" on storage.objects;
create policy "barber_avatars_public_read"
  on storage.objects for select
  to public
  using (bucket_id = 'barber-avatars');

drop policy if exists "barber_avatars_insert_own" on storage.objects;
create policy "barber_avatars_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'barber-avatars'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] in (
        select id::text from public.barbers where user_id = auth.uid()
      )
    )
  );

drop policy if exists "barber_avatars_update_own" on storage.objects;
create policy "barber_avatars_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'barber-avatars'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] in (
        select id::text from public.barbers where user_id = auth.uid()
      )
    )
  );

drop policy if exists "barber_avatars_delete_own" on storage.objects;
create policy "barber_avatars_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'barber-avatars'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] in (
        select id::text from public.barbers where user_id = auth.uid()
      )
    )
  );
