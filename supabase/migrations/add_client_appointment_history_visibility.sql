begin;

alter table public.appointments
  add column if not exists hidden_from_client boolean not null default false;

comment on column public.appointments.hidden_from_client is
  'Hides a closed appointment from the owner''s history. Staff views still use this record.';

drop policy if exists "appointments_delete_owner" on public.appointments;

commit;
