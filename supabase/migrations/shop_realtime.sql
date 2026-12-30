-- Run after in_app_notifications.sql, feedback, and barber-owned records.
begin;
create extension if not exists btree_gist;
create schema if not exists shop_live;
revoke all on schema shop_live from public, anon, authenticated;

-- One revision per audience and resource. Even a DELETE or a reassignment
-- produces an RLS-filterable UPSERT. Clients re-read rows under existing RLS.
create table if not exists public.shop_changes (
  topic text not null,
  audience text not null,
  revision bigint not null default 1,
  entity_id uuid,
  primary key (topic, audience)
);
alter table public.shop_changes enable row level security;
revoke all on public.shop_changes from public, anon, authenticated;
grant select on public.shop_changes to anon, authenticated;
drop policy if exists read_public_feedback_changes on public.shop_changes;
create policy read_public_feedback_changes on public.shop_changes for select
  to anon, authenticated using (audience = 'public' and topic = 'appointment_feedback');
drop policy if exists read_shop_changes on public.shop_changes;
create policy read_shop_changes on public.shop_changes for select to authenticated using (
  audience = 'shop' or audience = (select auth.uid())::text
  or (audience = 'staff' and ((select public.is_admin()) or (select public.is_provider())))
  or (audience = 'admin' and (select public.is_admin()))
);
do $$ begin
  if not exists (select from pg_publication_tables where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'shop_changes') then
    alter publication supabase_realtime add table public.shop_changes;
  end if;
end $$;

create or replace function shop_live.bump(resource text, recipient text, entity uuid default null)
returns void language sql set search_path = '' as $$
  insert into public.shop_changes as c (topic, audience, entity_id)
    select resource, recipient, entity where recipient is not null
    on conflict (topic, audience) do update
      set revision = c.revision + 1, entity_id = excluded.entity_id;
$$;

-- The exclusion constraint serializes concurrent reservations, including
-- overlapping services that start at different times. Keep personal data out.
create table if not exists shop_live.reservations (
  booking uuid primary key references public.appointments(id) on delete cascade,
  barber uuid not null,
  during tsrange not null,
  constraint barber_time_conflict exclude using gist (barber with =, during with &&)
);
-- Direct client access stays disabled. Only the reservation trigger and
-- the busy_minutes function need to access the underlying rows.
alter table shop_live.reservations enable row level security;
revoke all on table shop_live.reservations from public, anon, authenticated;

lock table public.appointments in share row exclusive mode;
insert into shop_live.reservations (booking, barber, during)
  select a.id, a.barber_id, tsrange(t.start_at, t.start_at + make_interval(mins => greatest(s.duration, 1)), '[)')
  from public.appointments a join public.services s on s.id = a.service_id
  cross join lateral (select a.date::date + a.time::time as start_at) t
  where a.status in ('pending','upcoming','confirmed','checked-in')
    and not exists (select from shop_live.reservations r where r.booking = a.id);

create or replace function shop_live.reserve() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  starts timestamp;
  minutes integer;
  enabled boolean;
  stylist public.barbers%rowtype;
begin
  if tg_op = 'UPDATE' and (old.barber_id, old.date, old.time, old.service_id)
    is not distinct from (new.barber_id, new.date, new.time, new.service_id)
    and old.status in ('pending','upcoming','confirmed','checked-in')
    and new.status in ('pending','upcoming','confirmed','checked-in') then
    return new;
  end if;
  if tg_op <> 'INSERT' then
    delete from shop_live.reservations where booking = old.id;
    perform shop_live.bump('slots', 'shop', old.barber_id);
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if new.status in ('pending','upcoming','confirmed','checked-in') then
    select greatest(s.duration, 1), s.active into minutes, enabled
      from public.services s where s.id = new.service_id for share;
    starts := new.date::date + new.time::time;
    -- The schedule can change between the review screen and the actual INSERT.
    if tg_op = 'INSERT' and new.owner_id = auth.uid() and not public.is_admin() then
      select * into stylist from public.barbers where id = new.barber_id for share;
      if not enabled or stylist.user_id is null
        or not (stylist.accepting_bookings or stylist.accept_today or stylist.accept_upcoming
          or stylist.availability_mode <> 'offline')
        or stylist.off_duty_dates ? new.date
        or starts::time < stylist.session_start_time::time
        or starts + make_interval(mins => minutes) > starts::date + stylist.session_end_time::time
        or mod(extract(epoch from (starts::time - stylist.session_start_time::time)), stylist.slot_interval_minutes * 60) <> 0
      then
        raise exception 'This service or time is no longer available. Choose another slot.';
      end if;
    end if;
    insert into shop_live.reservations (booking, barber, during)
      values (new.id, new.barber_id, tsrange(starts, starts + make_interval(mins => minutes), '[)'));
  end if;
  if tg_op = 'INSERT' or new.barber_id is distinct from old.barber_id then
    perform shop_live.bump('slots', 'shop', new.barber_id);
  end if;
  return new;
end $$;
drop trigger if exists reserve_booking_time on public.appointments;
create trigger reserve_booking_time after insert or delete or update of barber_id, date, time, service_id, status
  on public.appointments for each row execute function shop_live.reserve();

-- Only return blocked local minutes for a single barber and day. No booking
-- IDs, names, services, notes, or client identifiers cross this boundary.
create or replace function public.busy_minutes(stylist uuid, day_date date)
returns table (start_minute integer, end_minute integer)
language sql stable security definer set search_path = '' as $$
  select floor(extract(epoch from (lower(r.during) - day_date::timestamp))/60)::integer,
         ceil(extract(epoch from (upper(r.during) - day_date::timestamp))/60)::integer
  from shop_live.reservations r
  where r.barber = stylist and r.during && tsrange(day_date::timestamp,(day_date+1)::timestamp,'[)')
  union all
  select t.m, t.m + greatest(s.duration, 1)
  from public.appointments a join public.services s on s.id = a.service_id
  cross join lateral (select floor(extract(epoch from a.time::time)/60)::integer m) t
  where a.barber_id = stylist and a.date = day_date::text and a.status = 'completed';
$$;
revoke all on function public.busy_minutes(uuid,date) from public, anon;
grant execute on function public.busy_minutes(uuid,date) to authenticated;

create or replace function shop_live.changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  entity uuid := coalesce(new.id,old.id);
  recipient text;
begin
  case tg_table_name
    when 'profiles' then
      perform shop_live.bump('profiles','staff',entity);
      perform shop_live.bump('profiles',entity::text,entity);
    when 'appointments' then
      perform shop_live.bump('appointments','admin',entity);
      -- Notify both sides of a reassignment so the former barber removes the row.
      for recipient in
        select user_id::text from public.barbers where id in (old.barber_id,new.barber_id)
        union select old.owner_id::text union select new.owner_id::text order by 1
      loop
        perform shop_live.bump('appointments',recipient,entity);
      end loop;
    when 'barbers', 'services' then
      perform shop_live.bump(tg_table_name,'shop',entity);
      if tg_table_name = 'barbers' and tg_op = 'UPDATE' then
        if old.user_id is distinct from new.user_id then
          perform shop_live.bump('appointments',old.user_id::text);
          perform shop_live.bump('appointments',new.user_id::text);
        end if;
      end if;
    when 'appointment_feedback' then
      perform shop_live.bump(tg_table_name,'public',entity);
    when 'barber_record_profiles' then
      perform shop_live.bump(tg_table_name,'admin',entity);
      for recipient in select old.owner_id::text union select new.owner_id::text order by 1 loop
        perform shop_live.bump(tg_table_name,recipient,entity);
      end loop;
    when 'barber_record_entries' then
      perform shop_live.bump(tg_table_name,'admin',entity);
      for recipient in select distinct owner_id::text from public.barber_record_profiles
        where id in (old.profile_id,new.profile_id) order by 1 loop
        perform shop_live.bump(tg_table_name,recipient,entity);
      end loop;
    when 'notifications' then
      for recipient in select old.recipient_id::text union select new.recipient_id::text order by 1 loop
        perform shop_live.bump('notifications',recipient);
      end loop;
  end case;
  return null;
end $$;
do $$
declare resource text;
begin
  foreach resource in array array['profiles','barbers','services','appointments','appointment_feedback',
    'barber_record_profiles','barber_record_entries','notifications'] loop
    execute format('drop trigger if exists shop_change on public.%I', resource);
    execute format('create trigger shop_change after insert or update or delete on public.%I
      for each row execute function shop_live.changed()', resource);
  end loop;
end $$;

-- Storage uploads use a stable object path. Invalidate only the caller's avatar.
create or replace function public.profile_photo_changed() returns void
language sql security definer set search_path = '' as $$
  select shop_live.bump('avatar',auth.uid()::text);
$$;
revoke all on function public.profile_photo_changed() from public, anon;
grant execute on function public.profile_photo_changed() to authenticated;
revoke execute on all functions in schema shop_live from public, anon, authenticated;
commit;
