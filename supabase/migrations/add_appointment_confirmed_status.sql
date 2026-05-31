-- Barber confirms bookings → status 'confirmed'; new bookings start as 'pending'
-- Run in Supabase SQL Editor

alter table public.appointments drop constraint if exists appointments_status_check;

alter table public.appointments
  add constraint appointments_status_check
  check (status in ('pending', 'confirmed', 'upcoming', 'completed', 'cancelled', 'checked-in'));

-- Existing "upcoming" rows = awaiting barber confirmation
update public.appointments
set status = 'pending'
where status = 'upcoming';
