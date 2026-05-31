-- Barber availability: Today + Upcoming (both allowed), off-duty dates
-- Run in Supabase SQL Editor

alter table public.veterinarians
  add column if not exists accept_today boolean not null default false;

alter table public.veterinarians
  add column if not exists accept_upcoming boolean not null default true;

alter table public.veterinarians
  add column if not exists off_duty_dates jsonb not null default '[]'::jsonb;

-- Migrate legacy single-mode rows
update public.veterinarians
set
  accept_today = true,
  accept_upcoming = false,
  off_duty_dates = coalesce(off_duty_dates, '[]'::jsonb)
where availability_mode in ('today', 'online_now');

update public.veterinarians
set
  accept_today = false,
  accept_upcoming = true
where availability_mode = 'upcoming';

update public.veterinarians
set
  accept_today = false,
  accept_upcoming = false
where availability_mode = 'offline';

-- Both today + upcoming if legacy was ambiguous
update public.veterinarians
set accept_today = true, accept_upcoming = true
where availability_mode = 'upcoming'
  and is_online = true;
