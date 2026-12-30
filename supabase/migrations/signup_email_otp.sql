-- Run once in the Supabase SQL editor. Only the Edge Function can call these RPCs.
begin;
-- The barber provisioning endpoint trusts profiles.role. Self-service profile
-- edits must never grant administrator privileges.
drop policy if exists signup_protect_admin_insert on public.profiles;
create policy signup_protect_admin_insert on public.profiles as restrictive for insert
  to authenticated with check (role <> 'admin' or public.is_admin());
drop policy if exists signup_protect_admin_update on public.profiles;
create policy signup_protect_admin_update on public.profiles as restrictive for update
  to authenticated with check (role <> 'admin' or public.is_admin());

create schema if not exists signup_private;
revoke all on schema signup_private from public, anon, authenticated;

create table if not exists signup_private.codes (
  address_key text primary key,
  challenge uuid not null,
  code_mac text,
  sent_at timestamptz not null,
  failures smallint not null default 0 check (failures between 0 and 5)
);
create index if not exists signup_codes_sent on signup_private.codes(sent_at);
create table if not exists signup_private.senders (
  source_key text primary key,
  started_at timestamptz not null,
  requests integer not null
);
alter table signup_private.codes enable row level security;
alter table signup_private.senders enable row level security;

-- Bound requests to the DNS and mail services. Never store raw IPs or emails.
create or replace function public.signup_allow_send(p_source text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from signup_private.senders where started_at < now() - interval '1 hour';
  delete from signup_private.codes where sent_at < now() - interval '1 hour';
  insert into signup_private.senders as s values (p_source, now(), 1)
  on conflict (source_key) do update set requests = s.requests + 1
  returning requests into n;
  return n <= 30;
end;
$$;

-- Serialize all sends for the same normalized address across tabs and workers.
create or replace function public.signup_issue(p_address text, p_challenge uuid, p_mac text)
returns integer language plpgsql security definer set search_path = '' as $$
declare previous timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_address, 0));
  select sent_at into previous from signup_private.codes where address_key = p_address for update;
  if previous > clock_timestamp() - interval '60 seconds' then
    return greatest(1, ceil(extract(epoch from previous + interval '60 seconds' - clock_timestamp()))::int);
  end if;
  insert into signup_private.codes (address_key, challenge, code_mac, sent_at)
  values (p_address, p_challenge, p_mac, clock_timestamp())
  on conflict (address_key) do update set
    challenge = excluded.challenge, code_mac = excluded.code_mac, sent_at = excluded.sent_at, failures = 0;
  return 0;
end;
$$;

-- Failed mail delivery must never leave a usable code. Keep the send cooldown.
create or replace function public.signup_revoke(p_address text, p_challenge uuid)
returns void language sql security definer set search_path = '' as $$
  update signup_private.codes set code_mac = null
    where address_key = p_address and challenge = p_challenge;
$$;

create or replace function public.signup_consume(p_address text, p_challenge uuid, p_mac text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c signup_private.codes%rowtype;
begin
  select * into c from signup_private.codes where address_key = p_address for update;
  if not found or c.challenge <> p_challenge or c.sent_at + interval '5 minutes' <= clock_timestamp() then
    return jsonb_build_object('status', 'expired');
  end if;
  if c.failures >= 5 then return jsonb_build_object('status', 'locked'); end if;
  if c.code_mac is null then return jsonb_build_object('status', 'expired'); end if;
  if c.code_mac = p_mac then
    update signup_private.codes set code_mac = null where address_key = p_address;
    return jsonb_build_object('status', 'verified');
  end if;
  update signup_private.codes set failures = failures + 1,
    code_mac = case when failures = 4 then null else code_mac end
    where address_key = p_address;
  return jsonb_build_object('status', case when c.failures = 4 then 'locked' else 'incorrect' end,
    'remaining', 4 - c.failures);
end;
$$;

revoke all on function public.signup_allow_send(text), public.signup_issue(text,uuid,text),
  public.signup_revoke(text,uuid), public.signup_consume(text,uuid,text) from public, anon, authenticated;
grant execute on function public.signup_allow_send(text), public.signup_issue(text,uuid,text),
  public.signup_revoke(text,uuid), public.signup_consume(text,uuid,text) to service_role;
commit;
