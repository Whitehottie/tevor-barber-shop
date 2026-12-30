-- Run once in the Supabase SQL Editor after the feedback and barber records migrations.
begin;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  target_id uuid not null,
  title text not null,
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  reminder_at timestamptz,
  unique (recipient_id, target_id, reminder_at)
);
create index if not exists notification_inbox on public.notifications (recipient_id, created_at desc, id desc);
create index if not exists notification_expiry on public.notifications (created_at);
create index if not exists confirmed_appointment_days on public.appointments (date) where status = 'confirmed';

alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select, update(read_at) on public.notifications to authenticated;
drop policy if exists own_inbox on public.notifications;
create policy own_inbox on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()) and created_at > now() - interval '30 days');
drop policy if exists read_own_notifications on public.notifications;
create policy read_own_notifications on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid()) and read_at is null)
  with check (recipient_id = (select auth.uid()) and read_at is not null);

do $$
begin
  if not exists (select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

create schema if not exists shop_alerts;
revoke all on schema shop_alerts from public, anon, authenticated;

-- All recipients and messages are chosen by the database, never by the browser.
create or replace function shop_alerts.booking_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  barber_user uuid;
  barber_name text;
  client_name text;
  slot text;
  event_kind text;
  event_title text;
  client_title text;
  send_admin boolean := false;
  send_barber boolean := false;
begin
  if tg_op = 'INSERT' and new.status in ('pending', 'upcoming') then
    event_kind := 'booked';
    event_title := 'New appointment request';
    client_title := 'Booking submitted';
    send_admin := true;
    send_barber := true;
  elsif tg_op = 'UPDATE' and new.status is not distinct from old.status
    and (new.date, new.time, new.barber_id) is distinct from (old.date, old.time, old.barber_id)
    and new.status in ('pending', 'upcoming', 'confirmed') then
    event_kind := 'rescheduled';
    event_title := 'Appointment rescheduled';
    send_barber := true;
  elsif tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  elsif new.status = 'confirmed' then
    event_kind := 'confirmed';
    event_title := 'Appointment confirmed';
  elsif new.status = 'cancelled' then
    event_kind := 'cancelled';
    event_title := 'Appointment cancelled';
    send_admin := true;
    send_barber := true;
  elsif new.status = 'completed' then
    event_kind := 'completed';
    event_title := 'Appointment completed';
    send_admin := true;
  else
    return new;
  end if;

  select user_id, name into barber_user, barber_name from public.barbers where id = new.barber_id;
  select coalesce(nullif(name, ''), 'Client') into client_name from public.profiles where id = new.owner_id;
  slot := new.date || ' at ' || new.time;
  insert into public.notifications (recipient_id, kind, target_id, title, message)
  values (new.owner_id, event_kind, new.id, coalesce(client_title, event_title),
    barber_name || ' · ' || slot || case event_kind
      when 'booked' then '. Awaiting confirmation.'
      when 'completed' then '. How was your experience? Leave feedback.'
      else '' end);
  if send_barber and barber_user is not null then
    insert into public.notifications (recipient_id, kind, target_id, title, message)
      values (barber_user, event_kind, new.id, event_title, client_name || ' · ' || slot);
  end if;
  if send_admin then
    insert into public.notifications (recipient_id, kind, target_id, title, message)
      select id, event_kind, new.id, event_title, client_name || ' with ' || barber_name || ' · ' || slot
      from public.profiles where role = 'admin';
  end if;
  return new;
end $$;
drop trigger if exists notify_booking on public.appointments;
create trigger notify_booking after insert or update of status, date, time, barber_id
  on public.appointments for each row execute function shop_alerts.booking_event();

create or replace function shop_alerts.shop_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  barber_user uuid;
  barber_name text;
  added integer;
begin
  if tg_table_name = 'profiles' then
    insert into public.notifications (recipient_id, kind, target_id, title, message)
      select id, 'client', new.id, 'New client registered',
        coalesce(nullif(new.name, ''), 'A client') || ' joined the shop.'
      from public.profiles where role = 'admin';
  elsif tg_table_name = 'appointment_feedback' then
    select b.user_id, b.name into barber_user, barber_name
      from public.appointments a join public.barbers b on b.id = a.barber_id
      where a.id = new.appointment_id and a.owner_id = new.owner_id and a.status = 'completed';
    if not found then return new; end if;
    insert into public.notifications (recipient_id, kind, target_id, title, message)
      select id, 'feedback', new.appointment_id, 'New feedback received',
        new.client_name || ' rated ' || case when id = barber_user then 'your service' else barber_name end
        || ' ' || new.rating || '/5.'
      from public.profiles where role = 'admin' or id = barber_user;
  else
    added := new.walk_in_clients - case when tg_op = 'INSERT' then 0 else old.walk_in_clients end;
    if added <= 0 then return new; end if;
    select name into barber_name from public.barber_record_profiles where id = new.profile_id;
    insert into public.notifications (recipient_id, kind, target_id, title, message)
      select id, 'walk_in', new.profile_id, 'Walk-in recorded',
        barber_name || ' added ' || added || case when added = 1 then ' walk-in' else ' walk-ins' end
        || ' for ' || new.entry_date || '.'
      from public.profiles where role = 'admin';
  end if;
  return new;
end $$;
drop trigger if exists notify_registration on public.profiles;
create trigger notify_registration after insert on public.profiles
  for each row when (new.role = 'client') execute function shop_alerts.shop_event();
drop trigger if exists notify_review on public.appointment_feedback;
create trigger notify_review after insert on public.appointment_feedback
  for each row execute function shop_alerts.shop_event();
drop trigger if exists notify_walk_in on public.barber_record_entries;
create trigger notify_walk_in after insert or update of walk_in_clients on public.barber_record_entries
  for each row execute function shop_alerts.shop_event();

-- The shop stores local dates and both 12-hour and 24-hour time labels as text.
create or replace function shop_alerts.send_reminders() returns void
language plpgsql set search_path = '' as $$
declare
  booking record;
  starts_at timestamptz;
  shop_today date := (now() at time zone 'Asia/Manila')::date;
begin
  for booking in
    select a.*, b.user_id, b.name as barber_name, p.name as client_name
    from public.appointments a join public.barbers b on b.id = a.barber_id
    join public.profiles p on p.id = a.owner_id
    where a.status = 'confirmed' and a.date in (shop_today::text, (shop_today + 1)::text)
  loop
    begin
      starts_at := (booking.date::date + booking.time::time) at time zone 'Asia/Manila';
    exception when invalid_datetime_format or datetime_field_overflow then
      continue;
    end;
    if starts_at > now() and starts_at <= now() + interval '30 minutes' then
      insert into public.notifications (recipient_id, kind, target_id, title, message, reminder_at)
        select recipient, 'reminder', booking.id, 'Appointment reminder',
          person || ' · ' || to_char(starts_at at time zone 'Asia/Manila', 'Mon FMDD, FMHH12:MI AM'), starts_at
        from (values (booking.owner_id, booking.barber_name), (booking.user_id, booking.client_name))
          as recipients(recipient, person)
        where recipient is not null
        on conflict (recipient_id, target_id, reminder_at) do nothing;
    end if;
  end loop;
end $$;

revoke execute on all functions in schema shop_alerts from public, anon, authenticated;

-- Supabase Cron runs even when all browsers are closed. Named jobs can be safely reinstalled.
create extension if not exists pg_cron;
select cron.schedule('shop-appointment-reminders', '* * * * *', 'select shop_alerts.send_reminders()');
select cron.schedule('shop-notification-expiry', '10 0 * * *',
  $$delete from public.notifications where created_at <= now() - interval '30 days'$$);
commit;
