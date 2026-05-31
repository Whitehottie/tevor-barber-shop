-- Barber-configurable slot interval and session hours (run once in Supabase SQL Editor)

alter table public.barbers
  add column if not exists slot_interval_minutes integer not null default 30
    check (slot_interval_minutes between 5 and 120);

alter table public.barbers
  add column if not exists session_start_time text not null default '9:00 AM';

alter table public.barbers
  add column if not exists session_end_time text not null default '4:00 PM';
