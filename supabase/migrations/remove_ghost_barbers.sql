-- Remove barber profiles with no login (ghost barbers clients could book)
-- Run in Supabase SQL Editor (run the whole script)

-- Step 1: Remove appointments tied to ghost barbers (required — FK blocks delete on barbers)
delete from public.appointments
where barber_id in (
  select id from public.barbers where user_id is null
);

-- Step 2: Delete unlinked barber rows
delete from public.barbers
where user_id is null;
