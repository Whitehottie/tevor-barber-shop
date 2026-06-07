-- Client feedback & ratings after completed appointments

create table if not exists public.appointment_feedback (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid unique references public.appointments (id) on delete set null,
  owner_id uuid references public.profiles (id) on delete set null,
  client_name text not null,
  barber_id uuid references public.barbers (id) on delete set null,
  barber_name text,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create index if not exists appointment_feedback_created_at_idx
  on public.appointment_feedback (created_at desc);

alter table public.appointment_feedback enable row level security;

drop policy if exists "appointment_feedback_select_public" on public.appointment_feedback;
create policy "appointment_feedback_select_public"
  on public.appointment_feedback for select
  to anon, authenticated
  using (true);

drop policy if exists "appointment_feedback_insert_client" on public.appointment_feedback;
create policy "appointment_feedback_insert_client"
  on public.appointment_feedback for insert
  to authenticated
  with check (
    owner_id = auth.uid()
    and appointment_id is not null
    and exists (
      select 1 from public.appointments a
      where a.id = appointment_id
        and a.owner_id = auth.uid()
        and a.status = 'completed'
    )
  );

drop policy if exists "appointment_feedback_admin_write" on public.appointment_feedback;
create policy "appointment_feedback_admin_write"
  on public.appointment_feedback for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
