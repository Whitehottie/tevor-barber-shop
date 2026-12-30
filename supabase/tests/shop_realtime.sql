-- Run as postgres in a disposable project with shop_realtime.sql installed.
-- Uses distinct JWT subjects and the project's existing RLS policies.
begin;
do $$
declare
  manager uuid := gen_random_uuid();
  stylist uuid := gen_random_uuid();
  replacement uuid := gen_random_uuid();
  first_client uuid := gen_random_uuid();
  next_client uuid := gen_random_uuid();
  barber uuid;
  other_barber uuid;
  service uuid;
  visit uuid := gen_random_uuid();
  day_date date := current_date + 2;
begin
  insert into auth.users(id,email,raw_user_meta_data) values
    (manager,manager || '@example.org','{"name":"Manager"}'),
    (stylist,stylist || '@example.org','{"name":"First barber","role":"provider"}'),
    (replacement,replacement || '@example.org','{"name":"Next barber","role":"provider"}'),
    (first_client,first_client || '@example.org','{"name":"Client A"}'),
    (next_client,next_client || '@example.org','{"name":"Client B"}');
  update public.profiles set role = 'admin' where id = manager;
  insert into public.barbers(user_id,name,slot_interval_minutes)
    values (stylist,'First barber',15) returning id into barber;
  insert into public.barbers(user_id,name) values (replacement,'Next barber') returning id into other_barber;
  insert into public.services(name,duration,price) values ('Test service',45,100) returning id into service;
  assert not has_table_privilege('authenticated','public.shop_changes','insert');
  assert not has_table_privilege('authenticated','public.shop_changes','update');
  assert not has_table_privilege('authenticated','public.shop_changes','delete');
  assert not has_function_privilege('anon','public.busy_minutes(uuid,date)','execute');
  assert (select relrowsecurity from pg_class where oid = 'shop_live.reservations'::regclass);
  assert not has_table_privilege('anon','shop_live.reservations','select');
  assert not has_table_privilege('authenticated','shop_live.reservations','select,insert,update,delete');
  assert exists(select from pg_publication_tables where pubname = 'supabase_realtime'
    and schemaname = 'public' and tablename = 'shop_changes');

  set local role authenticated;
  perform set_config('request.jwt.claim.sub',first_client::text,true);
  insert into public.appointments(id,owner_id,service_id,barber_id,date,time)
    values (visit,first_client,service,barber,day_date::text,'10:00 AM');
  assert exists(select from public.shop_changes where topic='appointments' and entity_id=visit);
  perform set_config('request.jwt.claim.sub',next_client::text,true);
  assert not exists(select from public.appointments where id=visit);
  assert not exists(select from public.shop_changes where entity_id=visit);
  assert exists(select from public.busy_minutes(barber,day_date) where start_minute=600 and end_minute=645);
  begin
    insert into public.appointments(owner_id,service_id,barber_id,date,time)
      values (next_client,service,barber,day_date::text,'10:30');
    raise exception 'Overlapping booking was accepted';
  exception when exclusion_violation then null;
  end;
  insert into public.appointments(owner_id,service_id,barber_id,date,time)
    values (next_client,service,barber,day_date::text,'10:45');
  update public.appointments set status='cancelled' where owner_id=next_client;
  assert (select count(*)=1 from public.busy_minutes(barber,day_date));
  perform set_config('request.jwt.claim.sub',stylist::text,true);
  assert exists(select from public.appointments where id=visit);
  update public.appointments set status='confirmed' where id=visit;
  perform set_config('request.jwt.claim.sub',first_client::text,true);
  assert exists(select from public.appointments where id=visit and status='confirmed');
  perform set_config('request.jwt.claim.sub',manager::text,true);
  update public.appointments set barber_id=other_barber where id=visit;
  assert exists(select from public.shop_changes where topic='appointments' and entity_id=visit);
  perform set_config('request.jwt.claim.sub',stylist::text,true);
  assert not exists(select from public.appointments where id=visit);
  assert exists(select from public.shop_changes where topic='appointments' and entity_id=visit);
  assert not exists(select from public.busy_minutes(barber,day_date));
  perform set_config('request.jwt.claim.sub',replacement::text,true);
  assert exists(select from public.appointments where id=visit);
  assert exists(select from public.shop_changes where topic='appointments' and entity_id=visit);
  perform set_config('request.jwt.claim.sub',manager::text,true);
  delete from public.appointments where id=visit;
  assert not exists(select from public.busy_minutes(other_barber,day_date));
  perform set_config('request.jwt.claim.sub',first_client::text,true);
  assert exists(select from public.shop_changes where topic='appointments' and entity_id=visit and revision=4);
  assert not exists(select from public.appointments where id=visit);
end $$;
rollback;
