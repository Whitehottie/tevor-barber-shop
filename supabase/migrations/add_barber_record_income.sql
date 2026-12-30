-- Run after add_barber_client_records.sql. Existing amounts start as unrecorded.
alter table public.barber_record_entries
  add column if not exists income_centavos integer check (income_centavos >= 0);
