-- Run once in Supabase SQL Editor if appointments still require pet_id
alter table public.appointments
  alter column pet_id drop not null;
