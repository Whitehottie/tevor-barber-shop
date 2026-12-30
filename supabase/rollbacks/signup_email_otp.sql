-- Run in the Supabase SQL Editor for the project that received signup_email_otp.sql.
-- This permanently removes pending OTPs and send counters. Switch the app off
-- OTP signup first if clients still need to register during the change.
begin;
set local lock_timeout = '5s';

drop function if exists public.signup_consume(text, uuid, text) restrict;
drop function if exists public.signup_revoke(text, uuid) restrict;
drop function if exists public.signup_issue(text, uuid, text) restrict;
drop function if exists public.signup_allow_send(text) restrict;

-- Dropping codes also removes its signup_codes_sent index.
drop table if exists signup_private.codes restrict;
drop table if exists signup_private.senders restrict;
-- Stop and roll back if this schema contains other objects.
drop schema if exists signup_private restrict;

-- Recommended: keep the two independent protections against self-promotion.
-- For a full reversal, uncomment both lines ONLY if equivalent admin role
-- protections are in place or you accept restoring the older permissions.
-- drop policy if exists signup_protect_admin_insert on public.profiles;
-- drop policy if exists signup_protect_admin_update on public.profiles;

commit;
