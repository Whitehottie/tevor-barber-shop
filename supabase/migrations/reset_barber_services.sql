-- Run once in Supabase SQL Editor to remove PawBook veterinary services.
-- Services linked to past appointments are deactivated only (not deleted).

-- Delete legacy services with no appointments
delete from public.services s
where s.name in (
  'Wellness Exam',
  'Vaccination',
  'Dental Cleaning',
  'Spay/Neuter Surgery',
  'Microchipping',
  'Flea & Tick Treatment',
  'Deworming',
  'Blood Work / Lab Tests',
  'X-Ray / Imaging',
  'Emergency Care',
  'Grooming',
  'Nail Trimming',
  'Ear Cleaning',
  'Allergy Testing',
  'Nutritional Counseling'
)
and not exists (
  select 1 from public.appointments a where a.service_id = s.id
);

-- Deactivate any remaining legacy rows (still referenced by old appointments)
update public.services
set active = false
where name in (
  'Wellness Exam',
  'Vaccination',
  'Dental Cleaning',
  'Spay/Neuter Surgery',
  'Microchipping',
  'Flea & Tick Treatment',
  'Deworming',
  'Blood Work / Lab Tests',
  'X-Ray / Imaging',
  'Emergency Care',
  'Grooming',
  'Nail Trimming',
  'Ear Cleaning',
  'Allergy Testing',
  'Nutritional Counseling'
);

insert into public.services (name, duration, price, active)
select 'Hair cut', 30, 350, true
where not exists (
  select 1 from public.services where lower(trim(name)) in ('hair cut', 'haircut')
);

update public.services
set active = true
where lower(trim(name)) in ('hair cut', 'haircut');
