-- Run once in Supabase SQL Editor if sign-in complained about missing columns
-- (accepting_bookings, is_online, or availability_mode)

alter table public.veterinarians
  add column if not exists is_online boolean not null default false;

alter table public.veterinarians
  add column if not exists accepting_bookings boolean not null default true;

alter table public.veterinarians
  add column if not exists availability_mode text not null default 'upcoming';

-- Optional: enforce allowed values (skip if you already have the check constraint)
do $$
begin
  alter table public.veterinarians
    add constraint veterinarians_availability_mode_check
    check (availability_mode in ('offline', 'online_now', 'today', 'upcoming'));
exception
  when duplicate_object then null;
end $$;
