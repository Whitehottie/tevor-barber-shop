-- Run as postgres in a test project after the notification migrations.
begin;
do $$
declare
  manager uuid := gen_random_uuid();
  customer uuid := gen_random_uuid();
  staff uuid := gen_random_uuid();
  other_staff uuid := gen_random_uuid();
  stylist uuid;
  service uuid;
  visit uuid;
  roster uuid;
  slot timestamp := (now() at time zone 'Asia/Manila') + interval '23 minutes';
begin
  insert into auth.users(id, email, raw_user_meta_data) values
    (manager, manager || '@example.org', '{"name":"Manager"}'),
    (staff, staff || '@example.org', '{"name":"Barber","role":"provider"}'),
    (other_staff, other_staff || '@example.org', '{"name":"Other","role":"provider"}');
  update public.profiles set role = 'admin' where id = manager;
  insert into auth.users(id, email, raw_user_meta_data)
    values (customer, customer || '@example.org', '{"name":"Client"}');
  assert exists(select from public.notifications where recipient_id = manager and kind = 'client' and target_id = customer);
  insert into public.barbers(user_id, name) values (staff, 'Barber') returning id into stylist;
  insert into public.services(name, duration, price) values ('Test cut', 30, 100) returning id into service;
  insert into public.appointments(owner_id, barber_id, service_id, date, time)
    values (customer, stylist, service, slot::date::text, to_char(slot,'FMHH12:MI AM')) returning id into visit;
  assert (select count(*) = 3 from public.notifications where target_id = visit and kind = 'booked'
    and recipient_id in (customer, staff, manager));
  perform shop_alerts.send_reminders();
  assert not exists(select from public.notifications where target_id = visit and kind = 'reminder');
  update public.appointments set status = 'confirmed' where id = visit;
  update public.appointments set status = 'confirmed' where id = visit;
  perform shop_alerts.send_reminders();
  perform shop_alerts.send_reminders();
  assert (select count(*) = 2 from public.notifications where target_id = visit and kind = 'reminder'
    and recipient_id in (customer, staff));
  assert (select count(*) = 1 from public.notifications where target_id = visit and kind = 'confirmed' and recipient_id = customer);
  slot := slot + interval '3 minutes';
  update public.appointments set date = slot::date::text, time = to_char(slot,'HH24:MI') where id = visit;
  perform shop_alerts.send_reminders();
  assert (select count(*) = 2 from public.notifications where target_id = visit and kind = 'rescheduled');
  assert (select count(*) = 4 from public.notifications where target_id = visit and kind = 'reminder');
  update public.appointments set status = 'completed' where id = visit;
  assert (select count(*) = 2 from public.notifications where target_id = visit and kind = 'completed'
    and recipient_id in (customer, manager));
  insert into public.appointment_feedback(appointment_id, owner_id, client_name, barber_id, rating)
    values (visit, customer, 'Client', stylist, 5);
  assert (select count(*) = 2 from public.notifications where target_id = visit and kind = 'feedback'
    and recipient_id in (staff, manager));
  insert into public.appointments(owner_id, barber_id, service_id, date, time)
    values (customer, stylist, service, slot::date::text, '13:45') returning id into visit;
  update public.appointments set status = 'cancelled' where id = visit;
  assert (select count(*) = 3 from public.notifications where target_id = visit and kind = 'cancelled'
    and recipient_id in (customer, staff, manager));
  assert not exists (select from public.notifications where recipient_id = other_staff);
  insert into public.barber_record_profiles(name) values ('Test barber') returning id into roster;
  insert into public.barber_record_entries(profile_id, entry_date, walk_in_clients) values (roster, current_date, 1);
  update public.barber_record_entries set walk_in_clients = 2 where profile_id = roster;
  update public.barber_record_entries set walk_in_clients = 1 where profile_id = roster;
  assert (select count(*) = 2 from public.notifications where target_id = roster and kind = 'walk_in' and recipient_id = manager);
  assert not has_table_privilege('anon', 'public.notifications', 'select');
  assert not has_table_privilege('authenticated', 'public.notifications', 'insert');
  assert has_table_privilege('authenticated', 'public.notifications', 'delete');
  assert not has_column_privilege('authenticated', 'public.notifications', 'message', 'update');
  update public.notifications set created_at = now() - interval '31 days' where recipient_id = customer and kind = 'confirmed';
  perform set_config('request.jwt.claim.sub', customer::text, true);
end $$;
set local role authenticated;
do $$
declare
  affected integer;
begin
  assert not exists(select from public.notifications where recipient_id <> auth.uid() or kind = 'confirmed');
  update public.notifications set read_at = now() where kind = 'completed';
  assert (select count(*) = 1 from public.notifications where read_at is not null);
  update public.notifications set read_at = now() where read_at is null;
  assert not exists(select from public.notifications where read_at is null);
  delete from public.notifications where recipient_id <> auth.uid();
  get diagnostics affected = row_count;
  assert affected = 0;
  delete from public.notifications where recipient_id = auth.uid() and kind = 'completed';
  assert not exists(select from public.notifications where recipient_id = auth.uid() and kind = 'completed');
end $$;
reset role;
do $$ begin
  assert exists(select from public.notifications where recipient_id <> auth.uid());
  assert not exists(select from public.notifications where recipient_id <> auth.uid() and read_at = now());
end $$;
rollback;
